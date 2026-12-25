using System.Text.Json;

namespace Numinds.Api.Models.Dtos;

public class PrivateInviteDto
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public JsonElement Config { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public bool IsPaused { get; set; }

    // True for a template or an unpaid customer copy: the page draws the preview watermark and takes no answers.
    public bool Watermark { get; set; }
    public string PaymentStatus { get; set; } = "paid";
    public bool IsCustomerTemplate { get; set; }
    public List<string> EditableFields { get; set; } = [];
    public string? SourceTemplateSlug { get; set; }
    public string? TemplateCoverUrl { get; set; }
    public string? TemplateName { get; set; }

    // Filled for admins only (GET /api/private-invites): e-mail of the customer account it was handed to, if any.
    public string? OwnerEmail { get; set; }
}

public class PrivateInviteWriteRequest
{
    public string Title { get; set; } = string.Empty;
    public JsonElement Config { get; set; }
}

public class PrivateInviteMediaUploadResponse
{
    public string Url { get; set; } = string.Empty;
}

// POST /api/private-invites/{slug}/transfer-link
public class PrivateInviteTransferLinkDto
{
    public string Url { get; set; } = string.Empty;
}

// POST /api/private-invites/{slug}/pause (admin)
public class PrivateInvitePauseRequest
{
    public bool Paused { get; set; }
}

// POST /api/private-invites/claim-transfer
public class ClaimPrivateInviteRequest
{
    public string Token { get; set; } = string.Empty;
}

public class ClaimPrivateInviteResponse
{
    public string Slug { get; set; } = string.Empty;
}

// POST /api/private-invites/{slug}/rsvp (a guest, from the invitation page)
public class PrivateInviteRsvpRequest
{
    public string GuestName { get; set; } = string.Empty;
    public bool? Attending { get; set; }
    public int? GuestCount { get; set; }
    public string? Message { get; set; }

    // The personal link the answer comes through (?g=<code>), if any; it caps the number of guests.
    public string? Code { get; set; }
}

public class PrivateInviteRsvpDto
{
    public string Id { get; set; } = string.Empty;
    public string GuestName { get; set; } = string.Empty;
    public bool? Attending { get; set; }
    public int? GuestCount { get; set; }
    public string? Message { get; set; }
    public DateTime CreatedAt { get; set; }
}

// GET /api/private-invites/{slug}/wishes (public): only names and messages, never counts or attendance.
public class PrivateInviteWishDto
{
    public string GuestName { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

// GET /api/private-invites/mine: a read-only card on the customer's dashboard.
public class OwnedPrivateInviteDto
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Name1 { get; set; }
    public string? Name2 { get; set; }
    public string? DateText { get; set; }
    public string? EventStart { get; set; }
    public bool SiteRsvp { get; set; }
    public bool ShowWishes { get; set; }
    public int ResponsesCount { get; set; }
    public int AttendingCount { get; set; }
    public int DeclinedCount { get; set; }
    public bool BookReserve { get; set; }
    public int BookReservationsCount { get; set; }
    public bool IsPaused { get; set; }
    public string PaymentStatus { get; set; } = "paid";
    // True for a copy made from a customer template: the owner may edit it (an admin-built invitation is admin-only).
    public bool IsCustomerCopy { get; set; }
    public DateTime UpdatedAt { get; set; }
}

// POST /api/private-invites/{slug}/guest-links (owner): a new personal link with a highest number of guests.
public class PrivateInviteGuestLinkCreateRequest
{
    public int MaxGuests { get; set; }
    public string? Note { get; set; }
}

// One row of the owner's "ضيوفي" list.
public class PrivateInviteGuestLinkDto
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public int MaxGuests { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    // "pending" (no answer yet), "attending" or "declined".
    public string Status { get; set; } = "pending";
    public string? GuestName { get; set; }
    public int? GuestCount { get; set; }
    public string? Message { get; set; }
    public DateTime? AnsweredAt { get; set; }
}

// GET /api/private-invites/{slug}/guest/{code} (public, used by the invitation page): the cap and the guest's own earlier answer.
public class PrivateInviteGuestInfoDto
{
    public int MaxGuests { get; set; }
    public PrivateInviteGuestAnswerDto? Response { get; set; }
}

public class PrivateInviteGuestAnswerDto
{
    public string GuestName { get; set; } = string.Empty;
    public bool? Attending { get; set; }
    public int? GuestCount { get; set; }
    public string? Message { get; set; }
}

// POST /api/private-invites/{slug}/book-reservations (a guest, from the invitation page)
public class PrivateInviteBookReservationRequest
{
    public string GuestName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public int? Copies { get; set; }
    public string? Note { get; set; }
}

public class PrivateInviteBookReservationDto
{
    public string Id { get; set; } = string.Empty;
    public string GuestName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public int Copies { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }
}
