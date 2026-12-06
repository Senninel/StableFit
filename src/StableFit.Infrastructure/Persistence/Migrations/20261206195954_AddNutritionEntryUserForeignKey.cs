using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StableFit.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNutritionEntryUserForeignKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Diary rows whose account no longer exists would break the new constraint. They are
            // unreachable (nobody can sign in as their owner), so delete them first.
            migrationBuilder.Sql(
                """
                DELETE FROM nutrition_entries n
                WHERE NOT EXISTS (SELECT 1 FROM "AspNetUsers" u WHERE u."Id" = n.user_id);
                """);

            migrationBuilder.AddForeignKey(
                name: "fk_nutrition_entries_users_user_id",
                table: "nutrition_entries",
                column: "user_id",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Only the constraint is dropped; the orphan rows deleted in Up cannot be restored.
            migrationBuilder.DropForeignKey(
                name: "fk_nutrition_entries_users_user_id",
                table: "nutrition_entries");
        }
    }
}
