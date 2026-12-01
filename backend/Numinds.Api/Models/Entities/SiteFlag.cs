namespace Numinds.Api.Models.Entities;

// A named on/off switch an admin flips from the admin panel (no redeploy). Rows are created on first write; a flag
// with no row is off.
public class SiteFlag
{
    public string Key { get; set; } = string.Empty;
    public bool Enabled { get; set; }
    public DateTime UpdatedAt { get; set; }
}
