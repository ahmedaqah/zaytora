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

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("start");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (s) setStartSlug(s);
  }, []);

  useEffect(() => {
    if (!loading && !user && startSlug) {
      router.replace(`/login?returnUrl=${encodeURIComponent(`/private-studio?start=${startSlug}`)}`);
    }
  }, [loading, user, startSlug, router]);

  useEffect(() => {
    getPrivateTemplatesSettings()
      .then((s) => setEnabled(s.publicEnabled))
      .catch(() => setEnabled(false));
  }, []);

  if (loading || enabled === null) {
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
      <PrivateTemplateStudio startSlug={startSlug} />
    </div>
  );
}
