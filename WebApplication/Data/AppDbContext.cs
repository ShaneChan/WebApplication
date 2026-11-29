using Microsoft.EntityFrameworkCore;
using WebApplication.Models;

namespace WebApplication.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<TodoItem> Todos => Set<TodoItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var todo = modelBuilder.Entity<TodoItem>();
        todo.ToTable("todos");
        todo.HasKey(item => item.Id);
        todo.Property(item => item.Id).HasColumnName("id");
        todo.Property(item => item.Title).HasColumnName("title").HasMaxLength(TodoItem.MaxTitleLength).IsRequired();
        todo.Property(item => item.IsCompleted).HasColumnName("is_completed");
        todo.Property(item => item.CreatedAt).HasColumnName("created_at");
    }
}
