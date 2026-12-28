"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createPrivatePreviewLink,
  getPrivateTemplatesSettings,
  listPrivateTemplates,
  type PrivateTemplateCard,
} from "@/lib/services/privateTemplates.service";

export const NEW_TEMPLATES_COPY = {
  ar: {
    title: "قوالب جديدة 2027",
    subtitle: "عدّل القالب بنفسك مباشرة على المعاينة، ثم ادفع واحصل على رابط دعوتك.",
    select: "اختر هذا القالب",
    preview: "معاينة",
    starting: "جارٍ الفتح...",
    viewAll: "عرض الكل",
    swipeHint: "← اسحب لرؤية المزيد →",
    loading: "جارٍ التحميل...",
  },
  en: {
    title: "New templates 2027",
    subtitle: "Edit the template yourself right on the preview, then pay and get your invitation link.",
    select: "Choose this template",
    preview: "Preview",
    starting: "Opening...",
    viewAll: "View all",
    swipeHint: "← Swipe for more →",
    loading: "Loading...",
  },
};

// Templates are numbered N001, N002 … N011: order by that number (natural order), falling back to the slug/title.
function orderKey(t: PrivateTemplateCard) {
  const m = /N\s*0*(\d+)/i.exec(t.title) ?? /N\s*0*(\d+)/i.exec(t.slug);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}
function sortTemplates(list: PrivateTemplateCard[]) {
  return [...list].sort(
    (a, b) => orderKey(a) - orderKey(b) || a.title.localeCompare(b.title, undefined, { numeric: true })
  );
}

// Shared by the home-page slider and the dedicated catalog page. `templates` is null while loading and an empty
// list when the customer templates are switched off or none exist.
export function useNewTemplates() {
  const router = useRouter();
  const [templates, setTemplates] = useState<PrivateTemplateCard[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPrivateTemplatesSettings()
      .then((s) => (s.publicEnabled ? listPrivateTemplates() : []))
      .then((list) => {
        if (!cancelled) setTemplates(sortTemplates(list));
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function choose(slug: string) {
    setOpening(slug);
    // the private-studio page sends a visitor who is not signed in to the login page and brings them back
    router.push(`/private-studio?start=${encodeURIComponent(slug)}`);
  }

  // The window is opened first (a click handler may open one; after an await the browser would block it).
  function preview(slug: string) {
    const w = window.open("", "_blank");
    createPrivatePreviewLink(slug)
      .then(({ url }) => {
        if (w) w.location.href = url;
        else window.location.href = url;
      })
      .catch(() => w?.close());
  }

  return { templates, opening, choose, preview };
}
