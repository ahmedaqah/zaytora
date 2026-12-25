using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like the other private-invite migrations; the model snapshot is updated to match.
    // One nullable column: the name an admin gives a customer template for the catalog. Nothing that exists changes.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261225120000_AddPrivateInviteTemplateName")]
    public partial class AddPrivateInviteTemplateName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TemplateName",
                table: "PrivateInvites",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "TemplateName", table: "PrivateInvites");
        }
    }
}
