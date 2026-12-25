"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckIcon, ExternalLinkIcon, LoaderIcon } from "@/components/icons";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/api/client";
import { listPrivateInvites, uploadPrivateInviteMedia, type PrivateInviteDto } from "@/lib/services/privateInvites.service";
import {
  createPrivatePreviewLink,
  createSafeTemplateCopy,
  getPrivateTemplatesSettings,
  countPrivateTemplateCopies,
  deletePrivateTemplateCopies,
  getTemplateFieldCatalog,
  markPrivateTemplate,
  listPrivateTemplateRequests,
  setPrivateTemplateRequestStatus,
  type PrivateTemplateRequestDto,
  setPrivateTemplatesPublic,
  type TemplateFieldCatalogItem,
} from "@/lib/services/privateTemplates.service";

// Trial area for customer-designed private invitations. Nothing here is visible to customers: the page is admin-only,
// and the API answers 404 to everyone else until the switch below is turned on.
const COPY = {
  ar: {
    title: "قوالب دعوات خاصة (تجريبي)",
    intro:
      "حوّل دعوة بنيتها في المنشئ إلى قالب، واختر الحقول التي يعدّلها الزبون فقط. جرّب بنفسك كأنك زبون قبل إتاحتها.",
    switchTitle: "إتاحة للزبائن",
    switchOff: "مطفأة: الزبائن لا يرون شيئاً ولا يستطيعون استدعاء الخدمة.",
    switchOn: "مفعّلة: الزبائن يستطيعون فتح /private-studio وتصميم دعواتهم.",
    switchConfirm: "هل تريد فعلاً إتاحة الخدمة للزبائن الآن؟ تأكد أنك جرّبتها كاملة أولاً.",
    templatesTitle: "القوالب",
    templatesWarn: "الدعوة التي تتحول إلى قالب لا تُفتح علناً (تظهر بعلامة مائية لك فقط). الأفضل أن تبني نسخة مستقلة للقالب.",
    noInvites: "لا توجد دعوات بُنيت بالمنشئ بعد.",
    makeTemplate: "تحويل إلى قالب",
    editFields: "تعديل الحقول",
    removeTemplate: "إلغاء القالب",
    previewMarked: "معاينة بعلامة مائية",
    chooseFields: "الحقول التي يحق للزبون تعديلها",
    catalogError: "تعذّر تحميل قائمة الحقول. أعد تحميل الصفحة وحاول مرة أخرى.",
    safeCopy: "نسخة آمنة (بيانات افتراضية)",
    safeCopyAsk: "ستُنشأ نسخة جديدة من هذه الدعوة بأسماء وأماكن وأرقام افتراضية موحّدة وبلا صور الزبون، وتبقى الدعوة الأصلية كما هي. إن كانت قالباً تنتقل علامة القالب إلى النسخة الآمنة. تذكّر أن ترفع صورة بطاقة جديدة لها. المتابعة؟",
    safeCopyDone: "تم إنشاء النسخة الآمنة. راجعها ثم حدّد اسمها وصورة بطاقتها.",
    selectAll: "تحديد الكل",
    selectNone: "إلغاء الكل",
    nameTitle: "اسم القالب كما يظهر في الموقع الرئيسي",
    namePlaceholder: "مثال: ورد ذهبي",
    coverTitle: "صورة بطاقة القالب (تظهر للزبائن في الكتالوج)",
    coverHint: "يفضّل لقطة عمودية جميلة من الدعوة (JPG أو PNG أو WebP).",
    coverUpload: "رفع صورة",
    coverUploading: "جاري الرفع…",
    coverRemove: "إزالة",
    saveTemplate: "حفظ القالب",
    cancel: "إلغاء",
    saved: "تم الحفظ",
    trialTitle: "جرّب كأنك زبون",
    trialHint: "تفتح صفحة الزبائن نفسها (/private-studio) وتمر بالخطوات نفسها: اختيار القالب، تعبئة الحقول، المعاينة، ثم الدفع.",
    trialOpen: "افتح تجربة الزبون",
    copiesTitle: "نسخ التجربة غير المدفوعة",
    copiesHint: "كل نسخة يبدأها زبون (أو أنت في التجربة) من قالب ولم تُدفع بعد. لا تظهر في قائمة الدعوات الخاصة. حذفها لا يمس القوالب ولا النسخ المدفوعة ولا أي دعوة أخرى.",
    copiesCount: (n: number) => `عدد النسخ غير المدفوعة: ${n}`,
    copiesDelete: "حذف نسخ التجربة غير المدفوعة",
    copiesConfirm: (n: number) => `حذف ${n} نسخة غير مدفوعة نهائياً؟`,
    copiesDone: (n: number) => `تم حذف ${n} نسخة`,
    errorGeneric: "حدث خطأ، حاول مرة أخرى.",
  },
  en: {
    title: "Private invite templates (trial)",
    intro:
      "Turn an invitation built in the builder into a template and choose the only fields a customer can edit. Try it yourself as a customer before making it available.",
    switchTitle: "Available to customers",
    switchOff: "Off: customers see nothing and cannot call the service.",
    switchOn: "On: customers can open /private-studio and design their invitations.",
    switchConfirm: "Make the service available to customers now? Make sure you tried it end to end first.",
    templatesTitle: "Templates",
    templatesWarn:
      "An invitation turned into a template is no longer open publicly (only you see it, watermarked). Best to build a separate copy for the template.",
    noInvites: "No builder-made invitations yet.",
    makeTemplate: "Make template",
    editFields: "Edit fields",
    removeTemplate: "Remove template",
    previewMarked: "Watermarked preview",
    chooseFields: "Fields the customer may edit",
    catalogError: "Could not load the field list. Reload the page and try again.",
    safeCopy: "Safe copy (sample data)",
    safeCopyAsk: "A new copy of this invitation is created with the same sample names, places and numbers and without the customer's pictures. The original stays as it is. If it is a template, the template flag moves to the safe copy. Remember to upload a new card picture for it. Continue?",
    safeCopyDone: "The safe copy was created. Review it, then set its name and card picture.",
    selectAll: "Select all",
    selectNone: "Clear all",
    nameTitle: "Template name shown on the home page",
    namePlaceholder: "e.g. Golden rose",
    coverTitle: "Template card picture (shown to customers in the catalog)",
    coverHint: "A good vertical shot of the invitation works best (JPG, PNG or WebP).",
    coverUpload: "Upload picture",
    coverUploading: "Uploading…",
    coverRemove: "Remove",
    saveTemplate: "Save template",
    cancel: "Cancel",
    saved: "Saved",
    trialTitle: "Try it as a customer",
    trialHint: "Opens the customers' own page (/private-studio) with the same steps: pick a template, fill the fields, preview, pay.",
    trialOpen: "Open the customer experience",
    copiesTitle: "Unpaid trial copies",
    copiesHint: "Every copy a customer (or you, while testing) started from a template and has not paid for. They are not listed under private invitations. Deleting them never touches templates, paid copies or any other invitation.",
    copiesCount: (n: number) => `Unpaid copies: ${n}`,
    copiesDelete: "Delete unpaid trial copies",
    copiesConfirm: (n: number) => `Permanently delete ${n} unpaid copies?`,
    copiesDone: (n: number) => `Deleted ${n} copies`,
    errorGeneric: "Something went wrong, please try again.",
  },
};

// Change requests customers send from the studio's advanced settings (the admin is also mailed about each one).
function RequestsSection({ language }: { language: "ar" | "en" }) {
  const ar = language === "ar";
  const [rows, setRows] = useState<PrivateTemplateRequestDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      setRows(await listPrivateTemplateRequests());
      setFailed(false);
    } catch {
      setFailed(true);
      setRows([]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function toggle(r: PrivateTemplateRequestDto) {
    try {
      await setPrivateTemplateRequestStatus(r.id, r.status === "done" ? "new" : "done");
      await load();
    } catch {
      setFailed(true);
    }
  }
  const open = rows?.filter((r) => r.status === "new").length ?? 0;
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground">
        {ar ? "طلبات التعديل من الزبائن" : "Customer change requests"}
        {open > 0 && <span className="ms-2 rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{open}</span>}
      </h2>
      {failed && <p className="text-xs text-red-600">{ar ? "تعذّر تحميل الطلبات." : "Could not load the requests."}</p>}
      {rows === null && <LoaderIcon className="size-4 animate-spin text-muted-foreground" />}
      {rows && rows.length === 0 && !failed && (
        <p className="text-xs text-muted-foreground">{ar ? "لا توجد طلبات." : "No requests yet."}</p>
      )}
      <div className="space-y-2">
        {rows?.map((r) => (
          <div key={r.id} className={`space-y-2 rounded-xl border p-3 ${r.status === "new" ? "border-[#C8A24A] bg-[#C8A24A]/5" : "border-border"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {r.ownerName || r.ownerEmail || "—"}
                {r.ownerEmail && r.ownerName ? ` · ${r.ownerEmail}` : ""} · {new Date(r.createdAt).toLocaleString(ar ? "ar" : "en")}
              </span>
              <a href={`/invites/p/${r.inviteSlug}`} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
                {r.inviteTitle || r.inviteSlug}
              </a>
            </div>
            <p className="whitespace-pre-wrap text-sm text-foreground">{r.message}</p>
            <button
              type="button"
              onClick={() => void toggle(r)}
              className="rounded-xl border border-border px-3 py-1 text-xs font-medium hover:border-[#C8A24A]"
            >
              {r.status === "done" ? (ar ? "إعادة فتح" : "Reopen") : ar ? "تم التنفيذ" : "Mark done"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AdminPrivateTemplatesPage() {
  const { language } = useLanguage();
  const t = COPY[language];
  const [publicEnabled, setPublicEnabled] = useState<boolean | null>(null);
  const [invites, setInvites] = useState<PrivateInviteDto[] | null>(null);
  const [catalog, setCatalog] = useState<TemplateFieldCatalogItem[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [copies, setCopies] = useState<number | null>(null);
  const [copiesMsg, setCopiesMsg] = useState<string | null>(null);
  const [cover, setCover] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [coverUploading, setCoverUploading] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      setInvites(await listPrivateInvites());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
      setInvites([]);
    }
  }, [t.errorGeneric]);

  useEffect(() => {
    void countPrivateTemplateCopies().then((r) => setCopies(r.count)).catch(() => setCopies(null));
    void getPrivateTemplatesSettings().then((s) => setPublicEnabled(s.publicEnabled)).catch(() => setPublicEnabled(false));
    void reload();
  }, [reload]);

  async function toggleSwitch() {
    if (publicEnabled === null) return;
    if (!publicEnabled && !window.confirm(t.switchConfirm)) return;
    try {
      const next = await setPrivateTemplatesPublic(!publicEnabled);
      setPublicEnabled(next.publicEnabled);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
    }
  }

  // The fields offered depend on the invitation's look (royal / ivory / swans / classic draw their text from
  // different places), so the list is requested per invitation.
  function startEditing(invite: PrivateInviteDto) {
    setEditing(invite.slug);
    setCatalog([]);
    setCatalogError(false);
    setCover(invite.templateCoverUrl ?? "");
    setTemplateName(invite.templateName ?? "");
    getTemplateFieldCatalog(invite.slug)
      .then((fields) => {
        setCatalog(fields);
        // Fields saved earlier that this look does not draw are dropped from the selection.
        const offered = new Set(fields.map((f) => f.path));
        setSelected(new Set((invite.editableFields ?? []).filter((path) => offered.has(path))));
      })
      .catch(() => setCatalogError(true));
  }

  async function uploadCover(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setCoverUploading(true);
    setError(null);
    try {
      const { url } = await uploadPrivateInviteMedia(file);
      setCover(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
    } finally {
      setCoverUploading(false);
    }
  }

  async function saveTemplate(slug: string, isTemplate: boolean) {
    setError(null);
    try {
      await markPrivateTemplate(slug, isTemplate, isTemplate ? [...selected] : [], isTemplate ? cover : "", isTemplate ? templateName : "");
      setEditing(null);
      setSavedSlug(slug);
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
    }
  }

  async function makeSafeCopy(slug: string) {
    if (!window.confirm(t.safeCopyAsk)) return;
    setError(null);
    try {
      const { slug: created } = await createSafeTemplateCopy(slug);
      setSavedSlug(created);
      await reload();
      window.alert(t.safeCopyDone);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
    }
  }

  async function previewMarked(slug: string) {
    try {
      const { url } = await createPrivatePreviewLink(slug);
      window.open(url, "_blank", "noopener");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errorGeneric);
    }
  }

  // Copies customers (or the admin trial) started are not templates and are not listed here.
  const builderInvites = (invites ?? []).filter((i) => !i.sourceTemplateSlug);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{t.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>
      </div>
      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <section className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{t.switchTitle}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{publicEnabled ? t.switchOn : t.switchOff}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={publicEnabled === true}
          disabled={publicEnabled === null}
          onClick={() => void toggleSwitch()}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${publicEnabled ? "bg-[#C8A24A]" : "bg-border"}`}
        >
          <span
            className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${publicEnabled ? "start-[1.4rem]" : "start-0.5"}`}
          />
        </button>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.templatesTitle}</h2>
        <p className="text-xs text-muted-foreground">{t.templatesWarn}</p>
        {invites === null && <LoaderIcon className="size-5 animate-spin text-muted-foreground" />}
        {invites !== null && builderInvites.length === 0 && <p className="text-sm text-muted-foreground">{t.noInvites}</p>}

        {builderInvites.map((invite) => (
          <div key={invite.slug} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{invite.templateName || invite.title}</p>
                <p dir="ltr" className="text-xs text-muted-foreground">
                  {invite.slug}
                  {invite.isCustomerTemplate ? ` · ${(invite.editableFields ?? []).length} fields` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {savedSlug === invite.slug && <CheckIcon className="size-4 text-green-600" aria-label={t.saved} />}
                {invite.isCustomerTemplate && (
                  <button
                    type="button"
                    onClick={() => void previewMarked(invite.slug)}
                    className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium hover:border-[#C8A24A]"
                  >
                    {t.previewMarked}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void makeSafeCopy(invite.slug)}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium hover:border-[#C8A24A]"
                >
                  {t.safeCopy}
                </button>
                <button
                  type="button"
                  onClick={() => startEditing(invite)}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium hover:border-[#C8A24A]"
                >
                  {invite.isCustomerTemplate ? t.editFields : t.makeTemplate}
                </button>
                {invite.isCustomerTemplate && (
                  <button
                    type="button"
                    onClick={() => void saveTemplate(invite.slug, false)}
                    className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-400"
                  >
                    {t.removeTemplate}
                  </button>
                )}
              </div>
            </div>

            {editing === invite.slug && (
              <div className="space-y-3 border-t border-border pt-3">
                <p className="text-xs font-medium text-muted-foreground">{t.chooseFields}</p>
                {catalog.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelected(new Set(catalog.map((f) => f.path)))}
                      className="rounded-xl bg-[#C8A24A] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      {t.selectAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(new Set())}
                      className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:border-[#C8A24A]"
                    >
                      {t.selectNone}
                    </button>
                  </div>
                )}
                {catalogError && <p className="text-xs text-red-600">{t.catalogError}</p>}
                {!catalogError && catalog.length === 0 && <LoaderIcon className="size-4 animate-spin text-muted-foreground" />}
                {[...new Set(catalog.map((f) => f.group))].map((group) => (
                  <div key={group} className="space-y-2">
                    <div className="flex items-center gap-3">
                      <p className="text-xs font-semibold text-foreground">{catalog.find((f) => f.group === group)?.groupLabel}</p>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected((prev) => {
                            const paths = catalog.filter((f) => f.group === group).map((f) => f.path);
                            const all = paths.every((p) => prev.has(p));
                            const next = new Set(prev);
                            for (const p of paths) {
                              if (all) next.delete(p);
                              else next.add(p);
                            }
                            return next;
                          })
                        }
                        className="rounded-lg border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-[#C8A24A] hover:text-foreground"
                      >
                        {t.selectAll} / {t.selectNone}
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {catalog
                        .filter((f) => f.group === group)
                        .map((field) => (
                          <label key={field.path} className="flex items-center gap-2 text-sm text-foreground">
                            <input
                              type="checkbox"
                              checked={selected.has(field.path)}
                              onChange={(e) =>
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(field.path);
                                  else next.delete(field.path);
                                  return next;
                                })
                              }
                            />
                            {field.label}
                          </label>
                        ))}
                    </div>
                  </div>
                ))}
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">{t.nameTitle}</p>
                  <input
                    value={templateName}
                    maxLength={120}
                    placeholder={t.namePlaceholder}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-[#C8A24A]"
                  />
                </div>
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">{t.coverTitle}</p>
                  <p className="text-xs text-muted-foreground">{t.coverHint}</p>
                  <div className="flex items-center gap-3">
                    {cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover} alt="" className="h-28 w-14 rounded-lg border border-border object-cover" />
                    )}
                    <input
                      ref={coverInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={uploadCover}
                    />
                    <button
                      type="button"
                      disabled={coverUploading}
                      onClick={() => coverInput.current?.click()}
                      className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium hover:border-[#C8A24A] disabled:opacity-60"
                    >
                      {coverUploading ? t.coverUploading : t.coverUpload}
                    </button>
                    {cover && (
                      <button type="button" onClick={() => setCover("")} className="text-xs text-muted-foreground hover:text-foreground">
                        {t.coverRemove}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={selected.size === 0}
                    onClick={() => void saveTemplate(invite.slug, true)}
                    className="rounded-xl bg-[#C8A24A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {t.saveTemplate}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="rounded-xl border border-border px-4 py-2 text-sm font-medium"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </section>

      <RequestsSection language={language} />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.copiesTitle}</h2>
        <p className="text-xs text-muted-foreground">{t.copiesHint}</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-foreground">{copies === null ? "…" : t.copiesCount(copies)}</span>
          <button
            type="button"
            disabled={!copies}
            onClick={async () => {
              if (!copies || !window.confirm(t.copiesConfirm(copies))) return;
              try {
                const { deleted } = await deletePrivateTemplateCopies();
                setCopies(0);
                setCopiesMsg(t.copiesDone(deleted));
              } catch {
                setCopiesMsg(t.errorGeneric);
              }
            }}
            className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-400 disabled:opacity-40"
          >
            {t.copiesDelete}
          </button>
          {copiesMsg && <span className="text-xs text-muted-foreground">{copiesMsg}</span>}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.trialTitle}</h2>
        <p className="text-xs text-muted-foreground">{t.trialHint}</p>
        <Link
          href="/private-studio"
          target="_blank"
          className="inline-flex items-center gap-2 rounded-xl bg-[#C8A24A] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          <ExternalLinkIcon className="size-4" />
          {t.trialOpen}
        </Link>
      </section>
    </div>
  );
}
