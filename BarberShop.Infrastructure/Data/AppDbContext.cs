using BarberShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BarberShop.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    private class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        v => v,
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }
    public DbSet<User> Users => Set<User>();
    public DbSet<BarberProfile> BarberProfiles => Set<BarberProfile>();
    public DbSet<ClientProfile> ClientProfiles => Set<ClientProfile>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Availability> Availabilities => Set<Availability>();
    public DbSet<DayOff> DaysOff => Set<DayOff>();
    public DbSet<ScheduleBlock> ScheduleBlocks => Set<ScheduleBlock>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostPhoto> PostPhotos => Set<PostPhoto>();
    public DbSet<BarberPhoto> BarberPhotos => Set<BarberPhoto>();
    public DbSet<Like> Likes => Set<Like>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<BarberCommission> BarberCommissions => Set<BarberCommission>();
    public DbSet<BarberSubscription> BarberSubscriptions => Set<BarberSubscription>();
    public DbSet<AdminRequest> AdminRequests => Set<AdminRequest>();
    public DbSet<StoreInfo> StoreInfos => Set<StoreInfo>();
    public DbSet<Coupon> Coupons => Set<Coupon>();
    public DbSet<UserCoupon> UserCoupons => Set<UserCoupon>();
    public DbSet<Promotion> Promotions => Set<Promotion>();
    public DbSet<BarberPromotion> BarberPromotions => Set<BarberPromotion>();
    public DbSet<BookingUpsell> BookingUpsells => Set<BookingUpsell>();
    public DbSet<AppointmentUpsellItem> AppointmentUpsellItems => Set<AppointmentUpsellItem>();
    public DbSet<Professional> Professionals => Set<Professional>();
    public DbSet<ProfessionalPhoto> ProfessionalPhotos => Set<ProfessionalPhoto>();
    public DbSet<ProfessionalServiceCommission> ProfessionalServiceCommissions => Set<ProfessionalServiceCommission>();
    public DbSet<ProfessionalDisabledService> ProfessionalDisabledServices => Set<ProfessionalDisabledService>();
    public DbSet<BarberStaffMembership> BarberStaffMemberships => Set<BarberStaffMembership>();
    public DbSet<AppointmentEvent> AppointmentEvents => Set<AppointmentEvent>();
    public DbSet<OperationalJourney> OperationalJourneys => Set<OperationalJourney>();
    public DbSet<OperationalCashMovement> OperationalCashMovements => Set<OperationalCashMovement>();
    public DbSet<LoyaltyPlan> LoyaltyPlans => Set<LoyaltyPlan>();
    public DbSet<LoyaltyPlanService> LoyaltyPlanServices => Set<LoyaltyPlanService>();
    public DbSet<ClientLoyaltySubscription> ClientLoyaltySubscriptions => Set<ClientLoyaltySubscription>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // User
        modelBuilder.Entity<User>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.Email).HasMaxLength(256);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.Phone).HasMaxLength(20);
        });

        // BarberProfile
        modelBuilder.Entity<BarberProfile>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.User).WithOne(x => x.BarberProfile)
                .HasForeignKey<BarberProfile>(x => x.UserId);
            e.Property(x => x.AverageRating).HasColumnType("decimal(3,2)");
            e.Property(x => x.ShopName).HasMaxLength(200);
            e.Property(x => x.WhatsApp).HasMaxLength(20);
        });

        // ClientProfile
        modelBuilder.Entity<ClientProfile>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.User).WithOne(x => x.ClientProfile)
                .HasForeignKey<ClientProfile>(x => x.UserId);
        });

        // Service
        modelBuilder.Entity<Service>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Services)
                .HasForeignKey(x => x.BarberProfileId);
            e.Property(x => x.Price).HasColumnType("decimal(10,2)");
        });

        // Appointment
        modelBuilder.Entity<Appointment>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.ClientProfile).WithMany(x => x.Appointments)
                .HasForeignKey(x => x.ClientProfileId);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Appointments)
                .HasForeignKey(x => x.BarberProfileId);
            e.HasOne(x => x.Service).WithMany(x => x.Appointments)
                .HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.UserCoupon).WithOne(x => x.Appointment)
                .HasForeignKey<Appointment>(x => x.UserCouponId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne<ClientLoyaltySubscription>().WithMany()
                .HasForeignKey(x => x.ClientLoyaltySubscriptionId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.Professional).WithMany()
                .HasForeignKey(x => x.ProfessionalId).OnDelete(DeleteBehavior.SetNull);
            e.Property(x => x.Status).HasConversion<string>();
            e.Property(x => x.DiscountAmount).HasColumnType("decimal(10,2)");
            e.Property(x => x.FinalPrice).HasColumnType("decimal(10,2)");
            e.Property(x => x.UpsellsTotal).HasColumnType("decimal(10,2)");
            e.Property(x => x.SettlementStatus).HasConversion<string>();
        });

        // Professional
        modelBuilder.Entity<Professional>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.User).WithMany()
                .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.SetNull);
            e.Property(x => x.OperationalStatus).HasConversion<string>();
        });

        // ProfessionalPhoto
        modelBuilder.Entity<ProfessionalPhoto>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Professional).WithMany()
                .HasForeignKey(x => x.ProfessionalId).OnDelete(DeleteBehavior.Cascade);
        });

        // ProfessionalServiceCommission
        modelBuilder.Entity<ProfessionalServiceCommission>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.ProfessionalId, x.ServiceId }).IsUnique();
            e.Property(x => x.ServiceCommissionPercent).HasColumnType("decimal(5,2)");
            e.HasOne(x => x.Professional).WithMany()
                .HasForeignKey(x => x.ProfessionalId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Service).WithMany()
                .HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Cascade);
        });

        // ProfessionalDisabledService
        modelBuilder.Entity<ProfessionalDisabledService>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.ProfessionalId, x.ServiceId }).IsUnique();
            e.HasOne(x => x.Professional).WithMany()
                .HasForeignKey(x => x.ProfessionalId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Service).WithMany()
                .HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Cascade);
        });

        // BarberStaffMembership
        modelBuilder.Entity<BarberStaffMembership>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Role).HasConversion<string>();
            e.HasOne<User>().WithMany()
                .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<BarberProfile>().WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.UserId, x.BarberProfileId });
        });

        // AppointmentEvent
        modelBuilder.Entity<AppointmentEvent>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.EventType).HasConversion<string>();
            e.HasOne<Appointment>().WithMany()
                .HasForeignKey(x => x.AppointmentId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.AppointmentId);
        });

        // OperationalJourney
        modelBuilder.Entity<OperationalJourney>(e =>
        {
            e.HasKey(x => x.Id);
            e.ToTable(table =>
            {
                table.HasCheckConstraint("CK_OperationalJourneys_OpeningCashAmount_NonNegative", "\"OpeningCashAmount\" >= 0");
                table.HasCheckConstraint("CK_OperationalJourneys_Status", "\"Status\" IN ('Active', 'Ended')");
            });
            e.Property(x => x.Status).HasConversion<string>();
            e.Property(x => x.OpeningCashAmount).HasColumnType("decimal(10,2)");
            e.Property(x => x.ExpectedCashAmount).HasColumnType("decimal(10,2)");
            e.Property(x => x.CountedCashAmount).HasColumnType("decimal(10,2)");
            e.Property(x => x.CashDifference).HasColumnType("decimal(10,2)");
            e.HasIndex(x => new { x.BarberProfileId, x.Status });
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<User>().WithMany()
                .HasForeignKey(x => x.OpenedByUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<User>().WithMany()
                .HasForeignKey(x => x.ClosedByUserId).OnDelete(DeleteBehavior.Restrict);
        });

        // OperationalCashMovement
        modelBuilder.Entity<OperationalCashMovement>(e =>
        {
            e.HasKey(x => x.Id);
            e.ToTable(table =>
            {
                table.HasCheckConstraint("CK_OperationalCashMovements_Amount_Positive", "\"Amount\" > 0");
                table.HasCheckConstraint("CK_OperationalCashMovements_Type", "\"Type\" IN ('Entry', 'Withdrawal')");
            });
            e.Property(x => x.Type).HasConversion<string>();
            e.Property(x => x.Amount).HasColumnType("decimal(10,2)");
            e.Property(x => x.Description).HasMaxLength(500);
            e.HasIndex(x => new { x.OperationalJourneyId, x.CreatedAt });
            e.HasOne(x => x.OperationalJourney).WithMany(x => x.CashMovements)
                .HasForeignKey(x => x.OperationalJourneyId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<User>().WithMany()
                .HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
        });

        // Availability
        modelBuilder.Entity<Availability>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Availabilities)
                .HasForeignKey(x => x.BarberProfileId);
            e.Property(x => x.DayOfWeek).HasConversion<string>();
            // ProfessionalId é só uma FK "solta" (sem navegação formal pra Professional) — nulo
            // representa a regra padrão da barbearia, preenchido é o override daquele profissional.
            // Não é único no banco de propósito — a semântica de NULL não é uniforme entre SQLite
            // e Postgres pra unique index; a unicidade é garantida na aplicação (AvailabilityService
            // sempre substitui o conjunto inteiro numa transação: apaga tudo do escopo e recria).
            e.HasIndex(x => new { x.BarberProfileId, x.ProfessionalId, x.DayOfWeek });
        });

        // AvailabilityPeriod
        modelBuilder.Entity<AvailabilityPeriod>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Availability).WithMany(x => x.Periods)
                .HasForeignKey(x => x.AvailabilityId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.AvailabilityId);
        });

        // DayOff
        modelBuilder.Entity<DayOff>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne<BarberProfile>().WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.BarberProfileId, x.ProfessionalId, x.DateFrom, x.DateTo });
        });

        // ScheduleBlock
        modelBuilder.Entity<ScheduleBlock>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne<BarberProfile>().WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.BarberProfileId, x.ProfessionalId, x.StartAt, x.EndAt });
        });

        // Post
        modelBuilder.Entity<Post>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Posts)
                .HasForeignKey(x => x.BarberProfileId);
        });

        // PostPhoto
        modelBuilder.Entity<PostPhoto>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Post).WithMany(x => x.Photos)
                .HasForeignKey(x => x.PostId);
        });

        // BarberPhoto
        modelBuilder.Entity<BarberPhoto>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Photos)
                .HasForeignKey(x => x.BarberProfileId);
        });

        // Like
        modelBuilder.Entity<Like>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.PostId, x.UserId }).IsUnique();
            e.HasOne(x => x.Post).WithMany(x => x.Likes).HasForeignKey(x => x.PostId);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        // Comment
        modelBuilder.Entity<Comment>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Post).WithMany(x => x.Comments).HasForeignKey(x => x.PostId);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        // Review
        modelBuilder.Entity<Review>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Appointment).WithOne(x => x.Review)
                .HasForeignKey<Review>(x => x.AppointmentId);
            e.HasOne(x => x.ClientProfile).WithMany(x => x.Reviews)
                .HasForeignKey(x => x.ClientProfileId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Reviews)
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Restrict);
        });

        // Notification
        modelBuilder.Entity<Notification>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.User).WithMany(x => x.Notifications)
                .HasForeignKey(x => x.UserId);
            e.Property(x => x.Type).HasConversion<string>();
        });

        // Favorite
        modelBuilder.Entity<Favorite>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.ClientProfileId, x.BarberProfileId }).IsUnique();
            e.HasOne(x => x.ClientProfile).WithMany(x => x.Favorites)
                .HasForeignKey(x => x.ClientProfileId);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Favorites)
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Restrict);
        });

        // Product
        modelBuilder.Entity<Product>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Price).HasColumnType("decimal(10,2)");
            e.Property(x => x.Category).HasConversion<string>();
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.SetNull);
        });

        // Order
        modelBuilder.Entity<Order>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Total).HasColumnType("decimal(10,2)");
            e.Property(x => x.Status).HasConversion<string>();
            e.HasOne(x => x.ClientProfile).WithMany().HasForeignKey(x => x.ClientProfileId)
                .IsRequired(false).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.ReferralBarber).WithMany().HasForeignKey(x => x.ReferralBarberId)
                .IsRequired(false).OnDelete(DeleteBehavior.SetNull);
        });

        // OrderItem
        modelBuilder.Entity<OrderItem>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.UnitPrice).HasColumnType("decimal(10,2)");
            e.HasOne(x => x.Order).WithMany(x => x.Items).HasForeignKey(x => x.OrderId);
            e.HasOne(x => x.Product).WithMany(x => x.OrderItems)
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        // BarberCommission
        modelBuilder.Entity<BarberCommission>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Amount).HasColumnType("decimal(10,2)");
            e.Property(x => x.Percentage).HasColumnType("decimal(5,2)");
            e.HasOne(x => x.Order).WithOne(x => x.Commission).HasForeignKey<BarberCommission>(x => x.OrderId);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Commissions)
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Restrict);
        });

        // StoreInfo
        modelBuilder.Entity<StoreInfo>(e => { e.HasKey(x => x.Id); });

        // AdminRequest
        modelBuilder.Entity<AdminRequest>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Email);
            e.Property(x => x.Status).HasConversion<string>();
        });

        // BarberSubscription
        modelBuilder.Entity<BarberSubscription>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.MonthlyPrice).HasColumnType("decimal(10,2)");
            e.Property(x => x.Status).HasConversion<string>();
            e.HasOne(x => x.BarberProfile).WithOne(x => x.Subscription)
                .HasForeignKey<BarberSubscription>(x => x.BarberProfileId);
        });

        // Coupon
        modelBuilder.Entity<Coupon>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.DiscountValue).HasColumnType("decimal(10,2)");
            e.HasOne(x => x.TargetBarber).WithMany()
                .HasForeignKey(x => x.TargetBarberId).OnDelete(DeleteBehavior.SetNull);
        });

        // UserCoupon
        modelBuilder.Entity<UserCoupon>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.User).WithMany()
                .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Coupon).WithMany(x => x.UserCoupons)
                .HasForeignKey(x => x.CouponId).OnDelete(DeleteBehavior.Cascade);
        });

        // Promotion
        modelBuilder.Entity<Promotion>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Category).HasMaxLength(100);
        });

        // BarberPromotion
        modelBuilder.Entity<BarberPromotion>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.BarberProfileId, x.PromotionId }).IsUnique();
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Promotion).WithMany(x => x.BarberPromotions)
                .HasForeignKey(x => x.PromotionId).OnDelete(DeleteBehavior.Cascade);
        });

        // BookingUpsell
        modelBuilder.Entity<BookingUpsell>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.DiscountPercent).HasColumnType("decimal(5,2)");
            e.Property(x => x.ItemType).HasConversion<string>();
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Product).WithMany()
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.Service).WithMany()
                .HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.SetNull);
        });

        // AppointmentUpsellItem
        modelBuilder.Entity<AppointmentUpsellItem>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.ItemType).HasConversion<string>();
            e.Property(x => x.OriginalPrice).HasColumnType("decimal(10,2)");
            e.Property(x => x.DiscountPercent).HasColumnType("decimal(5,2)");
            e.Property(x => x.FinalPrice).HasColumnType("decimal(10,2)");
            e.HasOne(x => x.Appointment).WithMany(x => x.UpsellItems)
                .HasForeignKey(x => x.AppointmentId).OnDelete(DeleteBehavior.Cascade);
        });

        // LoyaltyPlan
        modelBuilder.Entity<LoyaltyPlan>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.MonthlyPrice).HasColumnType("decimal(10,2)");
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
        });

        // LoyaltyPlanService
        modelBuilder.Entity<LoyaltyPlanService>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.LoyaltyPlanId, x.ServiceId }).IsUnique();
            e.HasOne(x => x.LoyaltyPlan).WithMany(x => x.EligibleServices)
                .HasForeignKey(x => x.LoyaltyPlanId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Service).WithMany()
                .HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Cascade);
        });

        // ClientLoyaltySubscription
        modelBuilder.Entity<ClientLoyaltySubscription>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Status).HasConversion<string>();
            e.HasOne(x => x.ClientProfile).WithMany()
                .HasForeignKey(x => x.ClientProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.LoyaltyPlan).WithMany(x => x.Subscriptions)
                .HasForeignKey(x => x.LoyaltyPlanId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.BarberProfile).WithMany()
                .HasForeignKey(x => x.BarberProfileId).OnDelete(DeleteBehavior.Cascade);
        });

        // PasswordResetToken
        modelBuilder.Entity<PasswordResetToken>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.TokenHash).HasMaxLength(200);
            e.HasOne<User>().WithMany()
                .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.UserId);
        });
    }
}
