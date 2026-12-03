"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckIcon, CopyIcon, LoaderIcon, PlusIcon, TrashIcon, XIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  createPrivateInviteGuestLink,
  deletePrivateInviteGuestLink,
  listPrivateInviteGuestLinks,
  type PrivateInviteGuestLinkDto,
} from "@/lib/services/privateInvites.service";

// "ضيوفي": the owner picks a number, gets a personal link that lets that guest (family) answer for up to that many
// people, copies it and sends it. Each link holds one answer.
const COPY = {
  ar: {
    title: "ضيوفي",
    hint: "اختر عدد المدعوين ثم أنشئ رابطاً وأرسله للضيف. لا يستطيع الضيف تأكيد أكثر من هذا العدد.",
    guests: "عدد المدعوين",
    note: "ملاحظة (اختيارية) مثل: عائلة أبو أحمد",
    create: "إنشاء رابط",
    copy: "نسخ",
    copied: "تم النسخ",
    pending: "لم يرد بعد",
    attending: "سيحضر",
    declined: "اعتذر",
    people: (n: number) => `${n} ${n === 1 ? "شخص" : "أشخاص"}`,
    upTo: (n: number) => `حتى ${n}`,
    empty: "لا توجد روابط بعد",
    close: "إغلاق",
    remove: "حذف الرابط",
    confirmRemove: "حذف هذا الرابط وردّ صاحبه؟",
    loadError: "تعذّر تحميل القائمة",
    createError: "تعذّر إنشاء الرابط",
    totals: (invited: number, confirmed: number, replied: number, total: number) =>
      `مدعوون ${invited} · مؤكَّد ${confirmed} · ردّوا ${replied} من ${total}`,
  },
  en: {
    title: "My guests",
    hint: "Pick how many people, create a link and send it to the guest. They cannot confirm more than that number.",
    guests: "Number of guests",
    note: "Note (optional), e.g. the Ahmad family",
    create: "Create link",
    copy: "Copy",
    copied: "Copied",
    pending: "No answer yet",
    attending: "Attending",
    declined: "Declined",
    people: (n: number) => `${n} ${n === 1 ? "person" : "people"}`,
    upTo: (n: number) => `up to ${n}`,
    empty: "No links yet",
    close: "Close",
    remove: "Delete link",
    confirmRemove: "Delete this link and its answer?",
    loadError: "Couldn't load the list",
    createError: "Couldn't create the link",
    totals: (invited: number, confirmed: number, replied: number, total: number) =>
      `Invited ${invited} · confirmed ${confirmed} · answered ${replied} of ${total}`,
  },
};

export function GuestLinksModal({
  slug,
  inviteUrl,
  language,
  onClose,
}: {
  slug: string | null;
  inviteUrl: string;
  language: "ar" | "en";
  onClose: () => void;
}) {
  const t = COPY[language];
  const [links, setLinks] = useState<PrivateInviteGuestLinkDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(2);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async (s: string) => {
    setLoading(true);
    setError(null);
    try {
      setLinks(await listPrivateInviteGuestLinks(s));
    } catch {
      setError(t.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    if (slug) void load(slug);
  }, [slug, load]);

  function linkUrl(l: PrivateInviteGuestLinkDto) {
    const base = inviteUrl.split("?")[0];
    return `${base}?g=${l.code}`;
  }

  async function create() {
    if (!slug || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createPrivateInviteGuestLink(slug, count, note);
      setLinks((current) => [...current, created]);
      setNote("");
      try {
        await navigator.clipboard.writeText(linkUrl(created));
        setCopiedId(created.id);
        setTimeout(() => setCopiedId((id) => (id === created.id ? null : id)), 2000);
      } catch {
        // clipboard blocked: the copy button on the row still works
      }
    } catch {
      setError(t.createError);
    } finally {
      setBusy(false);
    }
  }

  async function copy(l: PrivateInviteGuestLinkDto) {
    try {
      await navigator.clipboard.writeText(linkUrl(l));
      setCopiedId(l.id);
      setTimeout(() => setCopiedId((id) => (id === l.id ? null : id)), 2000);
    } catch {
      // clipboard blocked
    }
  }

  async function remove(l: PrivateInviteGuestLinkDto) {
    if (!slug || !window.confirm(t.confirmRemove)) return;
    const previous = links;
    setLinks((current) => current.filter((x) => x.id !== l.id));
    try {
      await deletePrivateInviteGuestLink(slug, l.id);
    } catch {
      setLinks(previous);
    }
  }

  const invited = links.reduce((sum, l) => sum + l.maxGuests, 0);
  const confirmed = links.reduce((sum, l) => sum + (l.status === "attending" ? (l.guestCount ?? 1) : 0), 0);
  const replied = links.filter((l) => l.status !== "pending").length;

  return (
    <AnimatePresence>
      {slug && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:px-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">{t.title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background/10 hover:text-foreground"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="shrink-0 space-y-3 px-5 pt-4">
              <p className="text-xs text-muted-foreground">{t.hint}</p>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-muted-foreground">
                  {t.guests}
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={count}
                    onChange={(e) => setCount(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 1)))}
                    className="mt-1 block w-20 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="min-w-0 flex-1 text-xs text-muted-foreground">
                  <span className="sr-only">{t.note}</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.note}
                    className="block w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <button
                  type="button"
                  onClick={create}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gold/90 disabled:opacity-60"
                >
                  {busy ? <LoaderIcon className="size-4 animate-spin" /> : <PlusIcon className="size-4" />}
                  {t.create}
                </button>
              </div>
              {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}
              {links.length > 0 && (
                <p className="rounded-xl bg-background/5 px-3 py-2 text-xs font-medium text-foreground">
                  {t.totals(invited, confirmed, replied, links.length)}
                </p>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {loading && (
                <div className="flex items-center justify-center py-10 text-muted-foreground">
                  <LoaderIcon className="size-6 animate-spin" />
                </div>
              )}
              {!loading && links.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{t.empty}</p>}
              {!loading && links.length > 0 && (
                <div className="space-y-2">
                  {links.map((l) => (
                    <div key={l.id} className="rounded-2xl bg-background/5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {l.guestName || l.note || t.people(l.maxGuests)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {t.upTo(l.maxGuests)}
                            {l.guestName && l.note ? ` · ${l.note}` : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                            l.status === "attending" && "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
                            l.status === "declined" && "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400",
                            l.status === "pending" && "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
                          )}
                        >
                          {l.status === "attending"
                            ? `${t.attending} (${l.guestCount ?? 1})`
                            : l.status === "declined"
                              ? t.declined
                              : t.pending}
                        </span>
                      </div>
                      {l.message && <p className="mt-2 text-xs text-muted-foreground">{l.message}</p>}
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copy(l)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-gold"
                        >
                          {copiedId === l.id ? <CheckIcon className="size-3.5 text-gold" /> : <CopyIcon className="size-3.5" />}
                          {copiedId === l.id ? t.copied : t.copy}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(l)}
                          aria-label={t.remove}
                          title={t.remove}
                          className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
