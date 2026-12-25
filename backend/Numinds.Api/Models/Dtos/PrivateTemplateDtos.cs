namespace Numinds.Api.Models.Dtos;

// GET /api/private-templates: what a customer (or the admin trial) can start from.
public class PrivateTemplateCardDto
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? CoverImage { get; set; }
    public string? Name1 { get; set; }
    public string? Name2 { get; set; }
}

public class PrivateTemplateFieldDto
{
    public string Path { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Group { get; set; } = string.Empty;
    public string GroupLabel { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}

// GET /api/private-templates/mine/{slug}
public class PrivateTemplateCopyDto
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public string? SourceTemplateSlug { get; set; }
    public List<PrivateTemplateFieldDto> Fields { get; set; } = [];

    // The fonts the customer may pick for "font" fields: the template author's uploaded fonts first, then the built-in ones.
    public List<PrivateTemplateFontOptionDto> FontOptions { get; set; } = [];
}

public class PrivateTemplateFontOptionDto
{
    public string Value { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public bool Uploaded { get; set; }
}

// PUT /api/private-templates/mine/{slug}: path -> new value, only paths the template allows.
public class PrivateTemplateSaveRequest
{
    public Dictionary<string, string> Values { get; set; } = [];
}

// PUT /api/private-templates/admin/templates/{slug}
public class PrivateTemplateMarkRequest
{
    public bool IsTemplate { get; set; }
    public List<string> EditableFields { get; set; } = [];
    // The card picture (an uploaded image URL from our storage); empty / null removes it.
    public string? CoverImageUrl { get; set; }
    // The name shown for the template on the home page; empty = the invitation's own title.
    public string? TemplateName { get; set; }
}

public class PrivateTemplateSettingsDto
{
    public bool PublicEnabled { get; set; }
}

public class PrivateTemplateStartResponse
{
    public string Slug { get; set; } = string.Empty;
}

public class PrivateTemplatePreviewLinkDto
{
    public string Url { get; set; } = string.Empty;
}

public class PrivateTemplateFieldCatalogDto
{
    public string Path { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Group { get; set; } = string.Empty;
    public string GroupLabel { get; set; } = string.Empty;
}

public class PrivateTemplateRequestCreate
{
    public string Slug { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public class PrivateTemplateRequestStatusUpdate
{
    public string Status { get; set; } = string.Empty;
}

public class PrivateTemplateRequestDto
{
    public Guid Id { get; set; }
    public string InviteSlug { get; set; } = string.Empty;
    public string InviteTitle { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
    public string? OwnerEmail { get; set; }
    public string? OwnerName { get; set; }
}
