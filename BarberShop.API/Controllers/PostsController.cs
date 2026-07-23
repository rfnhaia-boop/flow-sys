using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PostsController(AppDbContext db, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => User.Identity?.IsAuthenticated == true
        ? Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!)
        : Guid.Empty;

    [HttpGet("feed")]
    public async Task<ActionResult<IEnumerable<PostDto>>> GetFeed(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var posts = await db.Posts
            .Include(p => p.BarberProfile).ThenInclude(b => b.User)
            .Include(p => p.Photos)
            .Include(p => p.Likes)
            .OrderByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);

        return Ok(posts.Select(p => MapToDto(p, UserId)));
    }

    [HttpGet("barber/{barberProfileId:guid}")]
    public async Task<ActionResult<IEnumerable<PostDto>>> GetBarberPosts(Guid barberProfileId,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var posts = await db.Posts
            .Include(p => p.BarberProfile).ThenInclude(b => b.User)
            .Include(p => p.Photos)
            .Include(p => p.Likes)
            .Where(p => p.BarberProfileId == barberProfileId)
            .OrderByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);

        return Ok(posts.Select(p => MapToDto(p, UserId)));
    }

    [HttpPost]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<PostDto>> Create([FromBody] CreatePostRequest dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var post = Post.Create(barber.Id, dto.Caption);
        db.Posts.Add(post);
        await db.SaveChangesAsync(ct);
        return Ok(MapToDto(post, UserId));
    }

    [HttpPost("{id:guid}/like")]
    [Authorize]
    public async Task<IActionResult> ToggleLike(Guid id, CancellationToken ct)
    {
        var post = await db.Posts.Include(p => p.Likes).FirstOrDefaultAsync(p => p.Id == id, ct);
        if (post == null) return NotFound();

        var existing = post.Likes.FirstOrDefault(l => l.UserId == UserId);
        if (existing != null)
        {
            db.Likes.Remove(existing);
            post.DecrementLikes();
        }
        else
        {
            var like = Like.Create(id, UserId);
            db.Likes.Add(like);
            post.IncrementLikes();
        }
        db.Posts.Update(post);
        await db.SaveChangesAsync(ct);
        return Ok(new { liked = existing == null, likesCount = post.LikesCount });
    }

    [HttpPost("{id:guid}/comments")]
    [Authorize]
    public async Task<ActionResult<CommentDto>> AddComment(Guid id, [FromBody] CreateCommentRequest dto, CancellationToken ct)
    {
        var post = await db.Posts.FindAsync([id], ct);
        if (post == null) return NotFound();

        var comment = Comment.Create(id, UserId, dto.Content);
        db.Comments.Add(comment);
        post.IncrementComments();
        db.Posts.Update(post);
        await db.SaveChangesAsync(ct);

        var user = await db.Users.FindAsync([UserId], ct);
        return Ok(new CommentDto(comment.Id, user?.Name ?? "", user?.ProfilePhotoUrl, comment.Content, comment.CreatedAt));
    }

    [HttpGet("{id:guid}/comments")]
    public async Task<ActionResult<IEnumerable<CommentDto>>> GetComments(Guid id, CancellationToken ct)
    {
        var comments = await db.Comments
            .Include(c => c.User)
            .Where(c => c.PostId == id)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync(ct);
        return Ok(comments.Select(c => new CommentDto(c.Id, c.User?.Name ?? "", c.User?.ProfilePhotoUrl, c.Content, c.CreatedAt)));
    }

    // Upload de foto para um post
    [HttpPost("{id:guid}/photos")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> AddPhoto(Guid id, IFormFile file,
        [FromServices] BarberShop.Application.Interfaces.IFileStorageService fileStorage, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var post = await db.Posts.FindAsync([id], ct);
        if (post == null) return NotFound();
        if (post.BarberProfileId != barber.Id) return Forbid();
        if (file.Length == 0) return BadRequest("Arquivo inválido.");

        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"posts/{id}", ct);
        var order = await db.PostPhotos.CountAsync(p => p.PostId == id, ct);
        var photo = PostPhoto.Create(id, url, order);
        db.PostPhotos.Add(photo);
        await db.SaveChangesAsync(ct);
        return Ok(new { url });
    }

    private static PostDto MapToDto(Post p, Guid currentUserId) => new(
        p.Id, p.BarberProfileId, p.BarberProfile?.BarberName ?? "", p.BarberProfile?.ShopName ?? "",
        p.BarberProfile?.User?.ProfilePhotoUrl, p.Caption,
        p.Photos.OrderBy(ph => ph.Order).Select(ph => ph.Url).ToList(),
        p.LikesCount, p.CommentsCount,
        p.Likes.Any(l => l.UserId == currentUserId),
        p.CreatedAt);
}

public class CreatePostRequest
{
    [System.Text.Json.Serialization.JsonPropertyName("caption")]
    public string? Caption { get; set; }
}

public class CreateCommentRequest
{
    [System.Text.Json.Serialization.JsonPropertyName("content")]
    public string Content { get; set; } = "";
}
