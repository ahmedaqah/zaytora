using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like the other private-invite migrations; the model snapshot is updated to match.
    // A new table only: "طلب تعديل" sent by a customer of the customer-templates trial. Nothing that exists changes.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261224100000_AddPrivateTemplateRequests")]
    public partial class AddPrivateTemplateRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PrivateTemplateRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    InviteSlug = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Message = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    HandledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PrivateTemplateRequests", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PrivateTemplateRequests_CreatedAt",
                table: "PrivateTemplateRequests",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_PrivateTemplateRequests_OwnerUserId_Status",
                table: "PrivateTemplateRequests",
                columns: new[] { "OwnerUserId", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "PrivateTemplateRequests");
        }
    }
}
