using BarberShop.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace BarberShop.Infrastructure.Services;

public class LocalFileStorageService(IConfiguration config) : IFileStorageService
{
    private readonly string _baseUrl = config["BaseUrl"] ?? "https://localhost:7000";
    private readonly string _uploadRoot = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");

    public async Task<string> UploadAsync(Stream fileStream, string fileName, string folder, CancellationToken ct = default)
    {
        var dir = Path.Combine(_uploadRoot, folder);
        Directory.CreateDirectory(dir);

        var ext = Path.GetExtension(fileName);
        var uniqueName = $"{Guid.NewGuid()}{ext}";
        var filePath = Path.Combine(dir, uniqueName);

        await using var fs = File.Create(filePath);
        await fileStream.CopyToAsync(fs, ct);

        return $"{_baseUrl}/uploads/{folder}/{uniqueName}";
    }

    public Task DeleteAsync(string fileUrl, CancellationToken ct = default)
    {
        try
        {
            var relativePath = fileUrl.Replace(_baseUrl, "").TrimStart('/');
            var filePath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", relativePath);
            if (File.Exists(filePath)) File.Delete(filePath);
        }
        catch { /* ignore */ }
        return Task.CompletedTask;
    }
}
