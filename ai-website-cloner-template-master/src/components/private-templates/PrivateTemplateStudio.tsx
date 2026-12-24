"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, EyeIcon, LoaderIcon } from "@/components/icons";
import { PrivateTemplateCardView } from "@/components/private-templates/PrivateTemplateCardView";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/api/client";
import { listMyPrivateInvites, type OwnedPrivateInviteDto } from "@/lib/services/privateInvites.service";
import {
  createPrivatePreviewLink,
  createPrivateTemplateRequest,
  listMyPrivateTemplateRequests,
  getPrivateTemplateCopy,
  listPrivateTemplates,
  savePrivateTemplateCopy,
  simulatePrivateTemplatePayment,
  startPrivateTemplate,
  uploadPrivateTemplateMedia,
  type PrivateTemplateCard,
  type PrivateTemplateCopy,
  type PrivateTemplateField,
  type PrivateTemplateFontOption,
  type PrivateTemplateRequestDto,
} from "@/lib/services/privateTemplates.service";

// The simple customer flow for private invitations: pick a template, fill in only the fields the template opens,
// watch the watermarked preview update, then pay to unlock the clean link. Used inside the admin panel for the
// trial and by /private-studio once an admin turns the feature on for customers.
const COPY = {
  ar: {
    pickTitle: "اختر قالب الدعوة",
    pickHint: "اختر تصميماً جاهزاً، ثم عدّل الأسماء والتاريخ والمكان فقط.",
    noTemplates: "لا توجد قوالب متاحة حالياً.",
    start: "ابدأ بهذا القالب",
    select: "اختر",
    preview: "معاينة",
    starting: "جاري التجهيز…",
    mine: "دعواتي قيد التصميم",
    continue: "متابعة",
    unpaid: "غير مدفوعة",
    pending: "بانتظار تأكيد الدفع",
    paid: "مدفوعة",
    back: "رجوع",
    fieldsTitle: "بيانات دعوتك",
    save: "حفظ وتحديث المعاينة",
    saving: "جاري الحفظ…",
    saved: "تم الحفظ",
    previewTitle: "المعاينة",
    previewNote: "المعاينة عليها علامة مائية وتزول بعد الدفع.",
    coverSwitch: "المعاينة بالغلاف",
    coverOn: "تشغيل",
    coverOff: "إيقاف",
    previewLoading: "جاري تجهيز المعاينة…",
    openPreview: "فتح المعاينة بشاشة كاملة",
    upload: "رفع ملف",
    uploading: "جاري الرفع…",
    remove: "إزالة",
    paymentTitle: "الدفع",
    paymentSoon: "الدفع الإلكتروني واليدوي سيُربط بعد انتهاء التجربة.",
    simulate: "محاكاة الدفع (للتجربة فقط)",
    paidTitle: "دعوتك جاهزة",
    paidHint: "هذا هو رابط الدعوة النهائي بدون علامة مائية. شاركه مع ضيوفك.",
    copy: "نسخ الرابط",
    copied: "تم النسخ",
    unavailable: "هذه الخدمة غير متاحة حالياً.",
    loadError: "تعذّر التحميل. حاول مرة أخرى.",
    loginNeeded: "سجّل الدخول لتصميم دعوتك.",
    clickHint: "اضغط على أي نص داخل المعاينة لتعديله مباشرة. وعند اختيار نص يمكنك تغيير خطه ولونه من اللوحة المجاورة.",
    styleTitle: "خط النص ولونه",
    styleHint: "اضغط على نص في المعاينة لتغيير خطه ولونه.",
    styleNone: "هذا النص لا يتيح تغيير الخط أو اللون في هذا القالب.",
    fontLabel: "الخط",
    fontCurrent: "الخط الحالي",
    colorLabel: "اللون",
    sectionsTitle: "إظهار الأقسام وإخفاؤها",
    sectionsHint: "أوقف أي قسم لا تريده في الدعوة وشغّله متى شئت.",
    unsaved: "لديك تعديلات غير محفوظة.",
    advancedTitle: "إعدادات متقدمة",
    advancedHint: "تعديل كل الحقول من نموذج بدل المعاينة.",
    restart: "ابدأ من جديد",
    restartConfirm: "سيتم إنشاء نسخة جديدة من القالب بدون تعديلاتك الحالية. هل تريد المتابعة؟",
    fontOn: "مفعّل",
    tabProgram: "البرنامج",
    selected: "المحدد",
    selectedText: "النص المحدد",
    itemOf: "نص من البرنامج أو التعليمات",
    fontDefault: "الخط الأصلي",
    sizeLabel: "حجم الخط",
    smaller: "تصغير",
    bigger: "تكبير",
    resetStyle: "إعادة النص لشكله الأصلي",
    linkLabel: "الرابط الذي يفتحه الزر",
    dateLabel: "التاريخ",
    timeLabel: "وقت بدء الحفل",
    dateTextManual: "تغيّر الموعد والعدّاد التنازلي. نص التاريخ الظاهر في الدعوة كتبته بنفسك، فعدّله بالضغط عليه إن لزم.",
    scheduleTitle: "برنامج الحفل",
    notesTitle: "التعليمات الخاصة",
    addItem: "إضافة فقرة",
    addNote: "إضافة تعليمة",
    moveUp: "إلى الأعلى",
    moveDown: "إلى الأسفل",
    itemTime: "الوقت",
    itemTitle: "عنوان الفقرة",
    itemDetail: "تفاصيل (اختياري)",
    itemNote: "نص التعليمة",
    showPanel: "إظهار لوحة التعديل",
    hidePanel: "إخفاء لوحة التعديل",
    resizePanel: "اسحب لتغيير عرض اللوحة",
    resizeSheet: "اسحب لرفع اللوحة أو خفضها",
    requestTitle: "طلب تعديل من الإدارة",
    requestHint: "إن احتجت شيئاً لا تستطيع تغييره بنفسك، اكتبه هنا وسنراه ونرد عليك.",
    requestSend: "إرسال الطلب",
    requestSent: "وصل طلبك، وسنراجعه قريباً.",
    requestNew: "قيد المراجعة",
    requestDone: "تم التنفيذ",
    tabStyle: "الخط واللون",
    tabSections: "الأقسام",
    tabMore: "المزيد",
    editText: "تعديل النص",
    done: "تم",
    openPanel: "أدوات التعديل",
    closePanel: "إغلاق",
  },
  en: {
    pickTitle: "Choose an invitation template",
    pickHint: "Pick a ready-made design, then edit only the names, date and venue.",
    noTemplates: "No templates are available right now.",
    start: "Start with this template",
    select: "Select",
    preview: "Preview",
    starting: "Preparing…",
    mine: "My invitations in progress",
    continue: "Continue",
    unpaid: "Unpaid",
    pending: "Waiting for payment confirmation",
    paid: "Paid",
    back: "Back",
    fieldsTitle: "Your invitation details",
    save: "Save and refresh preview",
    saving: "Saving…",
    saved: "Saved",
    previewTitle: "Preview",
    previewNote: "The preview is watermarked; the watermark disappears after payment.",
    coverSwitch: "Preview with cover",
    coverOn: "On",
    coverOff: "Off",
    previewLoading: "Preparing the preview…",
    openPreview: "Open the preview full screen",
    upload: "Upload file",
    uploading: "Uploading…",
    remove: "Remove",
    paymentTitle: "Payment",
    paymentSoon: "Online and manual payment will be connected once the trial is over.",
    simulate: "Simulate payment (trial only)",
    paidTitle: "Your invitation is ready",
    paidHint: "This is the final link, without a watermark. Share it with your guests.",
    copy: "Copy link",
    copied: "Copied",
    unavailable: "This service is not available right now.",
    loadError: "Could not load. Please try again.",
    loginNeeded: "Sign in to design your invitation.",
    clickHint: "Click any text in the preview to edit it in place. When a text is selected you can change its font and colour in the panel beside it.",
    styleTitle: "Text font and colour",
    styleHint: "Click a text in the preview to change its font and colour.",
    styleNone: "This text does not allow a font or colour change in this template.",
    fontLabel: "Font",
    fontCurrent: "Current font",
    colorLabel: "Colour",
    sectionsTitle: "Show or hide sections",
    sectionsHint: "Turn off any section you do not want and turn it back on any time.",
    unsaved: "You have unsaved changes.",
    advancedTitle: "Advanced settings",
    advancedHint: "Edit every field from a form instead of the preview.",
    restart: "Start over",
    restartConfirm: "A fresh copy of the template will be created without your current edits. Continue?",
    fontOn: "On",
    tabProgram: "Programme",
    selected: "Selected",
    selectedText: "Selected text",
    itemOf: "Programme or notes text",
    fontDefault: "Original font",
    sizeLabel: "Font size",
    smaller: "Smaller",
    bigger: "Bigger",
    resetStyle: "Reset this text to its original look",
    linkLabel: "Link the button opens",
    dateLabel: "Date",
    timeLabel: "Start time",
    dateTextManual: "The date and the countdown changed. The date text shown on the invitation was typed by hand, so edit it by clicking it if needed.",
    scheduleTitle: "Programme",
    notesTitle: "Special notes",
    addItem: "Add an item",
    addNote: "Add a note",
    moveUp: "Move up",
    moveDown: "Move down",
    itemTime: "Time",
    itemTitle: "Item title",
    itemDetail: "Details (optional)",
    itemNote: "Note text",
    showPanel: "Show the edit panel",
    hidePanel: "Hide the edit panel",
    resizePanel: "Drag to resize the panel",
    resizeSheet: "Drag to raise or lower the panel",
    requestTitle: "Ask the team for a change",
    requestHint: "If you need something you cannot change yourself, write it here and we will look at it.",
    requestSend: "Send request",
    requestSent: "Your request arrived. We will review it soon.",
    requestNew: "Under review",
    requestDone: "Done",
    tabStyle: "Font & colour",
    tabSections: "Sections",
    tabMore: "More",
    editText: "Edit text",
    done: "Done",
    openPanel: "Edit tools",
    closePanel: "Close",
  },
};

type Copy = (typeof COPY)["ar"];

function messageOf(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function statusLabel(status: string | undefined, t: Copy) {
  if (status === "paid") return t.paid;
  if (status === "pending") return t.pending;
  return t.unpaid;
}

export function PrivateTemplateStudio() {
  const { language } = useLanguage();
  const t = COPY[language];
  const { user } = useAuth();
  const [slug, setSlug] = useState<string | null>(null);

  if (!user) {
    return <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">{t.loginNeeded}</p>;
  }
  return slug ? (
    <CopyEditor key={slug} slug={slug} onBack={() => setSlug(null)} onSwitch={setSlug} t={t} isAdmin={user.isAdmin === true} />
  ) : (
    <TemplatePicker onOpen={setSlug} t={t} />
  );
}

function TemplatePicker({ onOpen, t }: { onOpen: (slug: string) => void; t: Copy }) {
  const [templates, setTemplates] = useState<PrivateTemplateCard[] | null>(null);
  const [mine, setMine] = useState<OwnedPrivateInviteDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [startingSlug, setStartingSlug] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPrivateTemplates()
      .then((data) => !cancelled && setTemplates(data))
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof ApiError && e.status === 404 ? t.unavailable : t.loadError);
        setTemplates([]);
      });
    listMyPrivateInvites("drafts")
      .then((data) => !cancelled && setMine(data.filter((row) => row.paymentStatus && row.paymentStatus !== "paid")))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [t.loadError, t.unavailable]);

  async function start(slug: string) {
    setStartingSlug(slug);
    setError(null);
    try {
      const { slug: copySlug } = await startPrivateTemplate(slug);
      onOpen(copySlug);
    } catch (e) {
      setError(messageOf(e, t.loadError));
    } finally {
      setStartingSlug(null);
    }
  }

  // The window is opened first (inside the click) and pointed at the link afterwards, so pop-up blockers allow it.
  async function preview(slug: string) {
    const win = window.open("", "_blank");
    try {
      const { url } = await createPrivatePreviewLink(slug);
      if (win) win.location.href = url;
    } catch (e) {
      win?.close();
      setError(messageOf(e, t.loadError));
    }
  }

  if (templates === null) {
    return <LoaderIcon className="size-6 animate-spin text-muted-foreground" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{t.pickTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.pickHint}</p>
      </div>
      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      {templates.length === 0 && !error && <p className="text-sm text-muted-foreground">{t.noTemplates}</p>}

      <div className="grid grid-cols-2 justify-items-center gap-6 md:grid-cols-4">
        {templates.map((tpl) => (
          <PrivateTemplateCardView
            key={tpl.slug}
            template={tpl}
            starting={startingSlug === tpl.slug}
            disabled={startingSlug !== null}
            onSelect={() => void start(tpl.slug)}
            onPreview={() => void preview(tpl.slug)}
            labels={{ select: t.select, preview: t.preview, starting: t.starting }}
          />
        ))}
      </div>

      {mine.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">{t.mine}</h3>
          {mine.map((row) => (
            <div key={row.slug} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{row.title}</p>
                <p className="text-xs text-muted-foreground">{statusLabel(row.paymentStatus, t)}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpen(row.slug)}
                className="shrink-0 rounded-xl border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-[#C8A24A]"
              >
                {t.continue}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  fontOptions,
  t,
}: {
  field: PrivateTemplateField;
  value: string;
  onChange: (value: string) => void;
  fontOptions: PrivateTemplateFontOption[];
  t: Copy;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-[#C8A24A]";

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const { url } = await uploadPrivateTemplateMedia(file);
      onChange(url);
    } catch (e) {
      setUploadError(messageOf(e, t.loadError));
    } finally {
      setUploading(false);
    }
  }

  if (field.type === "image" || field.type === "audio") {
    return (
      <div className="space-y-2">
        {value && field.type === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-24 rounded-xl border border-border object-cover" />
        )}
        {value && field.type === "audio" && <audio src={value} controls className="w-full" />}
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={field.type === "image" ? "image/png,image/jpeg,image/webp" : "audio/mpeg,audio/mp4,audio/aac"}
            className="hidden"
            onChange={onFile}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="rounded-xl border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-[#C8A24A] disabled:opacity-60"
          >
            {uploading ? t.uploading : t.upload}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="text-sm text-muted-foreground hover:text-foreground">
              {t.remove}
            </button>
          )}
        </div>
        {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
      </div>
    );
  }
  if (field.type === "schedule" || field.type === "notes" || field.type === "size") return null;
  if (field.type === "toggle") {
    return <Switch on={value !== "false"} label={field.label} onClick={() => onChange(value === "false" ? "true" : "false")} />;
  }
  if (field.type === "font") {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {!fontOptions.some((o) => o.value === value) && <option value={value}>{t.fontCurrent}</option>}
        {fontOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "color") {
    return (
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#4a3b30"}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-16 cursor-pointer rounded-lg border border-border bg-background"
      />
    );
  }
  if (field.type === "textarea") {
    return <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />;
  }
  if (field.type === "datetime") {
    return <DateTimeInput value={value} onChange={onChange} t={t} />;
  }
  return (
    <input
      type={field.type === "url" ? "url" : field.type === "phone" ? "tel" : "text"}
      dir={field.type === "url" || field.type === "phone" ? "ltr" : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={inputClass}
    />
  );
}

type EditSel = { path: string; link: string; multi: boolean; ask: boolean } | null;
type ListItem = Record<string, string>;
type SheetSize = "sm" | "md" | "lg";

const styleKey = (path: string) => `zs.${path.replace(/\./g, "_")}`;
const ITEM_RE = /^(schedule|notes)\.items\.(\d+)\.(time|title|detail|text)$/;
const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const SHEET_HEIGHT: Record<SheetSize, string> = { sm: "34vh", md: "58vh", lg: "86vh" };

function parseList(raw: string | undefined): ListItem[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.map((x) => ({ ...(x as ListItem) })) : [];
  } catch {
    return [];
  }
}

function storeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storeSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage blocked: the layout just is not remembered
  }
}

// When the event date changes, the texts that show that date follow it: the date line (only while it is a plain
// day-month-year), the weekday and the Hijri date (only where the template shows them).
function followDate(start: string, current: Record<string, string>, has: (path: string) => boolean) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(start);
  const out: Record<string, string> = {};
  let manualDateText = false;
  if (!m) return { out, manualDateText };
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const text = current["hero.dateText"] ?? "";
  if (has("hero.dateText") && text.trim() !== "") {
    const plain = /(\d{1,2})(\s*[·.\/-]\s*)(\d{1,2})(\s*[·.\/-]\s*)(\d{4})/;
    if (plain.test(text)) {
      const pad = (v: string, width: number) => (width >= 2 ? v.padStart(2, "0") : String(Number(v)));
      out["hero.dateText"] = text.replace(plain, (_all, d: string, s1: string, mo: string, s2: string) =>
        `${pad(m[3], d.length)}${s1}${pad(m[2], mo.length)}${s2}${m[1]}`
      );
    } else {
      manualDateText = true;
    }
  }
  if (has("ivory.weekday") && (current["ivory.weekday"] ?? "").trim() !== "") out["ivory.weekday"] = AR_DAYS[date.getUTCDay()];
  if (has("ivory.hijri") && (current["ivory.hijri"] ?? "").trim() !== "") {
    try {
      out["ivory.hijri"] = `${new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date)}`;
    } catch {
      // Hijri formatting unavailable: left as the template has it
    }
  }
  return { out, manualDateText };
}

function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-[#C8A24A]" : "bg-border"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "start-[1.35rem]" : "start-0.5"}`} />
    </button>
  );
}

const smallInput =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-[#C8A24A]";

// Calendar + clock for the event moment (the countdown and the date texts follow it).
function DateTimeInput({ value, onChange, t }: { value: string; onChange: (value: string) => void; t: Copy }) {
  const date = value.slice(0, 10);
  const time = value.length >= 16 ? value.slice(11, 16) : "";
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="space-y-1">
        <span className="text-[11px] text-muted-foreground">{t.dateLabel}</span>
        <input type="date" value={date} onChange={(e) => e.target.value && onChange(`${e.target.value}T${time || "20:00"}`)} className={smallInput} />
      </label>
      <label className="space-y-1">
        <span className="text-[11px] text-muted-foreground">{t.timeLabel}</span>
        <input type="time" value={time} onChange={(e) => e.target.value && onChange(`${date || new Date().toISOString().slice(0, 10)}T${e.target.value}`)} className={smallInput} />
      </label>
    </div>
  );
}

// The programme or the notes as a list: add, remove, reorder, edit every line.
function ListEditor({ kind, value, onChange, t }: { kind: "schedule" | "notes"; value: string; onChange: (value: string) => void; t: Copy }) {
  const items = parseList(value);
  const keys = kind === "schedule" ? ["time", "title", "detail"] : ["text"];
  const commit = (next: ListItem[]) =>
    onChange(JSON.stringify(next.map((it) => Object.fromEntries(keys.map((k) => [k, it[k] ?? ""])))));
  const setField = (i: number, k: string, v: string) => commit(items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  };
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="space-y-1.5 rounded-xl border border-border bg-background p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground">{i + 1}</span>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={t.moveUp} disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg border border-border px-2 py-0.5 text-xs disabled:opacity-30">
                ↑
              </button>
              <button type="button" aria-label={t.moveDown} disabled={i === items.length - 1} onClick={() => move(i, 1)} className="rounded-lg border border-border px-2 py-0.5 text-xs disabled:opacity-30">
                ↓
              </button>
              <button type="button" aria-label={t.remove} onClick={() => commit(items.filter((_, idx) => idx !== i))} className="rounded-lg border border-border px-2 py-0.5 text-xs text-red-600">
                ✕
              </button>
            </div>
          </div>
          {kind === "schedule" ? (
            <>
              <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-2">
                <input value={it.time ?? ""} placeholder={t.itemTime} onChange={(e) => setField(i, "time", e.target.value)} className={smallInput} />
                <input value={it.title ?? ""} placeholder={t.itemTitle} onChange={(e) => setField(i, "title", e.target.value)} className={smallInput} />
              </div>
              <textarea rows={2} value={it.detail ?? ""} placeholder={t.itemDetail} onChange={(e) => setField(i, "detail", e.target.value)} className={smallInput} />
            </>
          ) : (
            <textarea rows={2} value={it.text ?? ""} placeholder={t.itemNote} onChange={(e) => setField(i, "text", e.target.value)} className={smallInput} />
          )}
        </div>
      ))}
      {items.length < 20 && (
        <button
          type="button"
          onClick={() => commit([...items, Object.fromEntries(keys.map((k) => [k, ""]))])}
          className="w-full rounded-xl border border-dashed border-[#C8A24A] px-3 py-2 text-sm font-medium text-[#A68832] hover:bg-[#C8A24A]/10"
        >
          + {kind === "schedule" ? t.addItem : t.addNote}
        </button>
      )}
    </div>
  );
}

// "طلب تعديل": a message to the admin for anything the studio cannot do; the admin is mailed and sees it in the panel.
function RequestBox({ slug, t }: { slug: string; t: Copy }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [mine, setMine] = useState<PrivateTemplateRequestDto[]>([]);
  const load = useCallback(() => {
    void listMyPrivateTemplateRequests(slug).then(setMine).catch(() => setMine([]));
  }, [slug]);
  useEffect(() => {
    load();
  }, [load]);
  async function send() {
    setBusy(true);
    setNote(null);
    try {
      await createPrivateTemplateRequest(slug, text.trim());
      setText("");
      setNote(t.requestSent);
      load();
    } catch (e) {
      setNote(messageOf(e, t.loadError));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <p className="text-xs font-semibold text-foreground">{t.requestTitle}</p>
      <p className="text-xs text-muted-foreground">{t.requestHint}</p>
      <textarea rows={4} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} className={smallInput} />
      <button
        type="button"
        disabled={busy || text.trim().length < 5}
        onClick={() => void send()}
        className="rounded-xl bg-[#C8A24A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? t.saving : t.requestSend}
      </button>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {mine.length > 0 && (
        <ul className="space-y-1.5">
          {mine.map((r) => (
            <li key={r.id} className="rounded-lg border border-border px-3 py-2 text-xs">
              <span className={r.status === "done" ? "text-green-700" : "text-amber-700"}>{r.status === "done" ? t.requestDone : t.requestNew}</span>
              <span className="mt-0.5 block whitespace-pre-wrap text-muted-foreground">{r.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CopyEditor({
  slug,
  onBack,
  onSwitch,
  t,
  isAdmin,
}: {
  slug: string;
  onBack: () => void;
  onSwitch: (slug: string) => void;
  t: Copy;
  isAdmin: boolean;
}) {
  const [copy, setCopy] = useState<PrivateTemplateCopy | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [sel, setSel] = useState<EditSel>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [imageBusy, setImageBusy] = useState(false);
  // Preview with the opening cover or straight on the content. Off by default: while editing, the cover would
  // cover the page again after every save; switching it on shows the invitation the way a guest first sees it.
  const [withCover, setWithCover] = useState(false);
  // Phones: the tools live in a sheet opened from a floating button; a tap on a text opens a small editing sheet.
  const [isMobile, setIsMobile] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSize, setSheetSize] = useState<SheetSize>("md");
  const [tab, setTab] = useState<"style" | "sections" | "program" | "more">("style");
  const [textSheet, setTextSheet] = useState(false);
  const [kbOffset, setKbOffset] = useState(0);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  // Desktop: the tools panel can be resized or tucked away to give the preview the whole width.
  const [panelWidth, setPanelWidth] = useState(400);
  const [panelHidden, setPanelHidden] = useState(false);
  const fabDrag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const sheetDrag = useRef<{ y: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const imagePath = useRef<string | null>(null);
  const liveReady = useRef(false);
  const valuesRef = useRef<Record<string, string>>({});
  const initialRef = useRef<Record<string, string>>({});
  // Text typed inside the preview is already on screen there, so it is not echoed back (that would redraw the page under the caret).
  const skipEcho = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    const w = Number(storeGet("zaytora-studio-panel-width"));
    if (w >= 320 && w <= 720) setPanelWidth(w);
    setPanelHidden(storeGet("zaytora-studio-panel-hidden") === "1");
    const size = storeGet("zaytora-studio-sheet-size");
    if (size === "sm" || size === "md" || size === "lg") setSheetSize(size);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Keeps the input sheet above the on-screen keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !textSheet) {
      setKbOffset(0);
      return;
    }
    const update = () => setKbOffset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [textSheet]);

  const refreshPreview = useCallback(async () => {
    try {
      const { url } = await createPrivatePreviewLink(slug);
      setPreviewUrl(url);
    } catch {
      setPreviewUrl(null);
    }
  }, [slug]);

  const sendLive = useCallback((vals: Record<string, string>) => {
    const win = frameRef.current?.contentWindow;
    // a value that is still empty and was empty when loaded means "the page's own default": it is not sent
    // (otherwise a blank would replace a default title or button word in the preview)
    const send: Record<string, string> = {};
    for (const [k, v] of Object.entries(vals)) if (v !== "" || (initialRef.current[k] ?? "") !== "") send[k] = v;
    if (win && liveReady.current) win.postMessage({ type: "zaytora-live-values", values: send }, window.location.origin);
  }, []);

  const pickImage = useCallback((path: string) => {
    imagePath.current = path;
    imageRef.current?.click();
  }, []);

  // ----- values (a programme / notes line is addressed as schedule.items.2.title and kept inside the list's JSON) -----
  const getVal = (path: string) => {
    const m = ITEM_RE.exec(path);
    if (!m) return values[path] ?? "";
    return parseList(values[`${m[1]}.items`])[Number(m[2])]?.[m[3]] ?? "";
  };

  function setValue(path: string, value: string) {
    const m = ITEM_RE.exec(path);
    if (m) {
      const listPath = `${m[1]}.items`;
      setValues((prev) => {
        const list = parseList(prev[listPath]);
        const i = Number(m[2]);
        if (!list[i]) return prev;
        list[i] = { ...list[i], [m[3]]: value };
        return { ...prev, [listPath]: JSON.stringify(list) };
      });
    } else if (path === "event.start") {
      const { out, manualDateText } = followDate(value, valuesRef.current, (p) => p in valuesRef.current);
      setValues((prev) => ({ ...prev, ...out, [path]: value }));
      setNotice(manualDateText ? t.dateTextManual : null);
    } else {
      setValues((prev) => ({ ...prev, [path]: value }));
    }
    setDirty(true);
    setSaved(false);
  }

  // a text the page shows from its built-in default has no saved value yet: start the editor from what is on screen
  function seed(path: string, shown: string) {
    if (ITEM_RE.test(path) || shown === "") return;
    if ((valuesRef.current[path] ?? "") === "" && path in valuesRef.current) {
      valuesRef.current = { ...valuesRef.current, [path]: shown };
      skipEcho.current = true;
      setValues((prev) => ({ ...prev, [path]: shown }));
    }
  }

  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as { type?: string; path?: string | null; value?: string; link?: string; multi?: boolean; ask?: boolean } | null;
      if (!d || typeof d.type !== "string") return;
      if (d.type === "zaytora-live-ready") {
        liveReady.current = true;
        // the paths the page may make editable: everything this copy has a value for (list items count through their list)
        frameRef.current?.contentWindow?.postMessage(
          { type: "zaytora-edit-setup", allowed: Object.keys(valuesRef.current) },
          window.location.origin
        );
        sendLive(valuesRef.current);
      } else if (d.type === "zaytora-edit-focus") {
        if (!d.path) {
          setSel(null);
          return;
        }
        setSel({ path: d.path, link: d.link ?? "", multi: d.multi === true, ask: d.ask === true });
        if (d.ask) {
          if (typeof d.value === "string") seed(d.path, d.value);
          setTextSheet(true);
          setSheetOpen(false);
        }
      } else if (d.type === "zaytora-edit-input" && d.path && typeof d.value === "string") {
        valuesRef.current = { ...valuesRef.current, [d.path]: d.value };
        setDirty(true);
        setSaved(false);
      } else if (d.type === "zaytora-edit-commit" && d.path && typeof d.value === "string") {
        const path = d.path;
        const value = d.value;
        skipEcho.current = true;
        setValues((prev) => ({ ...prev, [path]: value }));
        setDirty(true);
        setSaved(false);
      } else if (d.type === "zaytora-pick-image" && d.path) {
        pickImage(d.path);
      }
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendLive, pickImage]);

  useEffect(() => {
    valuesRef.current = values;
    if (skipEcho.current) {
      skipEcho.current = false;
      return;
    }
    if (withCover) return;
    const timer = setTimeout(() => sendLive(values), 250);
    return () => clearTimeout(timer);
  }, [values, withCover, sendLive]);

  useEffect(() => {
    liveReady.current = false; // a new page is loading in the frame; it announces itself when ready
  }, [previewUrl, withCover, frameKey]);

  const load = useCallback(async () => {
    try {
      const data = await getPrivateTemplateCopy(slug);
      setCopy(data);
      const initial = Object.fromEntries(data.fields.map((f) => [f.path, f.value]));
      initialRef.current = initial;
      setValues(initial);
      if (data.paymentStatus !== "paid") await refreshPreview();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? t.unavailable : t.loadError);
    }
  }, [slug, refreshPreview, t.loadError, t.unavailable]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onImageFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const path = imagePath.current;
    if (!file || !path) return;
    setImageBusy(true);
    setError(null);
    try {
      const { url } = await uploadPrivateTemplateMedia(file);
      setValue(path, url);
    } catch (e) {
      setError(messageOf(e, t.loadError));
    } finally {
      setImageBusy(false);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      // only what changed: values that were not touched are not re-checked
      const now = { ...valuesRef.current };
      const changed: Record<string, string> = {};
      for (const [k, v] of Object.entries(now)) if ((initialRef.current[k] ?? "") !== v) changed[k] = v;
      if (Object.keys(changed).length > 0) await savePrivateTemplateCopy(slug, changed);
      initialRef.current = now;
      setSaved(true);
      setDirty(false);
      if (copy?.paymentStatus !== "paid") await refreshPreview();
      else setFrameKey((k) => k + 1);
    } catch (e) {
      setError(messageOf(e, t.loadError));
    } finally {
      setSaving(false);
    }
  }

  async function restart() {
    if (!copy?.sourceTemplateSlug || !window.confirm(t.restartConfirm)) return;
    setError(null);
    try {
      const { slug: fresh } = await startPrivateTemplate(copy.sourceTemplateSlug, true);
      onSwitch(fresh);
    } catch (e) {
      setError(messageOf(e, t.loadError));
    }
  }

  async function simulate() {
    setError(null);
    try {
      await simulatePrivateTemplatePayment(slug);
      setPreviewUrl(null);
      await load();
    } catch (e) {
      setError(messageOf(e, t.loadError));
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: the link is still shown for manual copying
    }
  }

  if (!copy) {
    return error ? (
      <div className="space-y-3">
        <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
        <button type="button" onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">
          {t.back}
        </button>
      </div>
    ) : (
      <LoaderIcon className="size-6 animate-spin text-muted-foreground" />
    );
  }

  const paid = copy.paymentStatus === "paid";
  const fieldPaths = new Set(copy.fields.map((f) => f.path));
  const toggles = copy.fields.filter((f) => f.type === "toggle");
  const hasSchedule = fieldPaths.has("schedule.items");
  const hasNotes = fieldPaths.has("notes.items");
  const editUrl = previewUrl ? `${previewUrl}${withCover ? "" : "&nocover=1"}&edit=1` : null;
  const finalUrl = typeof window === "undefined" ? "" : `${window.location.origin}/invites/p/${copy.slug}`;
  const hex = (v: string | undefined) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : "#4a3b30");
  const frameClass = isMobile
    ? "mx-auto block h-[calc(100dvh-11rem)] min-h-[420px] w-full rounded-2xl border border-border bg-card"
    : "mx-auto block h-[80vh] min-h-[560px] w-full max-w-[480px] rounded-2xl border border-border bg-card";

  // ----- the selected text: its words (buttons and labels), its link, and font / size / colour for any text -----
  const sk = sel ? styleKey(sel.path) : null;
  const fontVal = sk ? values[`${sk}.f`] ?? "" : "";
  const sizeVal = sk ? Number.parseInt(values[`${sk}.s`] || "100", 10) || 100 : 100;
  const colorVal = sk ? values[`${sk}.c`] ?? "" : "";
  const styled = fontVal !== "" || colorVal !== "" || sizeVal !== 100;
  const selLabel = !sel
    ? ""
    : ITEM_RE.test(sel.path)
      ? t.itemOf
      : copy.fields.find((f) => f.path === sel.path)?.label ?? t.selectedText;

  const selectionCard = (
    <div className="space-y-3">
      {sel && (
        <p className="text-xs font-semibold text-foreground">
          {t.selected}: <span className="font-normal text-muted-foreground">{selLabel}</span>
        </p>
      )}
      {sel?.ask &&
        (sel.multi ? (
          <textarea rows={3} value={getVal(sel.path)} onChange={(e) => setValue(sel.path, e.target.value)} className={smallInput} />
        ) : (
          <input value={getVal(sel.path)} onChange={(e) => setValue(sel.path, e.target.value)} className={smallInput} />
        ))}
      {sel && sel.link && fieldPaths.has(sel.link) && (
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">{t.linkLabel}</span>
          <input
            dir="ltr"
            type="url"
            placeholder="https://"
            value={values[sel.link] ?? ""}
            onChange={(e) => setValue(sel.link, e.target.value)}
            className={smallInput}
          />
        </label>
      )}
      {sel ? (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">{t.fontLabel}</span>
            <select value={fontVal} onChange={(e) => setValue(`${sk}.f`, e.target.value)} className={smallInput}>
              <option value="">{t.fontDefault}</option>
              {copy.fontOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-muted-foreground">{t.sizeLabel}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t.smaller}
                disabled={sizeVal <= 50}
                onClick={() => setValue(`${sk}.s`, String(Math.max(50, sizeVal - 10)))}
                className="size-9 rounded-xl border border-border text-lg leading-none disabled:opacity-30"
              >
                −
              </button>
              <span className="w-12 text-center text-sm tabular-nums">{sizeVal}%</span>
              <button
                type="button"
                aria-label={t.bigger}
                disabled={sizeVal >= 250}
                onClick={() => setValue(`${sk}.s`, String(Math.min(250, sizeVal + 10)))}
                className="size-9 rounded-xl border border-border text-lg leading-none disabled:opacity-30"
              >
                +
              </button>
            </div>
          </div>
          <label className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-muted-foreground">{t.colorLabel}</span>
            <input
              type="color"
              value={hex(colorVal)}
              onChange={(e) => setValue(`${sk}.c`, e.target.value)}
              className="h-9 w-16 cursor-pointer rounded-lg border border-border bg-background"
            />
          </label>
          {styled && (
            <button
              type="button"
              onClick={() => {
                setValue(`${sk}.f`, "");
                setValue(`${sk}.s`, "");
                setValue(`${sk}.c`, "");
              }}
              className="text-xs text-muted-foreground underline hover:text-foreground"
            >
              {t.resetStyle}
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t.styleHint}</p>
      )}
    </div>
  );

  const stylePanel = (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{t.styleTitle}</h3>
      {selectionCard}
    </div>
  );

  const sectionsPanel = (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{t.sectionsTitle}</h3>
      <p className="text-xs text-muted-foreground">{t.sectionsHint}</p>
      {toggles.map((f) => (
        <div key={f.path} className="flex items-center justify-between gap-3">
          <span className="text-sm text-foreground">{f.label}</span>
          <Switch
            on={(values[f.path] ?? "true") !== "false"}
            label={f.label}
            onClick={() => setValue(f.path, (values[f.path] ?? "true") === "false" ? "true" : "false")}
          />
        </div>
      ))}
    </div>
  );

  const programPanel = (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
      {hasSchedule && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{t.scheduleTitle}</h3>
          <ListEditor kind="schedule" value={values["schedule.items"] ?? ""} onChange={(v) => setValue("schedule.items", v)} t={t} />
        </div>
      )}
      {hasNotes && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{t.notesTitle}</h3>
          <ListEditor kind="notes" value={values["notes.items"] ?? ""} onChange={(v) => setValue("notes.items", v)} t={t} />
        </div>
      )}
      {!hasSchedule && !hasNotes && <p className="text-xs text-muted-foreground">{t.styleNone}</p>}
    </div>
  );

  const savePanel = (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-foreground">{t.coverSwitch}</span>
        <Switch on={withCover} label={t.coverSwitch} onClick={() => setWithCover((v) => !v)} />
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C8A24A] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {saving ? t.saving : t.save}
        {saved && !saving && <CheckIcon className="size-4" />}
      </button>
      {dirty && !saving && <p className="text-xs text-amber-700">{t.unsaved}</p>}
    </div>
  );

  const advancedPanel = (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t.advancedTitle}</h3>
          <p className="text-xs text-muted-foreground">{t.advancedHint}</p>
        </div>
        <Switch on={advanced} label={t.advancedTitle} onClick={() => setAdvanced((v) => !v)} />
      </div>
      {advanced && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          {copy.fields
            .filter((f) => f.group !== "styles" && f.group !== "lists")
            .map((field, index, all) => (
              <div key={field.path} className="space-y-1.5">
                {(index === 0 || all[index - 1].group !== field.group) && (
                  <p className="pt-2 text-xs font-semibold text-foreground">{field.groupLabel}</p>
                )}
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{field.label}</span>
                  <FieldInput
                    field={field}
                    value={values[field.path] ?? ""}
                    onChange={(v) => setValue(field.path, v)}
                    fontOptions={copy.fontOptions}
                    t={t}
                  />
                </label>
              </div>
            ))}
          <RequestBox slug={slug} t={t} />
        </div>
      )}
    </div>
  );

  const payPanel = paid ? (
    <div className="space-y-3 rounded-2xl border border-[#C8A24A]/50 bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{t.paidTitle}</h3>
      <p className="text-xs text-muted-foreground">{t.paidHint}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code dir="ltr" className="min-w-0 flex-1 truncate rounded-lg bg-background px-3 py-2 text-xs">
          {finalUrl}
        </code>
        <button
          type="button"
          onClick={() => void copyLink(finalUrl)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-sm hover:border-[#C8A24A]"
        >
          {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
          {copied ? t.copied : t.copy}
        </button>
        <a
          href={finalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-sm hover:border-[#C8A24A]"
        >
          <EyeIcon className="size-4" />
          {t.openPreview}
        </a>
      </div>
    </div>
  ) : (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{t.paymentTitle}</h3>
      <p className="text-xs text-muted-foreground">{t.paymentSoon}</p>
      {isAdmin && (
        <button
          type="button"
          onClick={() => void simulate()}
          className="rounded-xl border border-dashed border-[#C8A24A] px-4 py-2 text-sm font-medium text-[#A68832] hover:bg-[#C8A24A]/10"
        >
          {t.simulate}
        </button>
      )}
    </div>
  );

  const previewFrame = paid ? (
    <iframe key={frameKey} ref={frameRef} title={t.previewTitle} src={`${finalUrl}?edit=1&v=${frameKey}`} className={frameClass} />
  ) : editUrl ? (
    <iframe key={frameKey} ref={frameRef} title={t.previewTitle} src={editUrl} className={frameClass} />
  ) : (
    <div className={`${frameClass} flex items-center justify-center text-xs text-muted-foreground`}>{t.previewLoading}</div>
  );

  // ----- floating button (phones): a tap opens / closes the tools sheet; it can also be dragged out of the way -----
  function fabDown(e: React.PointerEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    fabDrag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function fabMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = fabDrag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) < 8) return;
    d.moved = true;
    setFabPos({
      x: Math.min(Math.max(0, e.clientX - d.dx), window.innerWidth - 56),
      y: Math.min(Math.max(0, e.clientY - d.dy), window.innerHeight - 56),
    });
  }
  function fabUp() {
    const d = fabDrag.current;
    fabDrag.current = null;
    if (d && !d.moved) setSheetOpen((v) => !v);
  }

  // ----- the sheet's handle: drag up for a taller sheet, down for a shorter one (down from the shortest closes it) -----
  function changeSheet(size: SheetSize) {
    setSheetSize(size);
    storeSet("zaytora-studio-sheet-size", size);
  }
  function handleDown(e: React.PointerEvent<HTMLDivElement>) {
    sheetDrag.current = { y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function handleUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = sheetDrag.current;
    sheetDrag.current = null;
    if (!d) return;
    const dy = e.clientY - d.y;
    const order: SheetSize[] = ["sm", "md", "lg"];
    const i = order.indexOf(sheetSize);
    if (dy < -30) changeSheet(order[Math.min(2, i + 1)]);
    else if (dy > 30) {
      if (i === 0) setSheetOpen(false);
      else changeSheet(order[i - 1]);
    } else changeSheet(order[(i + 1) % 3]);
  }

  // ----- desktop panel: drag the divider to resize -----
  function dividerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const grid = gridRef.current;
    if (!grid) return;
    const rtl = getComputedStyle(grid).direction === "rtl";
    const move = (ev: PointerEvent) => {
      const r = grid.getBoundingClientRect();
      const w = rtl ? ev.clientX - r.left : r.right - ev.clientX;
      setPanelWidth(Math.min(720, Math.max(320, Math.round(w))));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setPanelWidth((w) => {
        storeSet("zaytora-studio-panel-width", String(w));
        return w;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  function togglePanel() {
    const next = !panelHidden;
    setPanelHidden(next);
    storeSet("zaytora-studio-panel-hidden", next ? "1" : "0");
  }

  const topBar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">
        ← {t.back}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        {(isMobile || panelHidden) && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8A24A] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {saving ? t.saving : t.save}
            {saved && !saving && <CheckIcon className="size-3.5" />}
            {dirty && !saving && <span className="size-2 rounded-full bg-white" />}
          </button>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={togglePanel}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-[#C8A24A] hover:text-foreground"
          >
            {panelHidden ? t.showPanel : t.hidePanel}
          </button>
        )}
        {!paid && copy.sourceTemplateSlug && !isMobile && (
          <button
            type="button"
            onClick={() => void restart()}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-[#C8A24A] hover:text-foreground"
          >
            {t.restart}
          </button>
        )}
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{statusLabel(copy.paymentStatus, t)}</span>
      </div>
    </div>
  );

  const banners = (
    <>
      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && (
        <p className="flex items-start justify-between gap-3 rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label={t.closePanel}>
            ×
          </button>
        </p>
      )}
    </>
  );

  const hiddenInput = <input ref={imageRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onImageFile} />;

  if (isMobile) {
    const tabs: { key: "style" | "sections" | "program" | "more"; label: string }[] = [
      { key: "style", label: t.tabStyle },
      { key: "sections", label: t.tabSections },
      ...(hasSchedule || hasNotes ? [{ key: "program" as const, label: t.tabProgram }] : []),
      { key: "more", label: t.tabMore },
    ];
    return (
      <div className="space-y-3">
        {topBar}
        {banners}
        {hiddenInput}
        {!paid && <p className="text-xs text-muted-foreground">{t.previewNote}</p>}
        {previewFrame}
        {imageBusy && <p className="text-center text-xs text-muted-foreground">{t.uploading}</p>}

        {sheetOpen && (
          <div
            className="fixed inset-x-0 bottom-0 z-[60] flex flex-col rounded-t-3xl border border-border bg-background shadow-2xl"
            style={{ height: SHEET_HEIGHT[sheetSize] }}
          >
            <div
              role="button"
              aria-label={t.resizeSheet}
              onPointerDown={handleDown}
              onPointerUp={handleUp}
              style={{ touchAction: "none" }}
              className="flex shrink-0 cursor-grab justify-center py-3"
            >
              <span className="h-1.5 w-12 rounded-full bg-border" />
            </div>
            <div className="mx-4 mb-3 flex shrink-0 gap-2">
              {tabs.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  onClick={() => setTab(x.key)}
                  className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold ${tab === x.key ? "bg-[#C8A24A] text-white" : "border border-border text-foreground"}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-24">
              {tab === "style" && stylePanel}
              {tab === "sections" && sectionsPanel}
              {tab === "program" && programPanel}
              {tab === "more" && (
                <>
                  {savePanel}
                  {advancedPanel}
                  {!paid && copy.sourceTemplateSlug && (
                    <button type="button" onClick={() => void restart()} className="w-full rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground">
                      {t.restart}
                    </button>
                  )}
                  {payPanel}
                </>
              )}
            </div>
          </div>
        )}

        {textSheet && sel && (
          <div
            className="fixed inset-x-0 z-[70] max-h-[70vh] space-y-3 overflow-y-auto rounded-t-3xl border border-border bg-background p-4 shadow-2xl"
            style={{ bottom: kbOffset }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-foreground">{t.editText}</span>
              <button type="button" onClick={() => setTextSheet(false)} className="rounded-xl bg-[#C8A24A] px-4 py-1.5 text-xs font-semibold text-white">
                {t.done}
              </button>
            </div>
            {!sel.ask && (
              <>
                {sel.multi ? (
                  <textarea rows={4} value={getVal(sel.path)} onChange={(e) => setValue(sel.path, e.target.value)} className={smallInput} />
                ) : (
                  <input value={getVal(sel.path)} onChange={(e) => setValue(sel.path, e.target.value)} className={smallInput} />
                )}
              </>
            )}
            {selectionCard}
          </div>
        )}

        {!textSheet && (
          <button
            type="button"
            aria-label={sheetOpen ? t.closePanel : t.openPanel}
            onPointerDown={fabDown}
            onPointerMove={fabMove}
            onPointerUp={fabUp}
            style={fabPos ? { left: fabPos.x, top: fabPos.y, touchAction: "none" } : { touchAction: "none" }}
            className={`fixed z-[80] flex size-14 items-center justify-center rounded-full bg-[#C8A24A] text-xl font-bold text-white shadow-xl ${fabPos ? "" : "bottom-4 end-4"}`}
          >
            {sheetOpen ? "×" : "✎"}
            {dirty && !sheetOpen && <span className="absolute end-1 top-1 size-3 rounded-full border-2 border-white bg-red-500" />}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {topBar}
      {banners}
      {hiddenInput}

      <div
        ref={gridRef}
        className="grid gap-3"
        style={{ gridTemplateColumns: panelHidden ? "minmax(0,1fr)" : `minmax(0,1fr) 10px ${panelWidth}px` }}
      >
        <div className="space-y-2">
          <p className="rounded-xl bg-[#C8A24A]/10 px-3 py-2 text-xs text-foreground">{t.clickHint}</p>
          {!paid && <p className="text-xs text-muted-foreground">{t.previewNote}</p>}
          {previewFrame}
          {imageBusy && <p className="text-center text-xs text-muted-foreground">{t.uploading}</p>}
        </div>

        {!panelHidden && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t.resizePanel}
            onPointerDown={dividerDown}
            style={{ touchAction: "none" }}
            className="mx-auto h-full min-h-40 w-2 cursor-col-resize rounded-full bg-border/60 transition-colors hover:bg-[#C8A24A]"
          />
        )}

        {!panelHidden && (
          <div className="max-h-[calc(100vh-9rem)] space-y-4 overflow-y-auto pe-1">
            {stylePanel}
            {toggles.length > 0 && sectionsPanel}
            {(hasSchedule || hasNotes) && programPanel}
            {savePanel}
            {advancedPanel}
            {payPanel}
          </div>
        )}
      </div>
    </div>
  );
}
