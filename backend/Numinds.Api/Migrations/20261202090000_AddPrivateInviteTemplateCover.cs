using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPrivateTemplates; the model snapshot is updated to match.
    // One nullable column: the picture on a customer template's card.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261202090000_AddPrivateInviteTemplateCover")]
    public partial class AddPrivateInviteTemplateCover : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TemplateCoverUrl",
                table: "PrivateInvites",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TemplateCoverUrl",
                table: "PrivateInvites");
        }
    }
}
