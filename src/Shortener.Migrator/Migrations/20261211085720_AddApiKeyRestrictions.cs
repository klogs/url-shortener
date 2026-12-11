using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Shortener.Migrator.Migrations;

/// <inheritdoc />
public partial class AddApiKeyRestrictions : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "allowed_ips",
            table: "api_keys",
            type: "character varying(4000)",
            maxLength: 4000,
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "requests_per_day",
            table: "api_keys",
            type: "integer",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "requests_per_minute",
            table: "api_keys",
            type: "integer",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "allowed_ips",
            table: "api_keys");

        migrationBuilder.DropColumn(
            name: "requests_per_day",
            table: "api_keys");

        migrationBuilder.DropColumn(
            name: "requests_per_minute",
            table: "api_keys");
    }
}
