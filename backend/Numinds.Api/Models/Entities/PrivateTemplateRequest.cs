namespace Numinds.Api.Models.Entities;

// A change the customer asks the admin to make to their copy of a customer template ("طلب تعديل"), sent from the
// studio's advanced settings. Status: "new" until the admin marks it "done".
public class PrivateTemplateRequest
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    // Slug of the customer's copy the request is about.
    public string InviteSlug { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Status { get; set; } = "new";
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
}
