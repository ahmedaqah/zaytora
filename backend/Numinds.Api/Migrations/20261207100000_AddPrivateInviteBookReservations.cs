using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPrivateInviteGuestLinks; the model snapshot is updated to match.
    // Book-copy reservations made from a book-launch invitation: one new table, nothing existing changes.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261207100000_AddPrivateInviteBookReservations")]
    public partial class AddPrivateInviteBookReservations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PrivateInviteBookReservations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PrivateInviteId = table.Column<Guid>(type: "uuid", nullable: false),
                    GuestName = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Phone = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    Copies = table.Column<int>(type: "integer", nullable: false),
                    Note = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PrivateInviteBookReservations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PrivateInviteBookReservations_PrivateInvites_PrivateInviteId",
                        column: x => x.PrivateInviteId,
                        principalTable: "PrivateInvites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PrivateInviteBookReservations_PrivateInviteId",
                table: "PrivateInviteBookReservations",
                column: "PrivateInviteId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "PrivateInviteBookReservations");
        }
    }
}
