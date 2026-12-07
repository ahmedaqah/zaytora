namespace Numinds.Api.Models.Entities;

// One guest's request to reserve copies of the book announced on a private invitation (book-launch invitations).
public class PrivateInviteBookReservation
{
    public Guid Id { get; set; }
    public Guid PrivateInviteId { get; set; }
    public PrivateInvite? PrivateInvite { get; set; }

    public string GuestName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public int Copies { get; set; } = 1;
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }
}
