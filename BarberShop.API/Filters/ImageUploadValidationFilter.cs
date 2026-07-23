using BarberShop.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace BarberShop.API.Filters;

public sealed class ImageUploadValidationFilter(ImageUploadValidator validator) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var request = context.HttpContext.Request;
        if (!request.HasFormContentType)
        {
            await next();
            return;
        }

        IFormCollection form;
        try
        {
            form = await request.ReadFormAsync(context.HttpContext.RequestAborted);
        }
        catch (InvalidDataException)
        {
            context.Result = new BadRequestObjectResult(new { error = "Requisição multipart inválida." });
            return;
        }

        foreach (var file in form.Files)
        {
            await using var stream = file.OpenReadStream();
            var result = validator.Validate(file.Length, file.FileName, file.ContentType, stream);
            if (!result.IsValid)
            {
                context.Result = new BadRequestObjectResult(new { error = result.Error });
                return;
            }
        }

        await next();
    }
}
