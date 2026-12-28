"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PrivateTemplateCardView } from "@/components/private-templates/PrivateTemplateCardView";
import { useLanguage } from "@/context/LanguageContext";
import { NEW_TEMPLATES_COPY, useNewTemplates } from "@/components/useNewTemplates";

// Dedicated catalog of the new customer templates. The list loads by itself; when the templates are switched off
// (or there are none) the visitor goes back to the home page.
export function NewTemplatesPageView() {
  const { language } = useLanguage();
  const t = NEW_TEMPLATES_COPY[language];
  const router = useRouter();
  const { templates, opening, choose, preview } = useNewTemplates();

  useEffect(() => {
    if (templates && templates.length === 0) router.replace("/");
  }, [templates, router]);

  return (
    <div className="min-h-screen bg-background pt-28 pb-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">{t.title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        {!templates ? (
          <p className="text-center text-sm text-muted-foreground">{t.loading}</p>
        ) : (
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
                elegant
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
