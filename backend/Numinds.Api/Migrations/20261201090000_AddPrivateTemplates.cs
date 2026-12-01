using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Numinds.Api.Data;

#nullable disable

namespace Numinds.Api.Migrations
{
    // Written by hand (no Designer file), like AddPaymentMethodToggles; the model snapshot is updated to match.
    // Adds what customer-designed private invitations need: template flags and a payment status on PrivateInvites
    // (existing rows become "paid", so nothing that exists today is gated), and a small SiteFlags table for the admin-controlled "available to customers" switch (off until a row says so).
    /// <inheritdoc />
    [DbContext(typeof(NumindsDbContext))]
    [Migration("20261201090000_AddPrivateTemplates")]
    public partial class AddPrivateTemplates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsCustomerTemplate",
                table: "PrivateInvites",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "EditableFieldsJson",
                table: "PrivateInvites",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SourceTemplateSlug",
                table: "PrivateInvites",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentStatus",
                table: "PrivateInvites",
                type: "text",
                nullable: false,
                defaultValue: "paid");

            migrationBuilder.CreateTable(
                name: "SiteFlags",
                columns: table => new
                {
                    Key = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Enabled = table.Column<bool>(type: "boolean", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SiteFlags", x => x.Key);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "SiteFlags");
            migrationBuilder.DropColumn(name: "PaymentStatus", table: "PrivateInvites");
            migrationBuilder.DropColumn(name: "SourceTemplateSlug", table: "PrivateInvites");
            migrationBuilder.DropColumn(name: "EditableFieldsJson", table: "PrivateInvites");
            migrationBuilder.DropColumn(name: "IsCustomerTemplate", table: "PrivateInvites");
        }
    }
}
