"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LoaderIcon, TrashIcon, UserIcon, XIcon } from "@/components/icons";
import {
  deletePrivateInviteBookReservation,
  listPrivateInviteBookReservations,
  type BookReservationDto,
} from "@/lib/services/privateInvites.service";

const COPY = {
  ar: {
    title: "حجوزات الكتاب",
    totalCopies: "إجمالي النسخ المحجوزة",
    requests: (n: number) => `(${n} طلب)`,
    copies: (n: number) => `${n} ${n === 1 ? "نسخة" : "نسخ"}`,
    empty: "لا توجد حجوزات بعد",
    close: "إغلاق",
    remove: "حذف الطلب",
    loadError: "تعذّر تحميل الحجوزات",
  },
  en: {
    title: "Book reservations",
    totalCopies: "Total copies reserved",
    requests: (n: number) => `(${n} ${n === 1 ? "request" : "requests"})`,
    copies: (n: number) => `${n} ${n === 1 ? "copy" : "copies"}`,
    empty: "No reservations yet",
    close: "Close",
    remove: "Delete request",
    loadError: "Couldn't load reservations",
  },
};

function formatTimestamp(iso: string, language: "ar" | "en") {
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function BookReservationsModal({
  slug,
  language,
  onClose,
}: {
  slug: string | null;
  language: "ar" | "en";
  onClose: () => void;
}) {
  const t = COPY[language];
  const [rows, setRows] = useState<BookReservationDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(false);
    listPrivateInviteBookReservations(slug)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((err) => {
        console.error("[dashboard] failed to load book reservations:", err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function remove(id: string) {
    if (!slug) return;
    const previous = rows;
    setRows((current) => current.filter((r) => r.id !== id));
    try {
      await deletePrivateInviteBookReservation(slug, id);
    } catch (err) {
      console.error("[dashboard] failed to delete book reservation:", err);
      setRows(previous);
    }
  }

  const total = rows.reduce((sum, r) => sum + r.copies, 0);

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

            <div className="shrink-0 px-5 pt-4">
              <div className="rounded-2xl bg-emerald-100 p-4 text-center dark:bg-emerald-950/50">
                <p className="text-2xl font-semibold text-emerald-700 dark:text-emerald-400">{total}</p>
                <p className="mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400/80">
                  {t.totalCopies} {t.requests(rows.length)}
                </p>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {loading && (
                <div className="flex items-center justify-center py-10 text-muted-foreground">
                  <LoaderIcon className="size-6 animate-spin" />
                </div>
              )}
              {!loading && error && <p className="py-10 text-center text-sm text-rose-700 dark:text-rose-400">{t.loadError}</p>}
              {!loading && !error && rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t.empty}</p>}
              {!loading && !error && rows.length > 0 && (
                <div className="space-y-3">
                  {rows.map((row) => (
                    <div key={row.id} className="rounded-2xl bg-background/5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold/10 text-gold">
                            <UserIcon className="size-4" />
                          </span>
                          <div>
                            <p className="text-sm font-medium text-foreground">{row.guestName}</p>
                            <p className="text-[11px] text-muted-foreground">{formatTimestamp(row.createdAt, language)}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(row.id)}
                          aria-label={t.remove}
                          title={t.remove}
                          className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                          {t.copies(row.copies)}
                        </span>
                        {row.phone && (
                          <a href={`tel:${row.phone}`} dir="ltr" className="rounded-full bg-background/10 px-2.5 py-1 font-medium text-foreground">
                            {row.phone}
                          </a>
                        )}
                      </div>
                      {row.note && (
                        <p className="mt-3 rounded-xl bg-background/5 px-3 py-2 text-sm leading-relaxed text-body-foreground">{row.note}</p>
                      )}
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
