using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Numinds.Api.Data;
using Numinds.Api.Models;
using Numinds.Api.Models.Entities;

namespace Numinds.Api.Services;

// What happens to a customer's copy of a customer template (see PrivateTemplatesController) when its order is confirmed:
// its link is made from the two names (ahmad-and-marah), its name becomes "دعوة زفاف أحمد و مرح" like the invitations an
// admin sells from the builder, and the link preview (title and picture) is filled in. Replies and greetings through the
// site are switched on when the copy is created (WithSiteRsvp), so the customer can change them while editing.
public static class PrivateCopyActivator
{
    // The copy starts with replies through the site and the greetings on; the customer may switch either off.
    public static string WithSiteRsvp(string configJson)
    {
        try
        {
            if (JsonNode.Parse(configJson) is not JsonObject root) return configJson;
            if (root["rsvp"] is not JsonObject rsvp)
            {
                rsvp = new JsonObject();
                root["rsvp"] = rsvp;
            }
            rsvp["mode"] = "site";
            rsvp["showWishes"] = true;
            return root.ToJsonString(Relaxed);
        }
        catch (System.Text.Json.JsonException)
        {
            return configJson;
        }
    }

    // Same as PrivateTemplatesController.Save: Arabic text stays readable in the stored JSON (and url guards that look
    // for a file's address inside ConfigJson keep matching).
    private static readonly System.Text.Json.JsonSerializerOptions Relaxed = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    // "دعوة زفاف أحمد و مرح": the name of the invitation in the owner's list, or null while the names are empty.
    public static string? TitleFor(JsonNode? root)
    {
        var name1 = FirstNonEmpty(root, "hero.name1", "royal.right.name");
        var name2 = FirstNonEmpty(root, "hero.name2", "royal.left.name");
        var names = name1.Length > 0 && name2.Length > 0 ? $"{name1} و{name2}" : name1 + name2;
        if (names.Length == 0) return null;
        var occasion = Clean(PrivateTemplateCatalog.Read(root, "hero.occasion"));
        if (occasion.StartsWith("حفل ", StringComparison.Ordinal)) occasion = occasion[4..].Trim();
        if (occasion.Length == 0 || occasion.Length > 24) occasion = "زفاف";
        var title = $"دعوة {occasion} {names}";
        return title.Length > 200 ? title[..200] : title;
    }

    // Called when the copy turns paid for the first time. Does not save; the caller saves.
    public static async Task ActivateAsync(NumindsDbContext db, PrivateInvite copy, CancellationToken ct)
    {
        JsonObject? root;
        try { root = JsonNode.Parse(copy.ConfigJson) as JsonObject; }
        catch (System.Text.Json.JsonException) { return; }
        if (root is null) return;

        var name1 = FirstNonEmpty(root, "hero.name1", "royal.right.name");
        var name2 = FirstNonEmpty(root, "hero.name2", "royal.left.name");

        // name of the invitation in the customer's list, and the link preview title
        var title = TitleFor(root);
        if (title is not null)
        {
            copy.Title = title;
            if (root["meta"] is not JsonObject meta)
            {
                meta = new JsonObject();
                root["meta"] = meta;
            }
            if (string.IsNullOrWhiteSpace(meta["title"]?.ToString())) meta["title"] = title;
        }
        if (string.IsNullOrWhiteSpace(root["ogImage"]?.ToString()) && !string.IsNullOrWhiteSpace(copy.SourceTemplateSlug))
        {
            var cover = await db.PrivateInvites.AsNoTracking()
                .Where(i => i.Slug == copy.SourceTemplateSlug && i.IsCustomerTemplate)
                .Select(i => i.TemplateCoverUrl)
                .FirstOrDefaultAsync(ct);
            if (!string.IsNullOrWhiteSpace(cover)) root["ogImage"] = cover;
        }
        copy.ConfigJson = root.ToJsonString(Relaxed);

        // the link: only while it is still the random one made at the start; never changed afterwards
        if (copy.Slug.StartsWith("c-", StringComparison.Ordinal))
        {
            var baseSlug = SlugFromNames(name1, name2);
            if (baseSlug.Length >= 2)
            {
                var candidate = baseSlug is "media" or "mine" ? baseSlug + "-1" : baseSlug;
                for (var n = 2; await db.PrivateInvites.AnyAsync(i => i.Slug == candidate && i.Id != copy.Id, ct); n++)
                {
                    var suffix = $"-{n}";
                    candidate = (baseSlug.Length + suffix.Length > 40 ? baseSlug[..(40 - suffix.Length)].TrimEnd('-') : baseSlug) + suffix;
                }
                // requests the customer already sent about this copy follow its new link
                var oldSlug = copy.Slug;
                var requests = await db.PrivateTemplateRequests.Where(r => r.InviteSlug == oldSlug).ToListAsync(ct);
                foreach (var r in requests) r.InviteSlug = candidate;
                copy.Slug = candidate;
            }
        }
        copy.UpdatedAt = DateTime.UtcNow;
    }

    private static string FirstNonEmpty(JsonNode? root, params string[] paths)
    {
        foreach (var p in paths)
        {
            var v = Clean(PrivateTemplateCatalog.Read(root, p));
            if (v.Length > 0) return v;
        }
        return string.Empty;
    }

    private static string Clean(string? s) => (s ?? string.Empty).Trim();

    // "أحمد" + "مرح" -> "ahmad-and-marah"; Latin names are kept. Result matches ^[a-z0-9][a-z0-9-]{1,39}$ or is empty.
    public static string SlugFromNames(string name1, string name2)
    {
        var a = Latin(name1);
        var b = Latin(name2);
        var slug = a.Length > 0 && b.Length > 0 ? $"{a}-and-{b}" : a + b;
        if (slug.Length > 40) slug = slug[..40].Trim('-');
        return slug;
    }

    // first name only, as a lowercase Latin word
    private static string Latin(string name)
    {
        var first = name.Split([' ', '\t', '-', '،', ','], StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? string.Empty;
        var sb = new StringBuilder();
        if (first.Any(c => c is >= '\u0600' and <= '\u06FF'))
        {
            var word = StripMarks(first);
            if (KnownNorm.TryGetValue(word, out var known)) return known;
            sb.Append(Transliterate(word));
        }
        else
        {
            foreach (var c in first.ToLowerInvariant()) if (c is (>= 'a' and <= 'z') or (>= '0' and <= '9')) sb.Append(c);
        }
        return sb.ToString();
    }

    private static string StripMarks(string s)
    {
        var sb = new StringBuilder();
        foreach (var c in s)
        {
            if (c is >= '\u064B' and <= '\u065F' or '\u0640' or '\u0670') continue; // diacritics, tatweel
            sb.Append(c switch { 'أ' or 'إ' or 'آ' or 'ٱ' => 'ا', 'ى' => 'ي', 'ؤ' => 'و', 'ئ' => 'ي', _ => c });
        }
        return sb.ToString();
    }

    private static readonly Dictionary<char, string> Letters = new()
    {
        ['ا'] = "a", ['ب'] = "b", ['ت'] = "t", ['ث'] = "th", ['ج'] = "j", ['ح'] = "h", ['خ'] = "kh", ['د'] = "d", ['ذ'] = "dh",
        ['ر'] = "r", ['ز'] = "z", ['س'] = "s", ['ش'] = "sh", ['ص'] = "s", ['ض'] = "d", ['ط'] = "t", ['ظ'] = "z", ['ع'] = "a",
        ['غ'] = "gh", ['ف'] = "f", ['ق'] = "q", ['ك'] = "k", ['ل'] = "l", ['م'] = "m", ['ن'] = "n", ['ه'] = "h", ['ة'] = "a",
        ['و'] = "w", ['ي'] = "y", ['ء'] = "",
    };

    // Letters only (Arabic names are written without short vowels): an "a" goes between two consonants, which gives
    // "مرح" -> "marah". Common names are listed below so they read right ("أحمد" -> "ahmad").
    private static string Transliterate(string word)
    {
        var sb = new StringBuilder();
        string? prev = null;
        foreach (var c in word)
        {
            if (!Letters.TryGetValue(c, out var l) || l.Length == 0) continue;
            var vowel = l is "a" or "w" or "y";
            if (prev is not null && !vowel && prev is not ("a" or "w" or "y")) sb.Append('a');
            sb.Append(l);
            prev = l;
        }
        return sb.ToString();
    }

    private static readonly Dictionary<string, string> Known = new()
    {
        ["احمد"] = "ahmad", ["محمد"] = "mohammad", ["محمود"] = "mahmoud", ["مصطفى"] = "mustafa", ["مصطفي"] = "mustafa", ["علي"] = "ali",
        ["عمر"] = "omar", ["يوسف"] = "yousef", ["ابراهيم"] = "ibrahim", ["اسماعيل"] = "ismail", ["خالد"] = "khaled", ["سعيد"] = "saeed",
        ["سامي"] = "sami", ["سامر"] = "samer", ["ساره"] = "sara", ["سارة"] = "sara", ["مرح"] = "marah", ["مريم"] = "maryam",
        ["فاطمه"] = "fatima", ["فاطمة"] = "fatima", ["عائشه"] = "aisha", ["عائشة"] = "aisha", ["عايشه"] = "aisha", ["خديجه"] = "khadija",
        ["خديجة"] = "khadija", ["ليلى"] = "layla", ["ليلي"] = "layla", ["لينا"] = "lina", ["لانا"] = "lana", ["رنا"] = "rana",
        ["رنيم"] = "raneem", ["هدى"] = "huda", ["هدي"] = "huda", ["نور"] = "noor", ["نوره"] = "noura", ["نورة"] = "noura", ["دانه"] = "dana",
        ["دانة"] = "dana", ["دانا"] = "dana", ["ريم"] = "reem", ["ريما"] = "reema", ["رزان"] = "razan", ["اسراء"] = "israa", ["اسماء"] = "asmaa",
        ["الاء"] = "alaa", ["علاء"] = "alaa", ["اية"] = "aya", ["آية"] = "aya", ["ايه"] = "aya", ["امل"] = "amal", ["امنه"] = "amna",
        ["آمنة"] = "amna", ["هبه"] = "hiba", ["هبة"] = "hiba", ["ملك"] = "malak", ["جنى"] = "jana", ["جنا"] = "jana", ["جود"] = "joud",
        ["سلمى"] = "salma", ["سلما"] = "salma", ["شهد"] = "shahd", ["تسنيم"] = "tasneem", ["يارا"] = "yara", ["دعاء"] = "duaa",
        ["حنان"] = "hanan", ["رهف"] = "rahaf", ["رغد"] = "raghad", ["غاده"] = "ghada", ["غادة"] = "ghada", ["عبدالله"] = "abdullah",
        ["عبدالرحمن"] = "abdulrahman", ["عبد"] = "abd", ["حسن"] = "hassan", ["حسين"] = "hussein", ["حمزه"] = "hamza", ["حمزة"] = "hamza",
        ["طارق"] = "tareq", ["زياد"] = "ziad", ["بلال"] = "bilal", ["ايمن"] = "ayman", ["انس"] = "anas", ["انور"] = "anwar",
        ["باسل"] = "basel", ["باسم"] = "basem", ["ماهر"] = "maher", ["ماجد"] = "majed", ["ناصر"] = "nasser", ["نادر"] = "nader",
        ["هاني"] = "hani", ["وليد"] = "waleed", ["وسام"] = "wisam", ["ياسر"] = "yasser", ["ياسين"] = "yassin", ["كريم"] = "karim",
        ["رامي"] = "rami", ["رائد"] = "raed", ["عادل"] = "adel", ["عماد"] = "imad", ["فادي"] = "fadi", ["فراس"] = "firas", ["قصي"] = "qusai",
        ["مالك"] = "malek", ["معاذ"] = "muath", ["منير"] = "munir", ["مهند"] = "muhannad", ["نبيل"] = "nabil", ["هيثم"] = "haitham",
        ["يزن"] = "yazan", ["اسامه"] = "osama", ["اسامة"] = "osama", ["صالح"] = "saleh", ["صلاح"] = "salah", ["سليمان"] = "sulaiman",
        ["عثمان"] = "othman", ["عبير"] = "abeer", ["سمر"] = "samar", ["سميره"] = "samira", ["سميرة"] = "samira", ["رولا"] = "rola",
        ["ديما"] = "dima", ["لمى"] = "lama", ["لما"] = "lama", ["منى"] = "mona", ["منال"] = "manal", ["ميس"] = "mays", ["ميار"] = "mayar",
        ["بشرى"] = "bushra", ["بسمه"] = "basma", ["بسمة"] = "basma", ["جميله"] = "jamila", ["جميلة"] = "jamila", ["زينب"] = "zainab",
        ["رقيه"] = "ruqaya", ["رقية"] = "ruqaya", ["ريان"] = "rayan", ["شيماء"] = "shaimaa", ["صفاء"] = "safaa", ["عبير"] = "abeer",
    };

    // the list above written the way StripMarks writes a name, so "أحمد" and "احمد" both find their entry
    private static readonly Dictionary<string, string> KnownNorm = BuildKnown();

    private static Dictionary<string, string> BuildKnown()
    {
        var d = new Dictionary<string, string>();
        foreach (var kv in Known) d[StripMarks(kv.Key)] = kv.Value;
        return d;
    }
}
