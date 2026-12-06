using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using StableFit.Domain.Entities;
using StableFit.Infrastructure.Identity;
using StableFit.Infrastructure.Persistence;

namespace StableFit.UnitTests.Infrastructure.Persistence.Configurations;

public sealed class UserProfileConfigurationTests : IDisposable
{
    private readonly StableFitDbContext _db;

    public UserProfileConfigurationTests()
    {
        var options = new DbContextOptionsBuilder<StableFitDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new StableFitDbContext(options);
    }

    public void Dispose() => _db.Dispose();

    [Fact]
    public void Model_UserProfileUserId_IsCascadingForeignKeyToAppUser()
    {
        // Act
        var foreignKey = _db.Model.FindEntityType(typeof(UserProfile))!
            .GetForeignKeys()
            .Single(fk => fk.PrincipalEntityType.ClrType == typeof(AppUser));

        // Assert
        foreignKey.Properties.Select(p => p.Name).Should().Equal(nameof(UserProfile.UserId));
        foreignKey.IsUnique.Should().BeTrue();
        foreignKey.DeleteBehavior.Should().Be(DeleteBehavior.Cascade);
        foreignKey.GetConstraintName().Should().Be("fk_user_profiles_users_user_id");
    }

    [Fact]
    public async Task DeleteUser_WithProfile_DeletesProfile()
    {
        // Arrange
        var user = new AppUser { Id = "user-1", UserName = "ana", Email = "ana@example.com" };
        _db.Users.Add(user);
        _db.UserProfiles.Add(UserProfile.Create(user.Id, "ana", "Ana", "ana@example.com"));
        await _db.SaveChangesAsync();

        // Act
        _db.Users.Remove(user);
        await _db.SaveChangesAsync();

        // Assert
        (await _db.UserProfiles.CountAsync()).Should().Be(0);
    }
}
