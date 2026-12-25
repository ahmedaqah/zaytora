"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderIcon } from "@/components/icons";
import { PrivateTemplateStudio } from "@/components/private-templates/PrivateTemplateStudio";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getPrivateTemplatesSettings } from "@/lib/services/privateTemplates.service";

const COPY = {
  ar: { unavailable: "هذه الخدمة غير متاحة حالياً.", title: "صمّم دعوتك الخاصة" },
  en: { unavailable: "This service is not available right now.", title: "Design your private invitation" },
};

export function PrivateStudioView() {
  const { language } = useLanguage();
  const t = COPY[language];
  const { user, loading } = useAuth();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const router = useRouter();
  // ?start=<template slug>: the visitor chose a template on the home page.
  const [startSlug, setStartSlug] = useState<string | undefined>(undefined);
  // ?open=<slug>: the customer's own invitation (the edit button in the dashboard)
  const [openSlug, setOpenSlug] = useState<string | undefined>(undefined);
  const [paramsRead, setParamsRead] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("start");
    const o = q.get("open");
    /* eslint-disable react-hooks/set-state-in-effect */
    if (s) setStartSlug(s);
    if (o) setOpenSlug(o);
    setParamsRead(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!loading && !user && (startSlug || openSlug)) {
      const back = startSlug ? `/private-studio?start=${startSlug}` : `/private-studio?open=${openSlug}`;
      router.replace(`/login?returnUrl=${encodeURIComponent(back)}`);
    }
  }, [loading, user, startSlug, openSlug, router]);

  useEffect(() => {
    getPrivateTemplatesSettings()
      .then((s) => setEnabled(s.publicEnabled))
      .catch(() => setEnabled(false));
  }, []);

  if (loading || enabled === null || !paramsRead) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoaderIcon className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Admins can always open it (same as the API); everyone else only once the switch is on.
  if (!enabled && user?.isAdmin !== true) {
    return <p className="mx-auto max-w-xl px-4 py-24 text-center text-sm text-muted-foreground">{t.unavailable}</p>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-foreground">{t.title}</h1>
      <PrivateTemplateStudio startSlug={startSlug} openSlug={openSlug} />
    </div>
  );
}
