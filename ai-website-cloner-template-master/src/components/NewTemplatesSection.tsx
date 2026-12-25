"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PrivateTemplateCardView } from "@/components/private-templates/PrivateTemplateCardView";
import { useLanguage } from "@/context/LanguageContext";
import {
  createPrivatePreviewLink,
  getPrivateTemplatesSettings,
  listPrivateTemplates,
  type PrivateTemplateCard,
} from "@/lib/services/privateTemplates.service";

const COPY = {
  ar: { title: "قوالب جديدة 2027", subtitle: "عدّل القالب بنفسك مباشرة على المعاينة، ثم ادفع واحصل على رابط دعوتك.", select: "اختر هذا القالب", preview: "معاينة", starting: "جارٍ الفتح..." },
  en: { title: "New templates 2027", subtitle: "Edit the template yourself right on the preview, then pay and get your invitation link.", select: "Choose this template", preview: "Preview", starting: "Opening..." },
};

// Home-page section for the customer templates. It only appears once an admin has switched the customer templates
// on ("available to customers") and at least one template exists; choosing one opens the live editor.
export function NewTemplatesSection() {
  const { language } = useLanguage();
  const t = COPY[language];
  const router = useRouter();
  const [templates, setTemplates] = useState<PrivateTemplateCard[]>([]);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPrivateTemplatesSettings()
      .then((s) => (s.publicEnabled ? listPrivateTemplates() : []))
      .then((list) => {
        if (!cancelled) setTemplates(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (templates.length === 0) return null;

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

  return (
    <section id="new-templates" className="overflow-hidden py-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{t.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
          {templates.map((tpl) => (
            <PrivateTemplateCardView
              key={tpl.slug}
              template={tpl}
              starting={opening === tpl.slug}
              disabled={opening !== null}
              onSelect={() => choose(tpl.slug)}
              onPreview={() => preview(tpl.slug)}
              labels={t}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
