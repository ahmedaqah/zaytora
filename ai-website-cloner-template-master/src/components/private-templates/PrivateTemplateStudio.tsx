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
    return <input type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />;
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

type EditSel = { path: string; font: string; color: string } | null;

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
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [sel, setSel] = useState<EditSel>(null);
  // Phones: the tools live in a sheet opened from a floating button, and a tap on a text opens a small input sheet.
  const [isMobile, setIsMobile] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState<"style" | "sections" | "more">("style");
  const [textEdit, setTextEdit] = useState<{ path: string; multi: boolean } | null>(null);
  const [kbOffset, setKbOffset] = useState(0);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const fabDrag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [imageBusy, setImageBusy] = useState(false);
  // Preview with the opening cover or straight on the content. Off by default: while editing, the cover would
  // cover the page again after every save; switching it on shows the invitation the way a guest first sees it.
  const [withCover, setWithCover] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const imagePath = useRef<string | null>(null);
  const liveReady = useRef(false);
  const valuesRef = useRef<Record<string, string>>({});
  // Text typed inside the preview is already on screen there, so it is not echoed back (that would redraw the page under the caret).
  const skipEcho = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Keeps the input sheet above the on-screen keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !textEdit) {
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
  }, [textEdit]);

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
    if (win && liveReady.current) win.postMessage({ type: "zaytora-live-values", values: vals }, window.location.origin);
  }, []);

  const pickImage = useCallback((path: string) => {
    imagePath.current = path;
    imageRef.current?.click();
  }, []);

  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as { type?: string; path?: string | null; value?: string; font?: string; color?: string } | null;
      if (!d || typeof d.type !== "string") return;
      if (d.type === "zaytora-live-ready") {
        liveReady.current = true;
        frameRef.current?.contentWindow?.postMessage(
          { type: "zaytora-edit-setup", allowed: Object.keys(valuesRef.current) },
          window.location.origin
        );
        sendLive(valuesRef.current);
      } else if (d.type === "zaytora-edit-focus") {
        setSel(d.path ? { path: d.path, font: d.font ?? "", color: d.color ?? "" } : null);
        if (d.path && (e.data as { ask?: boolean }).ask) {
          // a tap on a phone: edit in the sheet; seed the value from the page when the form has none
          const path = d.path;
          const shown = typeof d.value === "string" ? d.value : "";
          if (!(path in valuesRef.current)) valuesRef.current = { ...valuesRef.current, [path]: shown };
          setTextEdit({ path, multi: (e.data as { multi?: boolean }).multi === true });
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
      setValues(Object.fromEntries(data.fields.map((f) => [f.path, f.value])));
      if (data.paymentStatus !== "paid") await refreshPreview();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? t.unavailable : t.loadError);
    }
  }, [slug, refreshPreview, t.loadError, t.unavailable]);

  useEffect(() => {
    void load();
  }, [load]);

  function setValue(path: string, value: string) {
    setValues((prev) => ({ ...prev, [path]: value }));
    setDirty(true);
    setSaved(false);
  }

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
      await savePrivateTemplateCopy(slug, { ...valuesRef.current });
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
  const editUrl = previewUrl ? `${previewUrl}${withCover ? "" : "&nocover=1"}&edit=1` : null;
  const finalUrl = typeof window === "undefined" ? "" : `${window.location.origin}/invites/p/${copy.slug}`;
  const selFont = sel && sel.font && fieldPaths.has(sel.font) ? sel.font : null;
  const selColor = sel && sel.color && fieldPaths.has(sel.color) ? sel.color : null;
  const hex = (v: string | undefined) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : "#4a3b30");
  const frameClass = isMobile
    ? "mx-auto block h-[calc(100dvh-11rem)] min-h-[420px] w-full rounded-2xl border border-border bg-card"
    : "mx-auto block h-[78vh] min-h-[560px] w-full max-w-[480px] rounded-2xl border border-border bg-card";

  const styleControls =
    sel && (selFont || selColor) ? (
      <div className="space-y-3">
        {selFont && (
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t.fontLabel}</span>
            <select
              value={values[selFont] ?? ""}
              onChange={(e) => setValue(selFont, e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-[#C8A24A]"
            >
              {!copy.fontOptions.some((o) => o.value === (values[selFont] ?? "")) && (
                <option value={values[selFont] ?? ""}>{t.fontCurrent}</option>
              )}
              {copy.fontOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {selColor && (
          <label className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-muted-foreground">{t.colorLabel}</span>
            <input
              type="color"
              value={hex(values[selColor])}
              onChange={(e) => setValue(selColor, e.target.value)}
              className="h-9 w-16 cursor-pointer rounded-lg border border-border bg-background"
            />
          </label>
        )}
      </div>
    ) : (
      <p className="text-xs text-muted-foreground">{sel ? t.styleNone : t.styleHint}</p>
    );

  const stylePanel = (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{t.styleTitle}</h3>
      {styleControls}
    </div>
  );

  const sectionsPanel =
    toggles.length > 0 ? (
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
    ) : (
      <p className="text-xs text-muted-foreground">{t.styleNone}</p>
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
          {copy.fields.map((field, index) => (
            <div key={field.path} className="space-y-1.5">
              {(index === 0 || copy.fields[index - 1].group !== field.group) && (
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

  // Floating button: a tap opens / closes the tools sheet; it can also be dragged out of the way.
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

  const topBar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">
        ← {t.back}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        {isMobile && (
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
        {!paid && copy.sourceTemplateSlug && !isMobile && (
          <button
            type="button"
            onClick={() => void restart()}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-[#C8A24A] hover:text-foreground"
          >
            {t.restart}
          </button>
        )}
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          {statusLabel(copy.paymentStatus, t)}
        </span>
      </div>
    </div>
  );

  const hiddenInput = <input ref={imageRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onImageFile} />;

  if (isMobile) {
    const tabs: { key: "style" | "sections" | "more"; label: string }[] = [
      { key: "style", label: t.tabStyle },
      { key: "sections", label: t.tabSections },
      { key: "more", label: t.tabMore },
    ];
    const editingField = textEdit ? copy.fields.find((f) => f.path === textEdit.path) : null;
    return (
      <div className="space-y-3">
        {topBar}
        {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
        {hiddenInput}
        {!paid && <p className="text-xs text-muted-foreground">{t.previewNote}</p>}
        {previewFrame}
        {imageBusy && <p className="text-center text-xs text-muted-foreground">{t.uploading}</p>}

        {sheetOpen && (
          <div className="fixed inset-x-0 bottom-0 z-[60] max-h-[62vh] overflow-y-auto rounded-t-3xl border border-border bg-background p-4 shadow-2xl">
            <div className="mb-3 flex gap-2">
              {tabs.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  onClick={() => setTab(x.key)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold ${tab === x.key ? "bg-[#C8A24A] text-white" : "border border-border text-foreground"}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <div className="space-y-4 pb-16">
              {tab === "style" && stylePanel}
              {tab === "sections" && sectionsPanel}
              {tab === "more" && (
                <>
                  {savePanel}
                  {advancedPanel}
                  {!paid && copy.sourceTemplateSlug && (
                    <button
                      type="button"
                      onClick={() => void restart()}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground"
                    >
                      {t.restart}
                    </button>
                  )}
                  {payPanel}
                </>
              )}
            </div>
          </div>
        )}

        {textEdit && (
          <div
            className="fixed inset-x-0 z-[70] space-y-3 rounded-t-3xl border border-border bg-background p-4 shadow-2xl"
            style={{ bottom: kbOffset }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-foreground">{editingField?.label ?? t.editText}</span>
              <button
                type="button"
                onClick={() => setTextEdit(null)}
                className="rounded-xl bg-[#C8A24A] px-4 py-1.5 text-xs font-semibold text-white"
              >
                {t.done}
              </button>
            </div>
            {textEdit.multi ? (
              <textarea
                autoFocus
                rows={4}
                value={values[textEdit.path] ?? ""}
                onChange={(e) => setValue(textEdit.path, e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground outline-none focus:border-[#C8A24A]"
              />
            ) : (
              <input
                autoFocus
                type="text"
                value={values[textEdit.path] ?? ""}
                onChange={(e) => setValue(textEdit.path, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setTextEdit(null);
                }}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground outline-none focus:border-[#C8A24A]"
              />
            )}
            {(selFont || selColor) && styleControls}
          </div>
        )}

        {!textEdit && (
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
      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {hiddenInput}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div className="space-y-2">
          <p className="rounded-xl bg-[#C8A24A]/10 px-3 py-2 text-xs text-foreground">{t.clickHint}</p>
          {!paid && <p className="text-xs text-muted-foreground">{t.previewNote}</p>}
          {previewFrame}
          {imageBusy && <p className="text-center text-xs text-muted-foreground">{t.uploading}</p>}
        </div>

        <div className="space-y-4">
          {stylePanel}
          {toggles.length > 0 && sectionsPanel}
          {savePanel}
          {advancedPanel}
          {payPanel}
        </div>
      </div>
    </div>
  );
}
