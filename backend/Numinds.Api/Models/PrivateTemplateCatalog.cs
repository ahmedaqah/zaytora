using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Numinds.Api.Models;

// How an invitation is drawn: its look (layout.mode: classic, ivory, royal, swans) and whether its closing card is on
// (closing.card.enabled), which decides what the closing section shows in the royal and swans looks.
public sealed record PrivateTemplateLook(string Mode, bool CardEnabled, bool WitnessesOn = false, bool DecoOn = false);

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
        "deco" => look.DecoOn && look.Mode is "royal" or "swans",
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
        ["labels"] = "عناوين الأقسام والأزرار",
        ["lists"] = "برنامج الحفل والتعليمات",
        ["styles"] = "نمط النص",
        ["deco"] = "زخرفة رأس الصفحة",
        ["music"] = "الموسيقى",
        ["rsvp"] = "الردود والتهاني",
        ["link"] = "الرابط ومعاينته",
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
        new("location.mapUrl", "رابط زر الخريطة", "url", "labels", "all"),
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
        new("ogImage", "صورة معاينة الرابط (واتساب)", "image", "link", "all"),
        new("closing.card.img", "الصورة في بطاقة الختام", "image", "media", "closingCard"),
        new("media.music", "الموسيقى", "audio", "music", "all"),
        new("media.musicEnabled", "تشغيل الموسيقى", "toggle", "music", "all"),
        // replies: "on the site" (answers reach the customer's dashboard) or WhatsApp; wishes = greetings at the end of the page
        new("rsvp.siteMode", "استقبال الردود عبر الموقع (بدل واتساب)", "toggle", "rsvp", "all"),
        new("rsvp.showWishes", "عرض التهاني والتبريكات في آخر الدعوة", "toggle", "rsvp", "all"),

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

        // Always open to customers (see AlwaysOpenGroups): section titles, button words, the programme and the notes.
        new("countdown.title", "عنوان العدّاد التنازلي", "text", "labels", "all"),
        new("schedule.title", "عنوان برنامج الحفل", "text", "labels", "all"),
        new("schedule.tip", "عبارة «اضغط على أي فقرة»", "text", "labels", "all"),
        new("location.title", "عنوان قسم الموقع", "text", "labels", "all"),
        new("location.mapLabel", "كلمة زر الخريطة", "text", "labels", "all"),
        new("notes.title", "عنوان التعليمات", "text", "labels", "all"),
        new("rsvp.title", "عنوان تأكيد الحضور", "text", "labels", "all"),
        new("rsvp.intro", "نص تحت عنوان تأكيد الحضور", "textarea", "labels", "all"),
        new("rsvp.button", "كلمة زر التأكيد", "text", "labels", "all"),
        new("rsvp.nameLabel", "عنوان خانة الاسم", "text", "labels", "all"),
        new("rsvp.attendLabel", "سؤال الحضور", "text", "labels", "all"),
        new("rsvp.yesLabel", "كلمة خيار الحضور", "text", "labels", "all"),
        new("rsvp.noLabel", "كلمة خيار الاعتذار", "text", "labels", "all"),
        new("rsvp.guestsLabel", "عنوان عدد الحضور", "text", "labels", "all"),
        new("rsvp.noteLabel", "عنوان خانة الكلمة", "text", "labels", "all"),
        new("ui.coverHint", "كلمة الغلاف (اضغط لفتح الدعوة)", "text", "labels", "all"),
        new("schedule.items", "فقرات برنامج الحفل", "schedule", "lists", "all"),
        new("notes.items", "التعليمات الخاصة", "notes", "lists", "all"),

        // the letter / picture drawn at the head of every section (only when the template switched section decoration on)
        new("royal.deco.mono.letter", "الحرف في رأس كل صفحة", "text", "deco", "deco"),
        new("royal.deco.mono.src", "صورة الحرف في رأس كل صفحة (صورة مفرغة PNG)", "image", "deco", "deco"),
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
            var decoOn = root?["royal"]?["deco"]?["enabled"]?.GetValue<bool>() ?? false;
            return new PrivateTemplateLook(mode is not null && KnownModes.Contains(mode) ? mode : DefaultMode, cardOn, witnessesOn, decoOn);
        }
        catch (Exception e) when (e is System.Text.Json.JsonException or InvalidOperationException or FormatException)
        {
            return new PrivateTemplateLook(DefaultMode, false);
        }
    }

    public static IEnumerable<PrivateTemplateField> FieldsFor(PrivateTemplateLook look) => Fields.Where(f => f.AppliesTo(look));

    private static readonly Dictionary<string, PrivateTemplateField> ByPath = Fields.ToDictionary(f => f.Path);

    public static PrivateTemplateField? Find(string path) => ByPath.GetValueOrDefault(path);

    // Groups every customer template opens without the admin ticking them one by one: the section switches, the words of
    // titles and buttons, and the programme / notes lists. (Texts, fonts and the rest still follow the template's own list.)
    public static readonly HashSet<string> AlwaysOpenGroups = ["sections", "labels", "lists", "deco", "music", "rsvp", "link"];

    [GeneratedRegex(@"^zs\.([A-Za-z0-9_]{1,60})\.(f|s|c)$")]
    private static partial Regex StylePathPattern();

    [GeneratedRegex(@"^(schedule|notes)_items_\d{1,2}_(time|title|detail|text)$")]
    private static partial Regex ListItemKeyPattern();

    private static bool IsStylable(PrivateTemplateField f) => f.Type is "text" or "textarea" or "url" or "phone" or "datetime";

    // Is this field open for the copy: listed by the template, or in an always-open group, and drawn by its look?
    public static bool IsOpen(PrivateTemplateField f, IReadOnlySet<string> editable, PrivateTemplateLook look) =>
        f.AppliesTo(look) && (AlwaysOpenGroups.Contains(f.Group) || editable.Contains(f.Path));

    // The field behind a path a customer may write, or null. Besides the catalog fields, every editable text has three
    // style values (zs.<path with _>.f font / .s size % / .c colour) that the page applies on top of the look.
    public static PrivateTemplateField? Resolve(string path, IReadOnlySet<string> editable, PrivateTemplateLook look)
    {
        var direct = Find(path);
        if (direct is not null) return IsOpen(direct, editable, look) ? direct : null;
        var m = StylePathPattern().Match(path);
        if (!m.Success) return null;
        var key = m.Groups[1].Value;
        bool baseOpen;
        if (ListItemKeyPattern().IsMatch(key))
        {
            var listPath = key.StartsWith("schedule", StringComparison.Ordinal) ? "schedule.items" : "notes.items";
            baseOpen = Find(listPath) is { } lf && IsOpen(lf, editable, look);
        }
        else
        {
            baseOpen = Fields.Any(f => IsStylable(f) && f.Path.Replace('.', '_') == key && IsOpen(f, editable, look));
        }
        if (!baseOpen) return null;
        return m.Groups[2].Value switch
        {
            "f" => new PrivateTemplateField(path, "نوع الخط", "font", "styles", "all"),
            "s" => new PrivateTemplateField(path, "حجم الخط", "size", "styles", "all"),
            _ => new PrivateTemplateField(path, "لون الخط", "color", "styles", "all"),
        };
    }

    // The style values of an open text field, listed so the studio can show and save them.
    public static IEnumerable<PrivateTemplateField> StyleFieldsOf(PrivateTemplateField f)
    {
        if (!IsStylable(f) || f.Type == "datetime") yield break;
        var key = "zs." + f.Path.Replace('.', '_');
        yield return new PrivateTemplateField(key + ".f", "نوع الخط", "font", "styles", "all");
        yield return new PrivateTemplateField(key + ".s", "حجم الخط", "size", "styles", "all");
        yield return new PrivateTemplateField(key + ".c", "لون الخط", "color", "styles", "all");
    }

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
            case "size":
                return int.TryParse(value, out var pct) && pct is >= 50 and <= 250 ? null : "Invalid size.";
            case "schedule":
            case "notes":
                return ValidateList(field.Type, value);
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

    // The programme and the notes travel as a JSON list: [{"time","title","detail"}] / [{"text"}].
    private static readonly string[] ScheduleKeys = ["time", "title", "detail"];
    private static readonly string[] NoteKeys = ["text"];
    private static readonly int[] ListLimits = [30, 120, 600];

    private static string? ValidateList(string type, string value)
    {
        if (value.Length > 12_000) return "Too long.";
        JsonNode? node;
        try { node = JsonNode.Parse(value); } catch (System.Text.Json.JsonException) { return "Invalid list."; }
        if (node is not JsonArray arr || arr.Count > 20) return "Invalid list.";
        var keys = type == "schedule" ? ScheduleKeys : NoteKeys;
        foreach (var item in arr)
        {
            if (item is not JsonObject o) return "Invalid list.";
            foreach (var (k, v) in o)
            {
                var idx = Array.IndexOf(keys, k);
                if (idx < 0) continue; // unknown keys are ignored when written
                if (v is not null && (v is not JsonValue jv || !jv.TryGetValue<string>(out var text) || text.Length > (type == "schedule" ? ListLimits[idx] : 600)))
                    return "Invalid list.";
            }
        }
        return null;
    }

    public static string? Read(JsonNode? root, string path)
    {
        // "rsvp.siteMode" is a switch over the stored rsvp.mode ("site" / "whatsapp")
        if (path == "rsvp.siteMode") return Read(root, "rsvp.mode") == "site" ? "true" : "false";
        var node = root;
        foreach (var key in path.Split('.'))
        {
            if (node is not JsonObject obj || !obj.TryGetPropertyValue(key, out node)) return null;
        }
        if (node is JsonArray list && (path == "schedule.items" || path == "notes.items"))
        {
            var keys = path == "schedule.items" ? ScheduleKeys : NoteKeys;
            var outArr = new JsonArray();
            foreach (var item in list)
            {
                var o = new JsonObject();
                foreach (var k in keys) o[k] = item?[k]?.ToString() ?? "";
                outArr.Add(o);
            }
            return outArr.ToJsonString(new System.Text.Json.JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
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
        var fieldType = Find(path)?.Type;
        if (fieldType is "schedule" or "notes")
        {
            if (value.Length == 0) return; // empty = leave the list as the template has it; "[]" clears it
            var listKeys = fieldType == "schedule" ? ScheduleKeys : NoteKeys;
            var existing = cur[keys[^1]] as JsonArray;
            var arr = new JsonArray();
            var src = (JsonNode.Parse(value) as JsonArray) ?? [];
            for (var i = 0; i < src.Count; i++)
            {
                // keep what the customer cannot touch (e.g. the rose marker, the icon) from the item at the same position
                var o = existing is not null && i < existing.Count && existing[i] is JsonObject old ? (JsonObject)old.DeepClone() : new JsonObject();
                foreach (var k in listKeys) o[k] = (src[i]?[k]?.ToString() ?? "").Trim();
                arr.Add(o);
            }
            cur[keys[^1]] = arr;
            return;
        }
        if (path == "rsvp.siteMode")
        {
            if (value.Length > 0) cur["mode"] = value == "true" ? "site" : "whatsapp";
            return;
        }
        if (path == "royal.deco.mono.src")
        {
            cur[keys[^1]] = value;
            cur["kind"] = value.Length > 0 ? "image" : "letter"; // the builder only draws the picture when kind is "image"
            return;
        }
        if (fieldType == "toggle")
        {
            if (value.Length > 0) cur[keys[^1]] = value == "true"; // an empty value leaves the switch as the template has it
            return;
        }
        cur[keys[^1]] = value;
        // a customer-supplied song must play even if the template ships with music switched off
        if (path == "media.music" && !string.IsNullOrWhiteSpace(value)) cur["musicEnabled"] = true;
    }
}
