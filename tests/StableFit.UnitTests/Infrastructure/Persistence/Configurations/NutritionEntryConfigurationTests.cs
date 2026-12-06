using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using StableFit.Domain.Entities;
using StableFit.Domain.Enums;
using StableFit.Infrastructure.Identity;
using StableFit.Infrastructure.Persistence;

namespace StableFit.UnitTests.Infrastructure.Persistence.Configurations;

public sealed class NutritionEntryConfigurationTests : IDisposable
{
    private readonly StableFitDbContext _db;

    public NutritionEntryConfigurationTests()
    {
        var options = new DbContextOptionsBuilder<StableFitDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new StableFitDbContext(options);
    }

    public void Dispose() => _db.Dispose();

    private static NutritionEntry Entry(string userId, string food) =>
        NutritionEntry.Create(userId, new DateOnly(2026, 12, 6), MealType.Lunch, food, 200, 10, 20, 5);

    [Fact]
    public void Model_NutritionEntryUserId_IsCascadingForeignKeyToAppUser()
    {
        // Act
        var foreignKey = _db.Model.FindEntityType(typeof(NutritionEntry))!
            .GetForeignKeys()
            .Single(fk => fk.PrincipalEntityType.ClrType == typeof(AppUser));

        // Assert
        foreignKey.Properties.Select(p => p.Name).Should().Equal(nameof(NutritionEntry.UserId));
        foreignKey.IsUnique.Should().BeFalse();
        foreignKey.DeleteBehavior.Should().Be(DeleteBehavior.Cascade);
        foreignKey.GetConstraintName().Should().Be("fk_nutrition_entries_users_user_id");
    }

    [Fact]
    public async Task DeleteUser_WithDiaryEntries_DeletesOnlyThatUsersEntries()
    {
        // Arrange
        var ana = new AppUser { Id = "user-1", UserName = "ana", Email = "ana@example.com" };
        var dan = new AppUser { Id = "user-2", UserName = "dan", Email = "dan@example.com" };
        _db.Users.AddRange(ana, dan);
        _db.NutritionEntries.AddRange(Entry(ana.Id, "Ovaz"), Entry(ana.Id, "Banana"), Entry(dan.Id, "Orez"));
        await _db.SaveChangesAsync();

        // Act
        _db.Users.Remove(ana);
        await _db.SaveChangesAsync();

        // Assert
        var left = await _db.NutritionEntries.ToListAsync();
        left.Should().ContainSingle().Which.UserId.Should().Be(dan.Id);
    }
}
