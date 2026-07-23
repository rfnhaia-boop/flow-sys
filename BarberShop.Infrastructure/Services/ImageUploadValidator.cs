namespace BarberShop.Infrastructure.Services;

public sealed class ImageUploadValidator
{
    public const long MaxFileSizeBytes = 5 * 1024 * 1024;

    private static readonly IReadOnlyDictionary<string, string> AllowedContentTypes =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp"
        };

    public UploadValidationResult Validate(long length, string fileName, string? contentType, Stream content)
    {
        if (length <= 0)
            return UploadValidationResult.Invalid("O arquivo está vazio.");

        if (length > MaxFileSizeBytes)
            return UploadValidationResult.Invalid("O arquivo excede o limite de 5 MB.");

        var extension = Path.GetExtension(fileName);
        if (!AllowedContentTypes.TryGetValue(extension, out var expectedContentType))
            return UploadValidationResult.Invalid("Formato de imagem não permitido. Envie JPG, JPEG, PNG ou WebP.");

        var normalizedContentType = contentType?.Split(';', 2)[0].Trim();
        if (!string.Equals(normalizedContentType, expectedContentType, StringComparison.OrdinalIgnoreCase))
            return UploadValidationResult.Invalid("O tipo MIME não corresponde ao formato da imagem.");

        Span<byte> header = stackalloc byte[12];
        var bytesRead = content.Read(header);
        if (!HasExpectedSignature(extension, header[..bytesRead]))
            return UploadValidationResult.Invalid("O conteúdo do arquivo não corresponde a uma imagem válida.");

        return UploadValidationResult.Valid();
    }

    private static bool HasExpectedSignature(string extension, ReadOnlySpan<byte> header) =>
        extension.ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            ".png" => header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            ".webp" => header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8),
            _ => false
        };
}

public readonly record struct UploadValidationResult(bool IsValid, string? Error)
{
    public static UploadValidationResult Valid() => new(true, null);
    public static UploadValidationResult Invalid(string error) => new(false, error);
}
