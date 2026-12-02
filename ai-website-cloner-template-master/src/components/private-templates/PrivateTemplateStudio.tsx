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
    <CopyEditor key={slug} slug={slug} onBack={() => setSlug(null)} t={t} isAdmin={user.isAdmin === true} />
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
    listMyPrivateInvites()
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
  t,
}: {
  field: PrivateTemplateField;
  value: string;
  onChange: (value: string) => void;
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

function CopyEditor({ slug, onBack, t, isAdmin }: { slug: string; onBack: () => void; t: Copy; isAdmin: boolean }) {
  const [copy, setCopy] = useState<PrivateTemplateCopy | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  // Preview with the opening cover or straight on the content. Off by default: while editing, the cover would
  // cover the page again after every save; switching it on shows the invitation the way a guest first sees it.
  const [withCover, setWithCover] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const liveReady = useRef(false);
  const valuesRef = useRef<Record<string, string>>({});

  const refreshPreview = useCallback(async () => {
    try {
      const { url } = await createPrivatePreviewLink(slug);
      setPreviewUrl(url);
    } catch {
      setPreviewUrl(null);
    }
  }, [slug]);

  // Live editing: every change in the form is sent to the preview page (same origin), which redraws at once without
  // saving anything. Only while the cover is off (a redraw would close the opened cover again).
  const sendLive = useCallback((vals: Record<string, string>) => {
    const win = frameRef.current?.contentWindow;
    if (win && liveReady.current) win.postMessage({ type: "zaytora-live-values", values: vals }, window.location.origin);
  }, []);

  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if ((e.data as { type?: string } | null)?.type === "zaytora-live-ready") {
        liveReady.current = true;
        sendLive(valuesRef.current);
      }
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [sendLive]);

  useEffect(() => {
    valuesRef.current = values;
    if (withCover) return;
    const timer = setTimeout(() => sendLive(values), 250);
    return () => clearTimeout(timer);
  }, [values, withCover, sendLive]);

  useEffect(() => {
    liveReady.current = false; // a new page is loading in the frame; it announces itself when ready
  }, [previewUrl, withCover]);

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

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await savePrivateTemplateCopy(slug, values);
      setSaved(true);
      if (copy?.paymentStatus !== "paid") await refreshPreview();
    } catch (e) {
      setError(messageOf(e, t.loadError));
    } finally {
      setSaving(false);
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
  const coverAwareUrl = previewUrl ? `${previewUrl}${withCover ? "" : "&nocover=1"}` : null;
  const finalUrl = typeof window === "undefined" ? "" : `${window.location.origin}/invites/p/${copy.slug}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">
          ← {t.back}
        </button>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          {statusLabel(copy.paymentStatus, t)}
        </span>
      </div>
      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">{t.fieldsTitle}</h3>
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
                    onChange={(v) => setValues((prev) => ({ ...prev, [field.path]: v }))}
                    t={t}
                  />
                </label>
              </div>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C8A24A] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
              {saved && !saving && <CheckIcon className="size-4" />}
            </button>
          </div>

          {paid ? (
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
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{t.previewTitle}</h3>
          {!paid && <p className="text-xs text-muted-foreground">{t.previewNote}</p>}
          {!paid && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2">
              <span className="text-xs font-medium text-foreground">
                {t.coverSwitch}: {withCover ? t.coverOn : t.coverOff}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={withCover}
                aria-label={t.coverSwitch}
                onClick={() => setWithCover((v) => !v)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${withCover ? "bg-[#C8A24A]" : "bg-border"}`}
              >
                <span
                  className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${withCover ? "start-[1.35rem]" : "start-0.5"}`}
                />
              </button>
            </div>
          )}
          {paid ? (
            <iframe title={t.previewTitle} src={finalUrl} className="h-[640px] w-full rounded-2xl border border-border bg-card" />
          ) : coverAwareUrl ? (
            <>
              <iframe ref={frameRef} title={t.previewTitle} src={coverAwareUrl} className="h-[640px] w-full rounded-2xl border border-border bg-card" />
              <a href={coverAwareUrl} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline hover:text-foreground">
                {t.openPreview}
              </a>
            </>
          ) : (
            <div className="flex h-[640px] items-center justify-center rounded-2xl border border-border bg-card text-xs text-muted-foreground">
              {t.previewLoading}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
