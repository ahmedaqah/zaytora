using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Numinds.Api.Models;

// How an invitation is drawn: its look (layout.mode: classic, ivory, royal, swans) and whether its closing card is on
// (closing.card.enabled), which decides what the closing section shows in the royal and swans looks.
public sealed record PrivateTemplateLook(string Mode, bool CardEnabled, bool WitnessesOn = false);

// One config path a customer may be allowed to change in their copy of a private-invitation template.
// Group is a heading key for the form; Modes lists the looks that actually draw this field, "all", or one of two
// special rules for the closing section. A field a look does not draw is never offered for it: the looks read their
// text from different places (e.g. royal/swans show royal.invite and the two family columns, not hero.intro / hero.quote).
//   closingText: the closing sentence and signature: classic and ivory, and royal only while its closing card is off
//                (swans always draws the card instead).
//   closingCard: the closing card's names and date: royal and swans while the closing card is on.
public sealed record PrivateTemplateField(string Path, string Label, string Type, string Group, string Modes)
{
    public bool AppliesTo(PrivateTemplateLook look) => Modes switch
    {
        "all" => true,
        "closingText" => look.Mode is "classic" or "ivory" || (look.Mode == "royal" && !look.CardEnabled),
        "witnesses" => look.WitnessesOn,
        "closingCard" => look.Mode is "royal" or "swans" && look.CardEnabled,
        _ => Modes.Split(',').Contains(look.Mode),
    };
}

// The only config paths customers can ever edit. A template stores a subset of these (EditableFieldsJson); the
// server rejects any other path, so a customer can never reach the design, fonts, colours, media or layout.
public static partial class PrivateTemplateCatalog
{
    public const string DefaultMode = "classic";
    private static readonly string[] KnownModes = ["classic", "ivory", "royal", "swans"];

    public static readonly IReadOnlyDictionary<string, string> GroupLabels = new Dictionary<string, string>
    {
        ["main"] = "النصوص الرئيسية",
        ["family"] = "العائلتان",
        ["date"] = "الموعد والمكان",
        ["closing"] = "الختام والتواصل",
        ["media"] = "الصورة والموسيقى",
        ["sections"] = "إظهار الأقسام وإخفاؤها",
        ["fonts"] = "الخطوط",
        ["colors"] = "الألوان",
    };

    // The built-in fonts a customer may pick besides the template author's own uploads (royal.customFonts).
    public static readonly IReadOnlyList<(string Value, string Label)> BuiltInFonts =
    [
        ("katibeh", "كتيبة"), ("aref", "عارف رقعة"), ("amiri", "أميري"), ("lateef", "لطيف"), ("scheherazade", "شهرزاد"),
        ("mirza", "ميرزا"), ("reem", "ريم كوفي"), ("cinzel", "Cinzel"),
    ];

    public static readonly IReadOnlyList<PrivateTemplateField> Fields =
    [
        // main — what each look draws in its opening
        new("hero.bismillah", "البسملة", "text", "main", "classic,ivory"),
        new("hero.eyebrow", "السطر اللاتيني أعلى الأسماء", "text", "main", "classic"),
        new("hero.name1", "الاسم الأول", "text", "main", "classic,ivory"),
        new("hero.name2", "الاسم الثاني", "text", "main", "classic,ivory"),
        // shown only when the template's author switched "الأشابين" on in the builder
        new("hero.witnesses.title", "عنوان الأشابين", "text", "main", "witnesses"),
        new("hero.witnesses.name1", "اسم أشبين العريس", "text", "main", "witnesses"),
        new("hero.witnesses.name2", "اسم أشبينة العروس", "text", "main", "witnesses"),
        new("hero.occasion", "المناسبة (مثل: حفل زفاف)", "text", "main", "classic,ivory"),
        new("hero.dateText", "نص التاريخ الظاهر", "text", "main", "all"),
        new("hero.quote", "العبارة الرئيسية", "textarea", "main", "classic"),
        new("hero.verse", "الآية / المصدر تحت العبارة", "text", "main", "classic"),
        new("hero.intro", "نص الدعوة", "textarea", "main", "classic,ivory"),
        new("royal.bismillah", "البسملة", "text", "main", "royal,swans"),
        new("royal.invite", "جملة الدعوة", "textarea", "main", "royal,swans"),
        new("royal.middle", "النص الأوسط بين العائلتين", "textarea", "main", "royal,swans"),
        new("ivory.dateLead", "عبارة قبل التاريخ (مثل: وذلك بمشيئة الله)", "text", "main", "ivory"),
        new("ivory.weekday", "اليوم", "text", "main", "ivory"),
        new("ivory.hijri", "التاريخ الهجري", "text", "main", "ivory"),
        new("ivory.detailsTitle", "عنوان قسم التفاصيل", "text", "date", "ivory"),
        new("ivory.detailsSub", "العبارة تحت العنوان", "text", "date", "ivory"),
        // family columns (royal / swans)
        new("royal.right.title", "العمود الأيمن: اللقب", "text", "family", "royal,swans"),
        new("royal.right.father", "العمود الأيمن: اسم الأب", "textarea", "family", "royal,swans"),
        new("royal.right.rel", "العمود الأيمن: الصلة (مثل: نجله)", "text", "family", "royal,swans"),
        new("royal.right.name", "العمود الأيمن: الاسم", "text", "family", "royal,swans"),
        new("royal.right.extra", "العمود الأيمن: سطر إضافي", "textarea", "family", "royal,swans"),
        new("royal.left.title", "العمود الأيسر: اللقب", "text", "family", "royal,swans"),
        new("royal.left.father", "العمود الأيسر: اسم الأب", "textarea", "family", "royal,swans"),
        new("royal.left.rel", "العمود الأيسر: الصلة (مثل: ابنته)", "text", "family", "royal,swans"),
        new("royal.left.name", "العمود الأيسر: الاسم", "text", "family", "royal,swans"),
        new("royal.left.extra", "العمود الأيسر: سطر إضافي", "textarea", "family", "royal,swans"),
        // date and place — every look
        new("event.start", "موعد بداية الحفل", "datetime", "date", "all"),
        new("event.end", "موعد نهاية الحفل", "datetime", "date", "all"),
        new("location.venue", "اسم القاعة / المكان", "text", "date", "all"),
        new("location.address", "العنوان", "text", "date", "all"),
        new("location.mapUrl", "رابط الخريطة", "url", "date", "all"),
        new("ivory.venueLabel", "عنوان قسم المكان", "text", "date", "ivory"),
        // closing and contact — every look
        new("closing.text", "عبارة الختام", "text", "closing", "closingText"),
        new("closing.sign", "التوقيع", "text", "closing", "closingText"),
        new("closing.card.name1", "بطاقة الختام: الاسم الأول", "text", "closing", "closingCard"),
        new("closing.card.name2", "بطاقة الختام: الاسم الثاني", "text", "closing", "closingCard"),
        new("closing.card.date", "بطاقة الختام: التاريخ", "text", "closing", "closingCard"),
        new("rsvp.whatsapp", "رقم واتساب لتأكيد الحضور", "phone", "closing", "all"),
        new("rsvp.whatsapp2", "رقم واتساب ثانٍ (اختياري)", "phone", "closing", "all"),
        // media — every look
        new("ogImage", "صورة معاينة الرابط (واتساب)", "image", "media", "all"),
        new("closing.card.img", "الصورة في بطاقة الختام", "image", "media", "closingCard"),
        new("media.music", "الموسيقى", "audio", "media", "all"),

        // sections: switches the customer may flip (a template lists only the ones it allows)
        new("hero.witnesses.enabled", "الأشابين", "toggle", "sections", "all"),
        new("countdown.enabled", "العدّاد التنازلي", "toggle", "sections", "all"),
        new("schedule.enabled", "برنامج الحفل", "toggle", "sections", "all"),
        new("location.enabled", "الموقع", "toggle", "sections", "all"),
        new("notes.enabled", "التعليمات الخاصة", "toggle", "sections", "all"),
        new("rsvp.enabled", "تأكيد الحضور", "toggle", "sections", "all"),

        // fonts and colours: only the looks that keep them per text (royal, swans and ivory)
        new("royal.fonts.bismillah", "خط البسملة", "font", "fonts", "royal,swans,ivory"),
        new("royal.fonts.invite", "خط نص الدعوة", "font", "fonts", "royal,swans,ivory"),
        new("royal.fonts.middle", "خط الجملة الوسطى", "font", "fonts", "royal,swans,ivory"),
        new("royal.fonts.titles", "خط الألقاب", "font", "fonts", "royal,swans,ivory"),
        new("royal.fonts.father", "خط اسم الأب والصلة", "font", "fonts", "royal,swans"),
        new("royal.fonts.names", "خط أسماء العروسين", "font", "fonts", "royal,swans,ivory"),
        new("royal.fonts.witTitle", "خط عنوان الأشابين", "font", "fonts", "royal,swans"),
        new("royal.fonts.witNames", "خط أسماء الأشابين", "font", "fonts", "royal,swans"),
        new("royal.colors.text", "لون النصوص", "color", "colors", "royal,swans,ivory"),
        new("royal.colors.names", "لون أسماء العروسين", "color", "colors", "royal,swans,ivory"),
        new("royal.colors.witTitle", "لون عنوان الأشابين", "color", "colors", "royal,swans"),
        new("royal.colors.witNames", "لون أسماء الأشابين", "color", "colors", "royal,swans"),
    ];

    // The look of an invitation, defaulting to classic like the renderer does.
    public static PrivateTemplateLook LookOf(string configJson)
    {
        try
        {
            var root = JsonNode.Parse(configJson);
            var mode = Read(root, "layout.mode");
            var cardOn = root?["closing"]?["card"]?["enabled"]?.GetValue<bool>() ?? false;
            var witnessesOn = root?["hero"]?["witnesses"]?["enabled"]?.GetValue<bool>() ?? false;
            return new PrivateTemplateLook(mode is not null && KnownModes.Contains(mode) ? mode : DefaultMode, cardOn, witnessesOn);
        }
        catch (Exception e) when (e is System.Text.Json.JsonException or InvalidOperationException or FormatException)
        {
            return new PrivateTemplateLook(DefaultMode, false);
        }
    }

    public static IEnumerable<PrivateTemplateField> FieldsFor(PrivateTemplateLook look) => Fields.Where(f => f.AppliesTo(look));

    private static readonly Dictionary<string, PrivateTemplateField> ByPath = Fields.ToDictionary(f => f.Path);

    public static PrivateTemplateField? Find(string path) => ByPath.GetValueOrDefault(path);

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")]
    private static partial Regex DateTimePattern();

    [GeneratedRegex(@"^(katibeh|aref|amiri|lateef|scheherazade|mirza|reem|cinzel|cf:[\w-]{1,40})$")]
    private static partial Regex FontPattern();

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex ColorPattern();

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
            case "toggle":
                return value is "true" or "false" ? null : "Invalid value.";
            case "font":
                return FontPattern().IsMatch(value) ? null : "Invalid font.";
            case "color":
                return ColorPattern().IsMatch(value) ? null : "Invalid colour.";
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
        if (node is JsonValue v && v.TryGetValue<bool>(out var b)) return b ? "true" : "false";
        return node is JsonValue v2 && v2.TryGetValue<string>(out var s) ? s : null;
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
        if (Find(path)?.Type == "toggle")
        {
            if (value.Length > 0) cur[keys[^1]] = value == "true"; // an empty value leaves the switch as the template has it
            return;
        }
        cur[keys[^1]] = value;
        // a customer-supplied song must play even if the template ships with music switched off
        if (path == "media.music" && !string.IsNullOrWhiteSpace(value)) cur["musicEnabled"] = true;
    }
}
