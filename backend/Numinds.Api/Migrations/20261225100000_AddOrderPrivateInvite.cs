using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like the other private-invite migrations; the model snapshot is updated to match.
    // One nullable column on Orders: the customer-template copy an order pays for. Existing orders keep NULL.
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261225100000_AddOrderPrivateInvite")]
    public partial class AddOrderPrivateInvite : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "PrivateInviteId",
                table: "Orders",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Orders_PrivateInviteId",
                table: "Orders",
                column: "PrivateInviteId");

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_PrivateInvites_PrivateInviteId",
                table: "Orders",
                column: "PrivateInviteId",
                principalTable: "PrivateInvites",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(name: "FK_Orders_PrivateInvites_PrivateInviteId", table: "Orders");
            migrationBuilder.DropIndex(name: "IX_Orders_PrivateInviteId", table: "Orders");
            migrationBuilder.DropColumn(name: "PrivateInviteId", table: "Orders");
        }
    }
}
