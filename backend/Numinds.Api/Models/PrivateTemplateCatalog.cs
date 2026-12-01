using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Numinds.Api.Models;

// One config path a customer may be allowed to change in their copy of a private-invitation template.
public sealed record PrivateTemplateField(string Path, string Label, string Type);

// The only config paths customers can ever edit. A template stores a subset of these (EditableFieldsJson); the
// server rejects any other path, so a customer can never reach the design, fonts, colours, media or layout.
public static partial class PrivateTemplateCatalog
{
    public static readonly IReadOnlyList<PrivateTemplateField> Fields =
    [
        new("hero.occasion", "المناسبة (مثل: حفل زفاف)", "text"),
        new("hero.name1", "الاسم الأول", "text"),
        new("hero.name2", "الاسم الثاني", "text"),
        new("hero.intro", "نص الدعوة", "textarea"),
        new("hero.quote", "العبارة الافتتاحية", "textarea"),
        new("hero.dateText", "نص التاريخ الظاهر", "text"),
        new("event.start", "موعد بداية الحفل", "datetime"),
        new("event.end", "موعد نهاية الحفل", "datetime"),
        new("location.venue", "اسم القاعة / المكان", "text"),
        new("location.address", "العنوان", "text"),
        new("location.mapUrl", "رابط الخريطة", "url"),
        new("closing.text", "عبارة الختام", "text"),
        new("closing.sign", "التوقيع", "text"),
        new("rsvp.whatsapp", "رقم واتساب لتأكيد الحضور", "phone"),
        new("rsvp.whatsapp2", "رقم واتساب ثانٍ (اختياري)", "phone"),
        new("ogImage", "صورة معاينة الرابط (واتساب)", "image"),
        new("media.music", "الموسيقى", "audio"),
    ];

    private static readonly Dictionary<string, PrivateTemplateField> ByPath = Fields.ToDictionary(f => f.Path);

    public static PrivateTemplateField? Find(string path) => ByPath.GetValueOrDefault(path);

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")]
    private static partial Regex DateTimePattern();

    [GeneratedRegex(@"^[0-9+ ]{5,20}$")]
    private static partial Regex PhonePattern();

    private static readonly string[] ImageExtensions = [".png", ".jpg", ".jpeg", ".webp"];
    private static readonly string[] AudioExtensions = [".mp3", ".m4a", ".aac"];

    private static bool HasExtension(string url, string[] extensions)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return false;
        return extensions.Any(e => uri.AbsolutePath.EndsWith(e, StringComparison.OrdinalIgnoreCase));
    }

    // Returns an error message, or null when the value is acceptable for the field. Empty clears the field.
    public static string? Validate(PrivateTemplateField field, string value)
    {
        if (value.Length == 0) return null;
        switch (field.Type)
        {
            case "text":
                return value.Length <= 200 ? null : "Too long.";
            case "textarea":
                return value.Length <= 1000 ? null : "Too long.";
            case "datetime":
                return DateTimePattern().IsMatch(value) ? null : "Invalid date.";
            case "phone":
                return PhonePattern().IsMatch(value) ? null : "Invalid phone number.";
            case "url":
                return value.Length <= 500 && value.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ? null : "Link must start with https://";
            case "image":
            case "audio":
                // Only files uploaded through the customer upload endpoint (our own storage folder), of the right
                // kind. The controller additionally checks that the host is our own storage.
                return value.Length <= 500
                    && value.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                    && value.Contains("/private-invites/", StringComparison.Ordinal)
                    && HasExtension(value, field.Type == "image" ? ImageExtensions : AudioExtensions)
                    ? null : "Upload the file first.";
            default:
                return "Unsupported field.";
        }
    }

    public static string? Read(JsonNode? root, string path)
    {
        var node = root;
        foreach (var key in path.Split('.'))
        {
            if (node is not JsonObject obj || !obj.TryGetPropertyValue(key, out node)) return null;
        }
        return node is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
    }

    public static void Write(JsonObject root, string path, string value)
    {
        var keys = path.Split('.');
        var cur = root;
        for (var i = 0; i < keys.Length - 1; i++)
        {
            if (cur[keys[i]] is not JsonObject next)
            {
                next = new JsonObject();
                cur[keys[i]] = next;
            }
            cur = next;
        }
        cur[keys[^1]] = value;
    }
}
