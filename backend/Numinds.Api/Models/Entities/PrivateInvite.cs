namespace Numinds.Api.Models.Entities;

// Hand-built invitations created by an admin in /admin/invite-builder and served
// at /invites/p/<slug>. ConfigJson is the invitation's whole content (texts, dates,
// colours, media URLs) exactly as the shared template renderer reads it.
public class PrivateInvite
{
    public Guid Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ConfigJson { get; set; } = "{}";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Temporarily switched off by an admin: the public page shows a "paused" notice and takes no new answers.
    // Nothing else is touched, so switching it back on restores the invitation exactly as it was.
    public bool IsPaused { get; set; }

    // Customer account the invitation was handed over to (read-only for them: they share it, preview it and
    // follow the RSVPs, but only an admin can edit it). Null = still admin-only, exactly as before.
    public Guid? OwnerUserId { get; set; }
    public ApplicationUser? Owner { get; set; }

    // One-time hand-off link (same idea as Invitation.TransferToken); cleared as soon as it is redeemed.
    public string? TransferToken { get; set; }
    public DateTime? TransferTokenExpiresAt { get; set; }

    // ---- Customer-designed invitations (admin-only trial, see PrivateTemplatesController) ----
    // An admin-built invitation can be marked as a template customers start from. EditableFieldsJson is the JSON
    // array of config paths (from PrivateTemplateCatalog) a customer may change in their own copy; everything else
    // (design, fonts, colours, layout) stays locked.
    public bool IsCustomerTemplate { get; set; }
    public string? EditableFieldsJson { get; set; }

    // The picture shown on the template's card in the customers' catalog (phone-frame card, like the studio's).
    public string? TemplateCoverUrl { get; set; }

    // The name an admin gives the template for the customers' catalog (home page). Null = use Title.
    public string? TemplateName { get; set; }

    // Set on a customer's copy: the template it was started from.
    public string? SourceTemplateSlug { get; set; }

    // "paid" for every invitation that exists today (admin-built ones are never gated). A customer's copy starts
    // "unpaid" (watermarked, link only opens for its owner), becomes "pending" once an order is placed and "paid"
    // when the order is confirmed.
    public string PaymentStatus { get; set; } = "paid";

    // Guest answers sent from the invitation page itself (config.rsvp.mode == "site").
    public List<PrivateInviteRsvp> Rsvps { get; set; } = [];
    public List<PrivateInviteGuestLink> GuestLinks { get; set; } = [];
}
