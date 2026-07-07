using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class Post : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public string? Caption { get; private set; }
    public int LikesCount { get; private set; }
    public int CommentsCount { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;
    public ICollection<PostPhoto> Photos { get; private set; } = [];
    public ICollection<Like> Likes { get; private set; } = [];
    public ICollection<Comment> Comments { get; private set; } = [];

    protected Post() { }

    public static Post Create(Guid barberProfileId, string? caption = null)
    {
        return new Post { BarberProfileId = barberProfileId, Caption = caption };
    }

    public void IncrementLikes() { LikesCount++; SetUpdated(); }
    public void DecrementLikes() { if (LikesCount > 0) LikesCount--; SetUpdated(); }
    public void IncrementComments() { CommentsCount++; SetUpdated(); }
}

public class PostPhoto : BaseEntity
{
    public Guid PostId { get; private set; }
    public string Url { get; private set; } = string.Empty;
    public int Order { get; private set; }

    public Post Post { get; private set; } = null!;

    protected PostPhoto() { }

    public static PostPhoto Create(Guid postId, string url, int order = 0)
        => new() { PostId = postId, Url = url, Order = order };
}

public class BarberPhoto : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public string Url { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsPortfolio { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;

    protected BarberPhoto() { }

    public static BarberPhoto Create(Guid barberProfileId, string url, string? description = null, bool isPortfolio = true)
        => new() { BarberProfileId = barberProfileId, Url = url, Description = description, IsPortfolio = isPortfolio };
}

public class Like : BaseEntity
{
    public Guid PostId { get; private set; }
    public Guid UserId { get; private set; }

    public Post Post { get; private set; } = null!;
    public User User { get; private set; } = null!;

    protected Like() { }

    public static Like Create(Guid postId, Guid userId) => new() { PostId = postId, UserId = userId };
}

public class Comment : BaseEntity
{
    public Guid PostId { get; private set; }
    public Guid UserId { get; private set; }
    public string Content { get; private set; } = string.Empty;

    public Post Post { get; private set; } = null!;
    public User User { get; private set; } = null!;

    protected Comment() { }

    public static Comment Create(Guid postId, Guid userId, string content)
        => new() { PostId = postId, UserId = userId, Content = content };
}
