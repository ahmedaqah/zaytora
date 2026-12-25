using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Numinds.Api.Models;

namespace Numinds.Api.Services;

// Turns the configuration of a real customer's invitation into the neutral sample shown in the catalog: the same design
// and texts, but the names, families, place, date, phone numbers and the customer's own pictures replaced by the same
// invented values in every template. Only the copy handed to it changes; the real invitation is never touched.
public static class PrivateTemplateSanitizer
{
    public const string Name1 = "أحمد";
    public const string Name2 = "مرح";

    private static readonly JsonSerializerOptions Relaxed = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static readonly string[] Weekdays = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    private static readonly string[] HijriMonths =
        ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];

    // Words that are titles or fillers, not names: never treated as a leak on their own.
    private static readonly HashSet<string> Titles = ["السيد", "السيدة", "الحاج", "الحاجة", "الدكتور", "الأستاذ", "المهندس", "الشيخ", "عائلة", "آل", "أبو", "أم", "بن", "بنت", "ابن", "نجله", "ابنته", "كريمته"];

    // path -> the sample value. A path is replaced only when the invitation really has a value there.
    private static List<(string Path, string Sample)> Samples()
    {
        // a date half a year ahead, so the countdown of a sample always has time left
        var d = DateTime.UtcNow.Date.AddMonths(6);
        var hijri = new UmAlQuraCalendar();
        var dateText = $"{d.Day} · {d.Month} · {d.Year}";
        var hijriText = $"{hijri.GetDayOfMonth(d)} {HijriMonths[hijri.GetMonth(d) - 1]} {hijri.GetYear(d)} هـ";
        var weekday = Weekdays[(int)d.DayOfWeek];
        return
        [
            ("hero.name1", Name1), ("hero.name2", Name2),
            ("hero.eyebrow", "AHMAD & MARAH"), ("closing.latin", "Ahmad & Marah"),
            ("hero.witnesses.name1", "خالد"), ("hero.witnesses.name2", "لينا"),
            ("hero.dateText", dateText),
            ("ivory.weekday", weekday), ("royal.day", weekday), ("ivory.hijri", hijriText),
            ("royal.right.name", Name1), ("royal.left.name", Name2),
            ("royal.right.father", "السيد محمد أحمد"), ("royal.left.father", "السيد خالد سعيد"),
            ("royal.right.extra", "عائلة المثال"), ("royal.left.extra", "عائلة المثال"),
            ("event.start", $"{d:yyyy-MM-dd}T19:00"), ("event.end", $"{d:yyyy-MM-dd}T23:00"),
            ("location.venue", "قاعة الأفراح"), ("location.venueEn", ""), ("location.address", "المدينة، الشارع الرئيسي"),
            ("location.mapUrl", "https://maps.google.com"),
            ("closing.card.name1", Name1), ("closing.card.name2", Name2), ("closing.card.date", dateText), ("closing.card.letter", "أ"),
            ("closing.sign", "عائلة المثال"),
            ("rsvp.whatsapp", "+970590000000"), ("rsvp.whatsapp2", ""),
            ("royal.deco.mono.letter", "أ"),
            ("meta.title", "دعوة زفاف أحمد و مرح"), ("meta.description", ""),
            // the customer's own pictures
            ("ogImage", ""), ("closing.card.img", ""), ("royal.deco.mono.src", ""), ("bookReserve.img", ""),
        ];
    }

    private static readonly string[] NameFields =
        ["hero.name1", "hero.name2", "hero.witnesses.name1", "hero.witnesses.name2", "royal.right.name", "royal.left.name", "royal.right.father", "royal.left.father", "closing.card.name1", "closing.card.name2"];

    public static string Sanitize(string configJson)
    {
        if (JsonNode.Parse(configJson) is not JsonObject root) return configJson;
        var samples = Samples();

        // 1. what the real invitation says (read before anything is changed)
        var leaks = new List<(string Original, string Sample)>();
        foreach (var (path, sample) in samples)
        {
            var current = PrivateTemplateCatalog.Read(root, path)?.Trim();
            if (string.IsNullOrEmpty(current)) continue;
            if (current.Length >= 3 && path is not ("event.start" or "event.end" or "royal.deco.mono.letter" or "closing.card.letter" or "meta.title"))
            {
                leaks.Add((current, sample));
            }
        }
        // every single word of a name (not a title) is a leak on its own: "محمد" in the introduction too
        foreach (var path in NameFields)
        {
            var current = PrivateTemplateCatalog.Read(root, path);
            if (string.IsNullOrWhiteSpace(current)) continue;
            foreach (var word in current.Split([' ', '\n', '\r', '\t', '،', ',', '-'], StringSplitOptions.RemoveEmptyEntries))
            {
                if (word.Length >= 3 && !Titles.Contains(word)) leaks.Add((word, path.Contains("2") || path.Contains("left") ? Name2 : Name1));
            }
        }

        // 2. the texts: replace the originals anywhere they appear (whole words, with an attached one-letter prefix)
        var json = root.ToJsonString(Relaxed);
        foreach (var (original, sample) in leaks.DistinctBy(l => l.Original).OrderByDescending(l => l.Original.Length))
        {
            var needle = JsonEncodedText.Encode(original, JavaScriptEncoder.UnsafeRelaxedJsonEscaping).ToString();
            var replacement = JsonEncodedText.Encode(sample, JavaScriptEncoder.UnsafeRelaxedJsonEscaping).ToString();
            json = Regex.Replace(
                json,
                $@"(?<![\p{{L}}\p{{M}}\p{{N}}])([وفبلك]?){Regex.Escape(needle)}(?![\p{{L}}\p{{M}}\p{{N}}])",
                m => m.Groups[1].Value + replacement);
        }

        // 3. the fields themselves get their sample (after step 2, so a sample is never rewritten by it)
        if (JsonNode.Parse(json) is not JsonObject clean) return json;
        foreach (var (path, sample) in samples)
        {
            if (!string.IsNullOrWhiteSpace(PrivateTemplateCatalog.Read(clean, path))) PrivateTemplateCatalog.Write(clean, path, sample);
        }
        return clean.ToJsonString(Relaxed);
    }
}
