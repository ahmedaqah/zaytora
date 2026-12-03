using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPrivateTemplates; the model snapshot is updated to match.
    // Personal links of a private invitation ("ضيوفي"): a new table, and a nullable link column on the answers
    // (existing answers keep NULL, so nothing that exists today changes).
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261203100000_AddPrivateInviteGuestLinks")]
    public partial class AddPrivateInviteGuestLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PrivateInviteGuestLinks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PrivateInviteId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    MaxGuests = table.Column<int>(type: "integer", nullable: false),
                    Note = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PrivateInviteGuestLinks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PrivateInviteGuestLinks_PrivateInvites_PrivateInviteId",
                        column: x => x.PrivateInviteId,
                        principalTable: "PrivateInvites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddColumn<Guid>(
                name: "GuestLinkId",
                table: "PrivateInviteRsvps",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PrivateInviteGuestLinks_Code",
                table: "PrivateInviteGuestLinks",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PrivateInviteGuestLinks_PrivateInviteId",
                table: "PrivateInviteGuestLinks",
                column: "PrivateInviteId");

            migrationBuilder.CreateIndex(
                name: "IX_PrivateInviteRsvps_GuestLinkId",
                table: "PrivateInviteRsvps",
                column: "GuestLinkId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_PrivateInviteRsvps_PrivateInviteGuestLinks_GuestLinkId",
                table: "PrivateInviteRsvps",
                column: "GuestLinkId",
                principalTable: "PrivateInviteGuestLinks",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PrivateInviteRsvps_PrivateInviteGuestLinks_GuestLinkId",
                table: "PrivateInviteRsvps");
            migrationBuilder.DropIndex(name: "IX_PrivateInviteRsvps_GuestLinkId", table: "PrivateInviteRsvps");
            migrationBuilder.DropColumn(name: "GuestLinkId", table: "PrivateInviteRsvps");
            migrationBuilder.DropTable(name: "PrivateInviteGuestLinks");
        }
    }
}
