namespace Numinds.Api.Models.Entities;

// One personal link of a private invitation: it carries the highest number of people the guest may bring and holds
// at most one answer (PrivateInviteRsvp.GuestLinkId). Created by the invitation's owner from the "ضيوفي" list.
public class PrivateInviteGuestLink
{
    public Guid Id { get; set; }
    public Guid PrivateInviteId { get; set; }
    public PrivateInvite? PrivateInvite { get; set; }

    // Random, unguessable, goes in the link as ?g=<code>.
    public string Code { get; set; } = string.Empty;
    public int MaxGuests { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    public PrivateInviteRsvp? Rsvp { get; set; }
}
