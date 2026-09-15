using BarberShop.Application.Interfaces;
using BarberShop.Application.Services;
using BarberShop.Application.OperationalJourneys;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using BarberShop.Infrastructure.Repositories;
using BarberShop.Infrastructure.Services;
using BarberShop.API.Filters;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Npgsql.EntityFrameworkCore.PostgreSQL;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Microsoft.AspNetCore.HttpOverrides;
using System.Text;
using System.Threading.RateLimiting;

System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
System.Globalization.CultureInfo.DefaultThreadCurrentUICulture = System.Globalization.CultureInfo.InvariantCulture;

var builder = WebApplication.CreateBuilder(args);

var reverseProxyEnabled = bool.TryParse(builder.Configuration["ReverseProxy:Enabled"], out var proxyEnabled) && proxyEnabled;
if (reverseProxyEnabled)
{
    var configuredProxies = builder.Configuration["ReverseProxy:KnownProxies"]?
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [];
    var trustedProxies = configuredProxies
        .Select(value => System.Net.IPAddress.TryParse(value, out var address) ? address : null)
        .Where(address => address is not null)
        .Cast<System.Net.IPAddress>()
        .ToArray();

    if (trustedProxies.Length == 0)
        throw new InvalidOperationException("ReverseProxy:KnownProxies é obrigatório quando ReverseProxy:Enabled=true.");

    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        options.KnownProxies.Clear();
        foreach (var proxy in trustedProxies)
            options.KnownProxies.Add(proxy);
    });
}

builder.Services.AddControllers(options => options.Filters.AddService<ImageUploadValidationFilter>())
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
        o.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSingleton<ImageUploadValidator>();
builder.Services.AddScoped<ImageUploadValidationFilter>();

builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "BarberShop API", Version = "v1", Description = "Sistema de Agendamento para Barbearias" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization. Digite: Bearer {token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});

var dbUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
if (!string.IsNullOrEmpty(dbUrl))
{
    // Produção: PostgreSQL (Neon / Render)
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseNpgsql(dbUrl, sql => sql.MigrationsAssembly("BarberShop.Infrastructure")));
}
else
{
    // Desenvolvimento: SQLite local
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=barbershop.db",
            sql => sql.MigrationsAssembly("BarberShop.Infrastructure")));
}

static string RequireConfiguration(IConfiguration configuration, string key)
    => configuration[key] is { Length: > 0 } value
        ? value
        : throw new InvalidOperationException($"Configuração obrigatória ausente: {key}");

var jwtKey = RequireConfiguration(builder.Configuration, "Jwt:Key");
var jwtIssuer = RequireConfiguration(builder.Configuration, "Jwt:Issuer");
var jwtAudience = RequireConfiguration(builder.Configuration, "Jwt:Audience");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    var configuredOrigins = builder.Configuration["AllowedOrigins"];
    if (builder.Environment.IsProduction() && string.IsNullOrWhiteSpace(configuredOrigins))
        throw new InvalidOperationException("Configuração obrigatória ausente: AllowedOrigins");

    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(
            configuredOrigins?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                ?? ["http://localhost:3000", "http://localhost:5173"])
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials());
});

builder.Services.AddRateLimiter(options =>
{
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        var rule = ApiRateLimitRules.Resolve(context.Request.Method, context.Request.Path);
        if (rule is null)
            return RateLimitPartition.GetNoLimiter("unlimited");

        var clientIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(
            $"{rule.Name}:{clientIp}",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = rule.PermitLimit,
                Window = RateLimitRule.Window,
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { error = "Muitas requisições. Tente novamente em breve." }, cancellationToken);
    };
});

// Repositories
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IBarberRepository, BarberRepository>();
builder.Services.AddScoped<IAppointmentRepository, AppointmentRepository>();
builder.Services.AddScoped<IRepository<Service>, BaseRepository<Service>>();
builder.Services.AddScoped<IRepository<Review>, BaseRepository<Review>>();
builder.Services.AddScoped<IRepository<Notification>, BaseRepository<Notification>>();
builder.Services.AddScoped<IRepository<Availability>, BaseRepository<Availability>>();
builder.Services.AddScoped<IRepository<AvailabilityPeriod>, BaseRepository<AvailabilityPeriod>>();
builder.Services.AddScoped<IRepository<DayOff>, BaseRepository<DayOff>>();
builder.Services.AddScoped<IRepository<ScheduleBlock>, BaseRepository<ScheduleBlock>>();
builder.Services.AddScoped<IRepository<ClientProfile>, BaseRepository<ClientProfile>>();
builder.Services.AddScoped<IRepository<Coupon>, BaseRepository<Coupon>>();
builder.Services.AddScoped<IRepository<UserCoupon>, BaseRepository<UserCoupon>>();
builder.Services.AddScoped<IRepository<BookingUpsell>, BaseRepository<BookingUpsell>>();
builder.Services.AddScoped<IRepository<Product>, BaseRepository<Product>>();
builder.Services.AddScoped<IRepository<AppointmentUpsellItem>, BaseRepository<AppointmentUpsellItem>>();
builder.Services.AddScoped<IRepository<Professional>, BaseRepository<Professional>>();
builder.Services.AddScoped<IRepository<ProfessionalServiceCommission>, BaseRepository<ProfessionalServiceCommission>>();
builder.Services.AddScoped<IRepository<ProfessionalDisabledService>, BaseRepository<ProfessionalDisabledService>>();
builder.Services.AddScoped<IRepository<BarberStaffMembership>, BaseRepository<BarberStaffMembership>>();
builder.Services.AddScoped<IRepository<AppointmentEvent>, BaseRepository<AppointmentEvent>>();
builder.Services.AddScoped<IRepository<OperationalCashMovement>, BaseRepository<OperationalCashMovement>>();
builder.Services.AddScoped<IRepository<LoyaltyPlan>, BaseRepository<LoyaltyPlan>>();
builder.Services.AddScoped<IRepository<LoyaltyPlanService>, BaseRepository<LoyaltyPlanService>>();
builder.Services.AddScoped<IRepository<ClientLoyaltySubscription>, BaseRepository<ClientLoyaltySubscription>>();
builder.Services.AddScoped<IOperationalJourneyRepository, OperationalJourneyRepository>();

// Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddSingleton<IGoogleIdTokenValidator, GoogleIdTokenValidator>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IAppointmentService, AppointmentService>();
builder.Services.AddScoped<IAvailabilityService, AvailabilityService>();
builder.Services.AddScoped<IDayOffService, DayOffService>();
builder.Services.AddScoped<IScheduleBlockService, ScheduleBlockService>();
builder.Services.AddScoped<ICouponService, CouponService>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IOperationalJourneyAccessResolver, OperationalJourneyAccessResolver>();
builder.Services.AddScoped<IOpenOperationalJourneyHandler, OpenOperationalJourneyHandler>();
builder.Services.AddScoped<ICloseOperationalJourneyHandler, CloseOperationalJourneyHandler>();
builder.Services.AddScoped<IGetCurrentOperationalJourneyHandler, GetCurrentOperationalJourneyHandler>();
builder.Services.AddScoped<IOperationalCashMovementHandler, OperationalCashMovementHandler>();
builder.Services.AddScoped<IOperationalJourneySummaryService, OperationalJourneySummaryService>();
builder.Services.AddHttpClient<IWhatsAppService, WhatsAppService>();
builder.Services.AddScoped<IEmailService, LoggingEmailService>();
builder.Services.AddScoped<IRepository<PasswordResetToken>, BaseRepository<PasswordResetToken>>();
builder.Services.AddHttpClient<IGeocodingService, NominatimGeocodingService>();
builder.Services.AddScoped<IFileStorageService, LocalFileStorageService>();
builder.Services.AddHostedService<BarberShop.API.Services.ReminderHostedService>();
builder.Services.AddHostedService<BarberShop.API.Services.OrderExpiryHostedService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    // Toda base, inclusive PostgreSQL, é criada e evoluída somente por migrations EF.
    // `EnsureCreated` não registra histórico e impediria a evolução segura do schema.
    if (db.Database.ProviderName == "Microsoft.EntityFrameworkCore.Sqlite")
    {
        // A versão distribuída em julho começou pelo baseline 20260709224948.
        // A versão atual restaura o histórico original 202606*. Quando encontrar
        // um banco daquele baseline, registra os dois IDs antigos como já aplicados
        // para que o EF não tente recriar as tabelas existentes.
        var appliedMigrations = db.Database.GetAppliedMigrations().ToHashSet();
        if (appliedMigrations.Contains("20260709224948_InitialCreate"))
        {
            db.Database.ExecuteSqlRaw("""
                INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                SELECT '20260602001531_InitialCreate', '8.0.0'
                WHERE NOT EXISTS (SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260602001531_InitialCreate');

                INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                SELECT '20260603000000_AddPaymentMethods', '8.0.0'
                WHERE NOT EXISTS (SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260603000000_AddPaymentMethods');
                """);
        }

    }

    if (db.Database.GetPendingMigrations().Any())
        db.Database.Migrate();

    // Bootstrap de administrador é opt-in e só funciona enquanto não existir nenhum admin.
    // As credenciais vêm exclusivamente de variáveis externas e nunca são registradas em logs.
    if (!db.Users.Any(u => u.UserType == BarberShop.Domain.Enums.UserType.Admin))
    {
        var bootstrapEnabled = bool.TryParse(builder.Configuration["BootstrapAdmin:Enabled"], out var enabled) && enabled;
        var bootstrapName = builder.Configuration["BootstrapAdmin:Name"]?.Trim();
        var bootstrapEmail = builder.Configuration["BootstrapAdmin:Email"]?.Trim();
        var bootstrapPassword = builder.Configuration["BootstrapAdmin:Password"];

        if (!bootstrapEnabled)
        {
            app.Logger.LogWarning("Nenhum administrador existe. Defina BootstrapAdmin__Enabled=true e as credenciais externas para criar apenas o primeiro administrador.");
        }
        else if (string.IsNullOrWhiteSpace(bootstrapName) || string.IsNullOrWhiteSpace(bootstrapEmail) || string.IsNullOrWhiteSpace(bootstrapPassword))
        {
            app.Logger.LogError("BootstrapAdmin está habilitado, mas faltam dados obrigatórios. Nenhum administrador foi criado.");
        }
        else if (bootstrapPassword.Length < 12)
        {
            app.Logger.LogError("BootstrapAdmin está habilitado, mas a senha não atende ao comprimento mínimo. Nenhum administrador foi criado.");
        }
        else if (db.Users.Any(u => u.Email == bootstrapEmail.ToLowerInvariant()))
        {
            app.Logger.LogError("BootstrapAdmin não criou administrador porque o e-mail configurado já está em uso.");
        }
        else
        {
            var authSvc = scope.ServiceProvider.GetRequiredService<BarberShop.Application.Interfaces.IAuthService>();
            var adminUser = BarberShop.Domain.Entities.User.CreateAdmin(
                bootstrapName, bootstrapEmail, authSvc.HashPassword(bootstrapPassword), "");
            db.Users.Add(adminUser);
            db.SaveChanges();
            app.Logger.LogInformation("Primeiro administrador criado por bootstrap. Remova BootstrapAdmin__Enabled e BootstrapAdmin__Password do ambiente.");
        }
    }

    // Seed: cria os produtos iniciais se não houver nenhum na loja
    if (!db.Products.Any())
    {
        var pomada = BarberShop.Domain.Entities.Product.Create(
            "Pomada Efeito Matte 80g",
            "Pomada modeladora de alta fixação com efeito matte natural e fragrância premium. Perfeita para penteados estruturados e duradouros.",
            45.00m,
            BarberShop.Domain.Enums.ProductCategory.Cuidados,
            "/product_pomada.png",
            15
        );
        pomada.Update(pomada.Name, pomada.Description, pomada.Price, pomada.Category, pomada.ImageUrl, pomada.Stock, true);

        var shampoo = BarberShop.Domain.Entities.Product.Create(
            "Shampoo Mentol Anti-Caspa 250ml",
            "Shampoo masculino com mentol ativo e carvão ativado. Combate a caspa, refresca intensamente e limpa profundamente o couro cabeludo.",
            35.00m,
            BarberShop.Domain.Enums.ProductCategory.Cuidados,
            "/product_shampoo.png",
            22
        );
        shampoo.Update(shampoo.Name, shampoo.Description, shampoo.Price, shampoo.Category, shampoo.ImageUrl, shampoo.Stock, true);

        var oleo = BarberShop.Domain.Entities.Product.Create(
            "Óleo Hidratante de Barba 30ml",
            "Fórmula ultraleve com óleos de argan, jojoba e semente de uva. Hidrata profundamente a pele sob a barba e deixa os fios extremamente macios.",
            50.00m,
            BarberShop.Domain.Enums.ProductCategory.Cuidados,
            "/product_oleo_barba.png",
            8
        );
        oleo.Update(oleo.Name, oleo.Description, oleo.Price, oleo.Category, oleo.ImageUrl, oleo.Stock, true);

        db.Products.AddRange(pomada, shampoo, oleo);
        db.SaveChanges();
        Console.WriteLine(">>> Produtos seed criados na loja!");
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "BarberShop API v1"));
}

app.MapGet("/health", async (AppDbContext db, CancellationToken ct) =>
{
    try
    {
        if (!await db.Database.CanConnectAsync(ct))
            return Results.Json(new { status = "unhealthy", database = "unreachable" }, statusCode: StatusCodes.Status503ServiceUnavailable);

        var pendingMigrations = (await db.Database.GetPendingMigrationsAsync(ct)).ToArray();
        if (pendingMigrations.Length > 0)
            return Results.Json(new { status = "unhealthy", database = "pending_migrations", count = pendingMigrations.Length }, statusCode: StatusCodes.Status503ServiceUnavailable);

        return Results.Ok(new { status = "healthy", database = "ready" });
    }
    catch
    {
        return Results.Json(new { status = "unhealthy", database = "error" }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});

app.UseMiddleware<BarberShop.API.Middleware.ExceptionHandlingMiddleware>();
app.Use(async (context, next) =>
{
    context.Response.Headers.Append("X-Content-Type-Options", "nosniff");
    context.Response.Headers.Append("Content-Security-Policy", "frame-ancestors 'none'");
    context.Response.Headers.Append("Referrer-Policy", "strict-origin-when-cross-origin");
    context.Response.Headers.Append("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    await next();
});
if (reverseProxyEnabled)
    app.UseForwardedHeaders();
if (app.Environment.IsProduction())
    app.UseHsts();
app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.UseStaticFiles();
app.UseStaticFiles(new Microsoft.AspNetCore.Builder.StaticFileOptions
{
    FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(
        Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads")),
    RequestPath = "/uploads"
});
app.MapControllers();

app.Run();
