using BarberShop.Application.Common;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text;

namespace BarberShop.Infrastructure.Repositories;

public class BarberRepository(AppDbContext db) : BaseRepository<BarberProfile>(db), IBarberRepository
{
    public async Task<IEnumerable<BarberProfile>> SearchAsync(
        string? query, decimal? minRating, int page, int pageSize, double? lat = null, double? lng = null, CancellationToken ct = default)
    {
        // Carrega do banco com filtros básicos
        var q = Db.BarberProfiles
            .Include(b => b.User)
            .Include(b => b.Services.Where(s => s.IsActive))
            .Include(b => b.Photos.Where(p => p.IsActive && p.IsPortfolio))
            .Where(b => b.IsActive)
            .AsQueryable();

        if (minRating.HasValue)
            q = q.Where(b => b.AverageRating >= minRating.Value);

        var all = await q.ToListAsync(ct);

        // Filtragem em memória com normalização de acentos
        List<BarberProfile> filtered;
        IOrderedEnumerable<BarberProfile> ordered;
        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = Normalize(query);
            filtered = all.Where(b =>
                Normalize(b.BarberName).Contains(term) ||
                Normalize(b.ShopName).Contains(term) ||
                (b.City != null && Normalize(b.City).Contains(term)) ||
                (b.Neighborhood != null && Normalize(b.Neighborhood).Contains(term)) ||
                (b.Specialties != null && Normalize(b.Specialties).Contains(term)) ||
                (b.Address != null && Normalize(b.Address).Contains(term))
            ).ToList();

            // Ordena: localização primeiro, depois nome, depois avaliação
            ordered = filtered
                .OrderByDescending(b =>
                    ((b.City != null && Normalize(b.City).Contains(term)) ? 4 : 0) +
                    ((b.Neighborhood != null && Normalize(b.Neighborhood).Contains(term)) ? 4 : 0) +
                    ((b.Address != null && Normalize(b.Address).Contains(term)) ? 3 : 0) +
                    (Normalize(b.BarberName).Contains(term) ? 2 : 0) +
                    (Normalize(b.ShopName).Contains(term) ? 2 : 0) +
                    ((b.Specialties != null && Normalize(b.Specialties).Contains(term)) ? 1 : 0))
                .ThenByDescending(b => b.AverageRating);
        }
        else if (lat.HasValue && lng.HasValue)
        {
            // Sem busca por texto: navegação por proximidade, distância manda
            filtered = all;
            ordered = filtered
                .OrderBy(b => b.Latitude.HasValue && b.Longitude.HasValue
                    ? GeoUtils.HaversineKm(lat.Value, lng.Value, b.Latitude.Value, b.Longitude.Value)
                    : double.MaxValue)
                .ThenByDescending(b => b.AverageRating);
        }
        else
        {
            filtered = all;
            ordered = filtered.OrderByDescending(b => b.AverageRating).ThenByDescending(b => b.TotalReviews);
        }

        // Com busca por texto ativa, a distância só desempata a relevância
        IEnumerable<BarberProfile> result = query is { Length: > 0 } && lat.HasValue && lng.HasValue
            ? ordered.ThenBy(b => b.Latitude.HasValue && b.Longitude.HasValue
                ? GeoUtils.HaversineKm(lat.Value, lng.Value, b.Latitude.Value, b.Longitude.Value)
                : double.MaxValue)
            : ordered;

        return result.Skip((page - 1) * pageSize).Take(pageSize).ToList();
    }

    // Remove acentos e converte para minúsculo para busca insensível a acentos
    private static string Normalize(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";
        var normalized = text.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in normalized)
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    public async Task<BarberProfile?> GetWithDetailsAsync(Guid id, CancellationToken ct = default)
        => await Db.BarberProfiles
            .Include(b => b.User)
            .Include(b => b.Services.Where(s => s.IsActive))
            .Include(b => b.Availabilities).ThenInclude(a => a.Periods)
            .Include(b => b.Photos.Where(p => p.IsActive))
            .Include(b => b.Reviews)
                .ThenInclude(r => r.ClientProfile)
                    .ThenInclude(cp => cp.User)
            .FirstOrDefaultAsync(b => b.Id == id, ct);

    public async Task<BarberProfile?> GetByUserIdAsync(Guid userId, CancellationToken ct = default)
        => await Db.BarberProfiles
            .Include(b => b.Services.Where(s => s.IsActive))
            .Include(b => b.Availabilities).ThenInclude(a => a.Periods)
            .FirstOrDefaultAsync(b => b.UserId == userId, ct);
}
