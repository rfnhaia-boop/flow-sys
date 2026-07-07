using BarberShop.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<BarberProfile> BarberProfiles => Set<BarberProfile>();
    public DbSet<ClientProfile> ClientProfiles => Set<ClientProfile>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Availability> Availabilities => Set<Availability>();
    public DbSet<DayOff> DaysOff => Set<DayOff>();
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
            e.Property(x => x.Status).HasConversion<string>();
        });

        // Availability
        modelBuilder.Entity<Availability>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.BarberProfile).WithMany(x => x.Availabilities)
                .HasForeignKey(x => x.BarberProfileId);
            e.Property(x => x.DayOfWeek).HasConversion<string>();
        });

        // DayOff
        modelBuilder.Entity<DayOff>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Availability).WithMany(x => x.DaysOff)
                .HasForeignKey(x => x.AvailabilityId);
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
    }
}
