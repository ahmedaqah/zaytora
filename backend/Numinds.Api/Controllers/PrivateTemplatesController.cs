using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Numinds.Api.Data;
using Numinds.Api.Models;
using Numinds.Api.Models.Dtos;
using Numinds.Api.Models.Entities;
using Numinds.Api.Services;

namespace Numinds.Api.Controllers;

// Customer-designed private invitations. An admin marks a hand-built invitation as a template and chooses which
// fields a customer may change; the customer starts a copy, edits only those fields, previews it with a watermark
// and, once it is paid, gets the clean public link.
//
// Everything customers can reach here is behind the "private-templates-public" switch (SiteFlags), which is off
// until an admin turns it on: while it is off every endpoint answers 404 to non-admins, so the feature can be
// tried from the admin panel alone.
[ApiController]
[Route("api/private-templates")]
public class PrivateTemplatesController(
    NumindsDbContext db,
    IFileStorageService storage,
    Microsoft.AspNetCore.Identity.UserManager<ApplicationUser> userManager,
    IConfiguration configuration,
    IEmailSender emailSender,
    ILogger<PrivateTemplatesController> logger,
    IDataProtectionProvider dataProtection) : ControllerBase
{
    public const string PublicFlagKey = "private-templates-public";
    private const int MaxOpenCopiesPerUser = 10;
    private const long MaxImageBytes = 8 * 1024 * 1024;
    private const long MaxAudioBytes = 15 * 1024 * 1024;
    private const string MediaFolder = "private-invites";

    private static readonly Dictionary<string, string> ImageTypes = new()
    {
        ["image/png"] = ".png",
        ["image/jpeg"] = ".jpg",
        ["image/webp"] = ".webp",
    };

    private static readonly Dictionary<string, string> AudioTypes = new()
    {
        ["audio/mpeg"] = ".mp3",
        ["audio/mp3"] = ".mp3",
        ["audio/mp4"] = ".m4a",
        ["audio/aac"] = ".aac",
    };

    // True when the URL is on our own file storage (R2 public host, or this API's host for the local-disk fallback),
    // so a customer cannot point an image / audio field at someone else's server.
    private bool IsOwnStorageUrl(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return false;
        var hosts = new List<string> { Request.Host.Host };
        if (Uri.TryCreate(configuration["Storage:R2:PublicBaseUrl"], UriKind.Absolute, out var r2)) hosts.Add(r2.Host);
        return hosts.Any(h => string.Equals(h, uri.Host, StringComparison.OrdinalIgnoreCase));
    }

    // The first bytes of the file must really be the kind it claims (the Content-Type header alone is client-supplied).
    private static async Task<bool> LooksLikeExpectedFileAsync(IFormFile file, string extension, CancellationToken ct)
    {
        var head = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = 0;
        while (read < head.Length)
        {
            var n = await stream.ReadAsync(head.AsMemory(read, head.Length - read), ct);
            if (n == 0) break;
            read += n;
        }
        if (read < 4) return false;
        return extension switch
        {
            ".png" => head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47,
            ".jpg" => head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF,
            ".webp" => read >= 12 && head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F'
                && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P',
            ".mp3" => (head[0] == 'I' && head[1] == 'D' && head[2] == '3') || (head[0] == 0xFF && (head[1] & 0xE0) == 0xE0),
            ".m4a" => read >= 12 && head[4] == 'f' && head[5] == 't' && head[6] == 'y' && head[7] == 'p',
            ".aac" => head[0] == 0xFF && (head[1] & 0xF0) == 0xF0 || (head[0] == 'I' && head[1] == 'D' && head[2] == '3'),
            _ => false,
        };
    }

    private string FrontendBaseUrl => configuration["Frontend:BaseUrl"] ?? "http://localhost:3000";

    private async Task<bool> PublicEnabledAsync(CancellationToken ct) =>
        await db.SiteFlags.AsNoTracking().AnyAsync(f => f.Key == PublicFlagKey && f.Enabled, ct);

    // Admins can always use the feature; everyone else only once the switch is on.
    private async Task<bool> CanUseAsync(CancellationToken ct) =>
        User.IsInRole(Roles.Admin) || await PublicEnabledAsync(ct);

    private async Task<Guid?> CurrentUserIdAsync()
    {
        if (User.Identity?.IsAuthenticated != true) return null;
        var user = await userManager.GetUserAsync(User);
        return user?.Id;
    }

    // The owner of a copy (or an admin); null when the caller may not touch it.
    private async Task<PrivateInvite?> LoadOwnCopyAsync(string slug, bool track, CancellationToken ct)
    {
        var userId = await CurrentUserIdAsync();
        if (userId is null) return null;
        var query = track ? db.PrivateInvites.AsQueryable() : db.PrivateInvites.AsNoTracking();
        var row = await query.FirstOrDefaultAsync(i => i.Slug == slug, ct);
        if (row is null || row.IsCustomerTemplate) return null;
        return row.OwnerUserId == userId || User.IsInRole(Roles.Admin) ? row : null;
    }

    // The fonts the template's author uploaded into the invitation (royal.customFonts: id, name).
    private static List<(string Id, string Name)> CustomFonts(JsonNode? root)
    {
        var list = new List<(string, string)>();
        if (root?["royal"]?["customFonts"] is not JsonArray arr) return list;
        foreach (var item in arr)
        {
            var id = item?["id"]?.ToString();
            if (string.IsNullOrEmpty(id) || !System.Text.RegularExpressions.Regex.IsMatch(id, @"^[\w-]{1,40}$")) continue;
            var name = item?["name"]?.ToString();
            list.Add((id, string.IsNullOrWhiteSpace(name) ? id : name!));
        }
        return list;
    }

    private static List<string> ReadEditable(PrivateInvite row)
    {
        if (string.IsNullOrWhiteSpace(row.EditableFieldsJson)) return [];
        try
        {
            return JsonSerializer.Deserialize<List<string>>(row.EditableFieldsJson) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    // ---- Switch ----

    // GET /api/private-templates/settings: whether customers can use the feature (public, a single boolean).
    [HttpGet("settings")]
    public async Task<ActionResult<PrivateTemplateSettingsDto>> GetSettings(CancellationToken ct) =>
        Ok(new PrivateTemplateSettingsDto { PublicEnabled = await PublicEnabledAsync(ct) });

    [HttpPut("settings")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PrivateTemplateSettingsDto>> SetSettings([FromBody] PrivateTemplateSettingsDto request, CancellationToken ct)
    {
        var flag = await db.SiteFlags.FirstOrDefaultAsync(f => f.Key == PublicFlagKey, ct);
        if (flag is null)
        {
            flag = new SiteFlag { Key = PublicFlagKey };
            db.SiteFlags.Add(flag);
        }
        flag.Enabled = request.PublicEnabled;
        flag.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(new PrivateTemplateSettingsDto { PublicEnabled = flag.Enabled });
    }

    // GET /api/private-templates/catalog?slug=...: the fields a template may open for customers. With a slug only the
    // fields that invitation's look (layout.mode) actually draws are returned; without one, every field.
    [HttpGet("catalog")]
    [Authorize]
    public async Task<ActionResult<IEnumerable<PrivateTemplateFieldCatalogDto>>> GetCatalog([FromQuery] string? slug, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();

        IEnumerable<PrivateTemplateField> fields = PrivateTemplateCatalog.Fields;
        if (!string.IsNullOrWhiteSpace(slug))
        {
            var row = await db.PrivateInvites.AsNoTracking().FirstOrDefaultAsync(i => i.Slug == slug, ct);
            if (row is null) return NotFound(new { message = "Invitation not found." });
            fields = PrivateTemplateCatalog.FieldsFor(PrivateTemplateCatalog.LookOf(row.ConfigJson));
        }
        // the always-open groups (sections, titles and buttons, programme, header letter) need no ticking
        return Ok(fields.Where(f => !PrivateTemplateCatalog.AlwaysOpenGroups.Contains(f.Group)).Select(f => new PrivateTemplateFieldCatalogDto
        {
            Path = f.Path,
            Label = f.Label,
            Type = f.Type,
            Group = f.Group,
            GroupLabel = PrivateTemplateCatalog.GroupLabels.GetValueOrDefault(f.Group, f.Group),
        }));
    }

    // ---- Change requests: the customer asks the admin to change something the studio cannot ----

    private const int MaxOpenRequestsPerUser = 5;

    // POST /api/private-templates/requests: saves the request, and mails every admin about it.
    [HttpPost("requests")]
    [Authorize]
    public async Task<ActionResult<PrivateTemplateRequestDto>> CreateRequest([FromBody] PrivateTemplateRequestCreate request, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        var userId = await CurrentUserIdAsync();
        if (userId is null) return Unauthorized();
        var row = await LoadOwnCopyAsync(request.Slug, track: false, ct);
        if (row is null) return NotFound();

        var message = (request.Message ?? string.Empty).Trim();
        if (message.Length < 5 || message.Length > 2000) return BadRequest(new { message = "Write 5 to 2000 characters." });
        var open = await db.PrivateTemplateRequests.CountAsync(r => r.OwnerUserId == userId && r.Status == "new", ct);
        if (open >= MaxOpenRequestsPerUser) return BadRequest(new { message = "You already have several open requests." });

        var entity = new PrivateTemplateRequest
        {
            Id = Guid.NewGuid(),
            OwnerUserId = userId.Value,
            InviteSlug = row.Slug,
            Message = message,
            Status = "new",
            CreatedAt = DateTime.UtcNow,
        };
        db.PrivateTemplateRequests.Add(entity);
        await db.SaveChangesAsync(ct);

        // The request is already saved; a failed mail must not turn it into an error for the customer.
        try
        {
            var owner = await userManager.GetUserAsync(User);
            var admins = await userManager.GetUsersInRoleAsync(Roles.Admin);
            var safe = System.Net.WebUtility.HtmlEncode(message).Replace("\n", "<br>");
            var who = System.Net.WebUtility.HtmlEncode(owner?.Email ?? "");
            foreach (var admin in admins.Where(a => !string.IsNullOrWhiteSpace(a.Email)))
            {
                await emailSender.SendAsync(
                    admin.Email!,
                    "طلب تعديل جديد على دعوة زبون",
                    $"<p>وصل طلب تعديل جديد من <b>{who}</b>.</p><p>{safe}</p>" +
                    $"<p>الدعوة: <a href=\"{FrontendBaseUrl}/invites/p/{row.Slug}\">{row.Slug}</a></p>" +
                    $"<p>تجده أيضاً في صفحة إدارة القوالب: <a href=\"{FrontendBaseUrl}/admin/private-templates\">{FrontendBaseUrl}/admin/private-templates</a></p>",
                    ct);
            }
        }
        catch (Exception e)
        {
            logger.LogWarning(e, "Could not mail the admins about change request {RequestId}", entity.Id);
        }

        return Ok(ToRequestDto(entity, row.Title, owner: null));
    }

    // GET /api/private-templates/requests/mine?slug=...: the customer's own requests for one copy.
    [HttpGet("requests/mine")]
    [Authorize]
    public async Task<ActionResult<IEnumerable<PrivateTemplateRequestDto>>> MyRequests([FromQuery] string slug, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        var userId = await CurrentUserIdAsync();
        if (userId is null) return Unauthorized();
        var rows = await db.PrivateTemplateRequests.AsNoTracking()
            .Where(r => r.OwnerUserId == userId && r.InviteSlug == slug)
            .OrderByDescending(r => r.CreatedAt).Take(20).ToListAsync(ct);
        return Ok(rows.Select(r => ToRequestDto(r, string.Empty, owner: null)));
    }

    // GET /api/private-templates/admin/requests: every request, newest first (admin only).
    [HttpGet("admin/requests")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IEnumerable<PrivateTemplateRequestDto>>> AdminRequests(CancellationToken ct)
    {
        var rows = await db.PrivateTemplateRequests.AsNoTracking().OrderBy(r => r.Status == "new" ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt).Take(200).ToListAsync(ct);
        var ownerIds = rows.Select(r => r.OwnerUserId).Distinct().ToList();
        var owners = await db.Users.AsNoTracking().Where(u => ownerIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);
        var slugs = rows.Select(r => r.InviteSlug).Distinct().ToList();
        var titles = await db.PrivateInvites.AsNoTracking().Where(i => slugs.Contains(i.Slug)).ToDictionaryAsync(i => i.Slug, i => i.Title, ct);
        return Ok(rows.Select(r => ToRequestDto(r, titles.GetValueOrDefault(r.InviteSlug) ?? string.Empty, owners.GetValueOrDefault(r.OwnerUserId))));
    }

    // PUT /api/private-templates/admin/requests/{id}: mark a request done (or open again).
    [HttpPut("admin/requests/{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> UpdateRequest(Guid id, [FromBody] PrivateTemplateRequestStatusUpdate update, CancellationToken ct)
    {
        if (update.Status is not ("new" or "done")) return BadRequest(new { message = "Invalid status." });
        var row = await db.PrivateTemplateRequests.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (row is null) return NotFound();
        row.Status = update.Status;
        row.HandledAt = update.Status == "done" ? DateTime.UtcNow : null;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static PrivateTemplateRequestDto ToRequestDto(PrivateTemplateRequest r, string title, ApplicationUser? owner) => new()
    {
        Id = r.Id,
        InviteSlug = r.InviteSlug,
        InviteTitle = title,
        Message = r.Message,
        Status = r.Status,
        CreatedAt = r.CreatedAt,
        HandledAt = r.HandledAt,
        OwnerEmail = owner?.Email,
        OwnerName = owner?.DisplayName,
    };

    // ---- Admin: choose templates ----

    // PUT /api/private-templates/admin/templates/{slug}: mark / unmark an invitation as a customer template and
    // choose its editable fields and card picture. A template is never shown without a watermark and never takes guest answers.
    [HttpPut("admin/templates/{slug}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> MarkTemplate(string slug, [FromBody] PrivateTemplateMarkRequest request, CancellationToken ct)
    {
        var row = await db.PrivateInvites.FirstOrDefaultAsync(i => i.Slug == slug, ct);
        if (row is null) return NotFound(new { message = "Invitation not found." });
        if (row.SourceTemplateSlug is not null)
        {
            return BadRequest(new { message = "A customer's copy cannot be a template." });
        }

        var fields = request.EditableFields.Distinct().ToList();
        var look = PrivateTemplateCatalog.LookOf(row.ConfigJson);
        if (fields.Any(path => PrivateTemplateCatalog.Find(path) is not { } f || !f.AppliesTo(look)))
        {
            // Unknown, or a field this invitation's look never draws (it would do nothing for the customer).
            return BadRequest(new { message = "Unknown field, or one this invitation's look does not show." });
        }
        if (request.IsTemplate && fields.Count == 0)
        {
            return BadRequest(new { message = "Choose at least one field customers can edit." });
        }

        // The card picture: one of our own uploaded images, or none. It is dropped together with the template flag.
        var cover = request.IsTemplate ? (request.CoverImageUrl ?? string.Empty).Trim() : string.Empty;
        if (cover.Length > 0
            && (PrivateTemplateCatalog.Validate(new PrivateTemplateField("templateCover", "Card picture", "image", "media", "all"), cover) is not null
                || !IsOwnStorageUrl(cover)))
        {
            return BadRequest(new { message = "Upload the card picture first." });
        }
        var oldCover = row.TemplateCoverUrl;
        var newCover = cover.Length > 0 ? cover : null;

        row.IsCustomerTemplate = request.IsTemplate;
        row.EditableFieldsJson = request.IsTemplate ? JsonSerializer.Serialize(fields) : null;
        row.TemplateCoverUrl = newCover;
        var templateName = request.IsTemplate ? (request.TemplateName ?? string.Empty).Trim() : string.Empty;
        row.TemplateName = templateName.Length > 0 ? (templateName.Length > 120 ? templateName[..120] : templateName) : null;
        await db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(oldCover) && oldCover != newCover)
        {
            await storage.DeleteAsync(oldCover, ct);
        }
        return NoContent();
    }

    // POST /api/private-templates/admin/templates/{slug}/safe-copy: a copy of an invitation (or template) with every
    // personal detail replaced by the same sample values, so it can be shown to the public. The original is not changed,
    // except that a template flag moves to the safe copy (the customers' copies follow it).
    [HttpPost("admin/templates/{slug}/safe-copy")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<object>> SafeCopy(string slug, CancellationToken ct)
    {
        var source = await db.PrivateInvites.FirstOrDefaultAsync(i => i.Slug == slug && i.SourceTemplateSlug == null, ct);
        if (source is null) return NotFound();

        string config;
        try
        {
            config = PrivateTemplateSanitizer.Sanitize(source.ConfigJson);
        }
        catch (JsonException)
        {
            return BadRequest(new { message = "The invitation's data could not be read." });
        }

        string newSlug;
        do
        {
            newSlug = "t-" + Guid.NewGuid().ToString("N")[..8];
        }
        while (await db.PrivateInvites.AnyAsync(i => i.Slug == newSlug, ct));

        var wasTemplate = source.IsCustomerTemplate;
        var name = string.IsNullOrWhiteSpace(source.TemplateName) ? "قالب جديد" : source.TemplateName!;
        var now = DateTime.UtcNow;
        var copy = new PrivateInvite
        {
            Id = Guid.NewGuid(),
            Slug = newSlug,
            // the original title usually carries the real names
            Title = name,
            TemplateName = wasTemplate ? source.TemplateName : null,
            ConfigJson = config,
            CreatedAt = now,
            UpdatedAt = now,
            IsCustomerTemplate = wasTemplate,
            EditableFieldsJson = wasTemplate ? source.EditableFieldsJson : null,
            // the card picture is usually a picture of the real invitation: the admin uploads a new one
            TemplateCoverUrl = null,
            PaymentStatus = "paid",
        };
        db.PrivateInvites.Add(copy);

        if (wasTemplate)
        {
            // customers' copies (unpaid or paid) read the editable fields from their source template
            var followers = await db.PrivateInvites.Where(i => i.SourceTemplateSlug == slug).ToListAsync(ct);
            foreach (var f in followers) f.SourceTemplateSlug = newSlug;

            source.IsCustomerTemplate = false;
            source.EditableFieldsJson = null;
            source.TemplateCoverUrl = null; // the file stays in storage: it may still be shown elsewhere
            source.TemplateName = null;
            source.UpdatedAt = now;
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { slug = newSlug, wasTemplate });
    }

    // ---- Customer flow ----

    // GET /api/private-templates: the templates a customer can start from.
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IEnumerable<PrivateTemplateCardDto>>> List(CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();

        var rows = await db.PrivateInvites.AsNoTracking()
            .Where(i => i.IsCustomerTemplate)
            .OrderByDescending(i => i.UpdatedAt)
            .ToListAsync(ct);

        var cards = new List<PrivateTemplateCardDto>();
        foreach (var r in rows)
        {
            JsonNode? root = null;
            try { root = JsonNode.Parse(r.ConfigJson); } catch (JsonException) { }
            cards.Add(new PrivateTemplateCardDto
            {
                Slug = r.Slug,
                Title = string.IsNullOrWhiteSpace(r.TemplateName) ? r.Title : r.TemplateName,
                CoverImage = r.TemplateCoverUrl
                    ?? PrivateTemplateCatalog.Read(root, "ogImage")
                    ?? PrivateTemplateCatalog.Read(root, "media.bgPoster")
                    ?? PrivateTemplateCatalog.Read(root, "media.coverPoster"),
                Name1 = PrivateTemplateCatalog.Read(root, "hero.name1"),
                Name2 = PrivateTemplateCatalog.Read(root, "hero.name2"),
            });
        }
        return Ok(cards);
    }

    // POST /api/private-templates/start/{slug}: makes the signed-in user their own copy of a template.
    [HttpPost("start/{slug}")]
    [Authorize]
    public async Task<ActionResult<PrivateTemplateStartResponse>> Start(string slug, [FromQuery] bool fresh, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        var userId = await CurrentUserIdAsync();
        if (userId is null) return Unauthorized();

        var template = await db.PrivateInvites.AsNoTracking().FirstOrDefaultAsync(i => i.Slug == slug && i.IsCustomerTemplate, ct);
        if (template is null) return NotFound(new { message = "Template not found." });

        // Choosing the same template again continues the unpaid copy the user already has instead of piling up another one.
        // fresh=true ("start over") drops that copy and makes a clean one.
        var existing = await db.PrivateInvites
            .Where(i => i.OwnerUserId == userId && i.SourceTemplateSlug == slug && i.PaymentStatus != "paid")
            .OrderByDescending(i => i.UpdatedAt)
            .ToListAsync(ct);
        if (existing.Count > 0 && !fresh)
        {
            return Ok(new PrivateTemplateStartResponse { Slug = existing[0].Slug });
        }
        if (existing.Count > 0)
        {
            // a copy whose order is pending (payment in flight) is never dropped: the confirmation must find it
            db.PrivateInvites.RemoveRange(existing.Where(i => i.PaymentStatus == "unpaid"));
            await db.SaveChangesAsync(ct);
        }

        var open = await db.PrivateInvites.CountAsync(i => i.OwnerUserId == userId && i.PaymentStatus != "paid", ct);
        if (open >= MaxOpenCopiesPerUser)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new { message = "Too many unpaid invitations. Finish or pay for one first." });
        }

        var now = DateTime.UtcNow;
        var copy = new PrivateInvite
        {
            Id = Guid.NewGuid(),
            Slug = $"c-{Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(6)).ToLowerInvariant()}",
            Title = string.IsNullOrWhiteSpace(template.TemplateName) ? template.Title : template.TemplateName,
            ConfigJson = PrivateCopyActivator.WithSiteRsvp(template.ConfigJson),
            CreatedAt = now,
            UpdatedAt = now,
            OwnerUserId = userId,
            SourceTemplateSlug = template.Slug,
            EditableFieldsJson = template.EditableFieldsJson,
            IsCustomerTemplate = false,
            PaymentStatus = "unpaid",
        };
        db.PrivateInvites.Add(copy);
        await db.SaveChangesAsync(ct);
        return Ok(new PrivateTemplateStartResponse { Slug = copy.Slug });
    }

    // GET /api/private-templates/admin/copies: how many unpaid trial copies exist (admin only).
    [HttpGet("admin/copies")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<object>> CountCopies(CancellationToken ct)
    {
        var count = await db.PrivateInvites.CountAsync(i => i.SourceTemplateSlug != null && i.PaymentStatus != "paid", ct);
        return Ok(new { count });
    }

    // DELETE /api/private-templates/admin/copies: removes every unpaid copy made from a customer template. Paid copies,
    // templates and all other invitations are never touched (admin only).
    [HttpDelete("admin/copies")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<object>> DeleteCopies(CancellationToken ct)
    {
        var rows = await db.PrivateInvites
            .Where(i => i.SourceTemplateSlug != null && i.PaymentStatus != "paid" && !i.IsCustomerTemplate)
            .ToListAsync(ct);
        db.PrivateInvites.RemoveRange(rows);
        await db.SaveChangesAsync(ct);
        return Ok(new { deleted = rows.Count });
    }

    // GET /api/private-templates/mine/{slug}: the form (editable fields with their current values) for one copy.
    [HttpGet("mine/{slug}")]
    [Authorize]
    public async Task<ActionResult<PrivateTemplateCopyDto>> GetCopy(string slug, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        var row = await LoadOwnCopyAsync(slug, track: false, ct);
        if (row is null) return NotFound();

        JsonNode? root = null;
        try { root = JsonNode.Parse(row.ConfigJson); } catch (JsonException) { }

        // In catalog order (grouped), and only fields this invitation's look draws: templates saved before the fields were
        // tied to a look may list some that do nothing, and those are simply not offered.
        var look = PrivateTemplateCatalog.LookOf(row.ConfigJson);
        var editable = ReadEditable(row).ToHashSet();
        var fields = new List<PrivateTemplateFieldDto>();
        var open = PrivateTemplateCatalog.FieldsFor(look).Where(f => PrivateTemplateCatalog.IsOpen(f, editable, look)).ToList();
        foreach (var field in open.Concat(open.SelectMany(PrivateTemplateCatalog.StyleFieldsOf)))
        {
            fields.Add(new PrivateTemplateFieldDto
            {
                Path = field.Path,
                Label = field.Label,
                Type = field.Type,
                Group = field.Group,
                GroupLabel = PrivateTemplateCatalog.GroupLabels.GetValueOrDefault(field.Group, field.Group),
                Value = PrivateTemplateCatalog.Read(root, path: field.Path) ?? string.Empty,
            });
        }

        var fontOptions = new List<PrivateTemplateFontOptionDto>();
        foreach (var (id, name) in CustomFonts(root))
        {
            fontOptions.Add(new PrivateTemplateFontOptionDto { Value = "cf:" + id, Label = name, Uploaded = true });
        }
        foreach (var (value, label) in PrivateTemplateCatalog.BuiltInFonts)
        {
            fontOptions.Add(new PrivateTemplateFontOptionDto { Value = value, Label = label });
        }

        return Ok(new PrivateTemplateCopyDto
        {
            FontOptions = fontOptions,
            Slug = row.Slug,
            Title = row.Title,
            PaymentStatus = row.PaymentStatus,
            SourceTemplateSlug = row.SourceTemplateSlug,
            Fields = fields,
        });
    }

    // PUT /api/private-templates/mine/{slug}: saves the values of the editable fields. Any path the template does
    // not allow is rejected, so nothing outside the chosen fields can change. Allowed before and after payment.
    [HttpPut("mine/{slug}")]
    [Authorize]
    public async Task<IActionResult> SaveCopy(string slug, [FromBody] PrivateTemplateSaveRequest request, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        var row = await LoadOwnCopyAsync(slug, track: true, ct);
        if (row is null) return NotFound();

        var look = PrivateTemplateCatalog.LookOf(row.ConfigJson);
        var editable = ReadEditable(row).ToHashSet();
        JsonObject? root;
        try { root = JsonNode.Parse(row.ConfigJson) as JsonObject; } catch (JsonException) { root = null; }
        if (root is null) return Problem("Invitation content is damaged.", statusCode: 500);

        var oldUploads = new List<string>();
        foreach (var (path, raw) in request.Values)
        {
            var field = PrivateTemplateCatalog.Resolve(path, editable, look);
            if (field is null)
            {
                return BadRequest(new { message = $"Field '{path}' cannot be edited." });
            }

            var value = (raw ?? string.Empty).Trim();
            var error = PrivateTemplateCatalog.Validate(field, value);
            if (error is null && field.Type is "image" or "audio" && value.Length > 0 && !IsOwnStorageUrl(value))
            {
                error = "Upload the file first.";
            }
            if (error is null && field.Type == "font" && value.StartsWith("cf:", StringComparison.Ordinal)
                && !CustomFonts(root).Any(f => "cf:" + f.Id == value))
            {
                error = "Unknown font.";
            }
            if (error is not null)
            {
                return BadRequest(new { message = $"{field.Label}: {error}" });
            }

            var previous = PrivateTemplateCatalog.Read(root, path);
            if (field.Type is "image" or "audio" && !string.IsNullOrEmpty(previous) && previous != value
                && previous.Contains("/private-invites/", StringComparison.Ordinal)
                && row.SourceTemplateSlug is not null)
            {
                oldUploads.Add(previous);
            }
            PrivateTemplateCatalog.Write(root, path, value);
        }

        // Relaxed escaping keeps Arabic readable and the stored text compact (the default would write every letter as \uXXXX).
        var newConfig = root.ToJsonString(new JsonSerializerOptions
        {
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        });
        if (newConfig.Length > 200_000)
        {
            return BadRequest(new { message = "Invitation content is too large." });
        }
        row.ConfigJson = newConfig;

        // The card title follows the names, so the owner's list shows who it is for.
        var title = PrivateCopyActivator.TitleFor(root);
        if (title is not null)
        {
            row.Title = title;
        }
        row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        // Only files that are not part of the template itself (uploaded for this copy) are removed when replaced.
        foreach (var url in oldUploads)
        {
            var stillUsed = await db.PrivateInvites.AsNoTracking().AnyAsync(i => i.Id != row.Id && i.ConfigJson.Contains(url), ct);
            if (!stillUsed) await storage.DeleteAsync(url, ct);
        }
        return NoContent();
    }

    // POST /api/private-templates/preview-link/{slug}: a short-lived link to the (watermarked) page of a copy that is not
    // paid yet, or of a template. The page itself is rendered by the website's server, which cannot see the
    // customer's sign-in, so the link carries a signed, expiring token instead.
    [HttpPost("preview-link/{slug}")]
    [AllowAnonymous] // a visitor of the home page may preview a template (not a copy) before signing in; the global rate limit applies
    public async Task<ActionResult<PrivateTemplatePreviewLinkDto>> PreviewLink(string slug, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();

        var row = await db.PrivateInvites.AsNoTracking().FirstOrDefaultAsync(i => i.Slug == slug, ct);
        if (row is null) return NotFound();
        // A template can be previewed (watermarked) by anyone who may use the feature, so a customer can look at it
        // before choosing; a copy only by its owner or an admin.
        if (!row.IsCustomerTemplate && (User.Identity?.IsAuthenticated != true || await LoadOwnCopyAsync(slug, track: false, ct) is null))
        {
            return NotFound();
        }

        var token = PrivateInvitePreviewTokens.Create(dataProtection, slug);
        return Ok(new PrivateTemplatePreviewLinkDto
        {
            Url = $"{FrontendBaseUrl}/invites/p/{slug}?pt={Uri.EscapeDataString(token)}",
        });
    }

    // POST /api/private-templates/mine/{slug}/simulate-payment (admin only): marks a copy paid so the trial can show
    // what the customer sees after paying (watermark gone, public link open). Real orders replace this later.
    [HttpPost("mine/{slug}/simulate-payment")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SimulatePayment(string slug, CancellationToken ct)
    {
        var row = await db.PrivateInvites.FirstOrDefaultAsync(i => i.Slug == slug && !i.IsCustomerTemplate && i.SourceTemplateSlug != null, ct);
        if (row is null) return NotFound();

        if (row.PaymentStatus != "paid") await PrivateCopyActivator.ActivateAsync(db, row, ct);
        row.PaymentStatus = "paid";
        row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // POST /api/private-templates/media: a customer's own photo or music for one of the image / audio fields.
    // Images and audio only, small limits; the returned URL is the only value those fields accept.
    [HttpPost("media")]
    [Authorize]
    [RequestSizeLimit(MaxAudioBytes + 1024 * 1024)]
    public async Task<ActionResult<PrivateInviteMediaUploadResponse>> UploadMedia(IFormFile file, CancellationToken ct)
    {
        if (!await CanUseAsync(ct)) return NotFound();
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "No file uploaded." });
        }

        var contentType = file.ContentType.ToLowerInvariant();
        string? extension;
        long limit;
        if (ImageTypes.TryGetValue(contentType, out extension)) limit = MaxImageBytes;
        else if (AudioTypes.TryGetValue(contentType, out extension)) limit = MaxAudioBytes;
        else return BadRequest(new { message = "Unsupported file type. Use JPG/PNG/WebP images or MP3/M4A audio." });

        if (file.Length > limit)
        {
            return BadRequest(new { message = $"File must be {limit / (1024 * 1024)}MB or smaller." });
        }

        if (!await LooksLikeExpectedFileAsync(file, extension, ct))
        {
            return BadRequest(new { message = "The file content does not match its type." });
        }

        var url = await storage.UploadAsync(file, MediaFolder, extension, $"{Request.Scheme}://{Request.Host}", ct);
        return Ok(new PrivateInviteMediaUploadResponse { Url = url });
    }
}

// Signed, expiring proof that the holder was allowed to preview one specific invitation page.
public static class PrivateInvitePreviewTokens
{
    private const string Purpose = "private-invite-preview";
    private static readonly TimeSpan Lifetime = TimeSpan.FromHours(2);

    public static string Create(IDataProtectionProvider provider, string slug) =>
        provider.CreateProtector(Purpose).ToTimeLimitedDataProtector().Protect(slug, Lifetime);

    public static bool IsValid(IDataProtectionProvider provider, string slug, string? token)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 1000) return false;
        try
        {
            return provider.CreateProtector(Purpose).ToTimeLimitedDataProtector().Unprotect(token) == slug;
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            return false;
        }
    }
}
