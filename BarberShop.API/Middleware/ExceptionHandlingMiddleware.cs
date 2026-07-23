namespace BarberShop.API.Middleware;

// Entrega 3, Bloco 4.24 — rede de segurança pra qualquer exceção de domínio que escapou de um
// controller sem try/catch próprio (a maioria hoje). Controllers que já fazem
// catch (InvalidOperationException) { return BadRequest(ex.Message); } continuam devolvendo
// aquele formato de string simples — esse middleware só entra quando NADA capturou antes.
// Formato consistente { message, code }; nunca stack trace fora de Development.
public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger, IHostEnvironment env)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            var (status, code) = ex switch
            {
                InvalidOperationException => (StatusCodes.Status400BadRequest, "invalid_operation"),
                ArgumentException => (StatusCodes.Status400BadRequest, "invalid_argument"),
                UnauthorizedAccessException => (StatusCodes.Status401Unauthorized, "unauthorized"),
                KeyNotFoundException => (StatusCodes.Status404NotFound, "not_found"),
                _ => (StatusCodes.Status500InternalServerError, "unexpected_error"),
            };

            if (status == StatusCodes.Status500InternalServerError)
                logger.LogError(ex, "Erro não tratado em {Method} {Path}", context.Request.Method, context.Request.Path);

            var message = status == StatusCodes.Status500InternalServerError && !env.IsDevelopment()
                ? "Erro interno. Tente novamente em instantes."
                : ex.Message;

            if (context.Response.HasStarted) throw;

            context.Response.Clear();
            context.Response.StatusCode = status;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new { message, code });
        }
    }
}
