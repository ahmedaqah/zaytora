using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPrivateInviteGuestLinks; the model snapshot is updated to match.
    // Existing invitations get false, so nothing that exists today changes.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261205100000_AddInvitationPause")]
    public partial class AddInvitationPause : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsPaused",
                table: "Invitations",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "IsPaused", table: "Invitations");
        }
    }
}
