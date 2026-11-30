using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPaymentMethodToggles: it only adds one nullable Invitations column
    // and the model snapshot is updated to match. Stores the URL of the logo / name image (the studio's
    // "شعار / صورة الاسم" option); it used to live only in the browser, so it vanished on save/reload.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261130210000_AddInvitationNameImageUrl")]
    public partial class AddInvitationNameImageUrl : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "NameImageUrl",
                table: "Invitations",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "NameImageUrl",
                table: "Invitations");
        }
    }
}
