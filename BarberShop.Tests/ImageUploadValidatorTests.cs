using BarberShop.Infrastructure.Services;

namespace BarberShop.Tests;

public class ImageUploadValidatorTests
{
    private readonly ImageUploadValidator _validator = new();

    [Fact]
    public void Validate_rejeita_formato_nao_permitido()
    {
        using var content = new MemoryStream("<svg></svg>"u8.ToArray());

        var result = _validator.Validate(content.Length, "imagem.svg", "image/svg+xml", content);

        Assert.False(result.IsValid);
    }

    [Fact]
    public void Validate_rejeita_arquivo_acima_de_cinco_megabytes()
    {
        using var content = new MemoryStream(new byte[ImageUploadValidator.MaxFileSizeBytes + 1]);

        var result = _validator.Validate(content.Length, "imagem.jpg", "image/jpeg", content);

        Assert.False(result.IsValid);
    }

    [Fact]
    public void Validate_rejeita_assinatura_invalida_mesmo_com_extensao_e_mime_validos()
    {
        using var content = new MemoryStream("<html></html>"u8.ToArray());

        var result = _validator.Validate(content.Length, "imagem.png", "image/png", content);

        Assert.False(result.IsValid);
    }
}
