"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PrivateTemplateCardView } from "@/components/private-templates/PrivateTemplateCardView";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { useLanguage } from "@/context/LanguageContext";
import { NEW_TEMPLATES_COPY, useNewTemplates } from "@/components/useNewTemplates";

// Home-page slider for the customer templates. It only appears once an admin has switched the customer templates
// on and at least one exists. It never moves by itself: touch-swipe / drag on phones, arrow buttons on desktop.
export function NewTemplatesSection() {
  const { language } = useLanguage();
  const t = NEW_TEMPLATES_COPY[language];
  const { templates, opening, choose, preview } = useNewTemplates();
  const trackRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const sl = el.scrollLeft;
    // in right-to-left pages scrollLeft runs from 0 down to -max
    const rtl = getComputedStyle(el).direction === "rtl";
    setCanLeft(rtl ? sl > -max + 4 : sl > 4);
    setCanRight(rtl ? sl < -4 : sl < max - 4);
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [templates, update]);

  // desktop mouse drag (touch already scrolls natively)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const el = trackRef.current;
    if (!el) return;
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const el = trackRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5) d.moved = true;
    if (d.moved) {
      el.style.scrollSnapType = "none";
      el.scrollLeft = d.left - dx;
    }
  }
  function endDrag() {
    const el = trackRef.current;
    if (drag.current?.moved && el) {
      el.style.scrollSnapType = "";
    }
    // keep `moved` readable for the click that follows the drag, then clear
    const d = drag.current;
    if (d) setTimeout(() => { if (drag.current === d) drag.current = null; }, 0);
  }

  function scrollByPage(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }

  if (!templates || templates.length === 0) return null;

  return (
    <section id="new-templates" className="overflow-hidden py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{t.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t.subtitle}</p>
          </div>
          <Link href="/templates/new-2027" className="shrink-0 text-sm font-medium text-gold hover:underline">
            {t.viewAll}
          </Link>
        </div>

        {templates.length > 3 && (
          <p className="mb-2 text-center text-xs text-muted-foreground md:hidden">{t.swipeHint}</p>
        )}

        <div className="relative">
          {canLeft && (
            <span
              aria-hidden
              className="pointer-events-none absolute left-0 top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900/60 text-white md:hidden"
            >
              <ChevronLeftIcon className="size-4" />
            </span>
          )}
          {canRight && (
            <span
              aria-hidden
              className="pointer-events-none absolute right-0 top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900/60 text-white md:hidden"
            >
              <ChevronRightIcon className="size-4" />
            </span>
          )}
          {canLeft && (
            <button
              type="button"
              aria-label="←"
              onClick={() => scrollByPage(-1)}
              className="absolute left-0 top-1/2 z-10 hidden size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background shadow-md hover:bg-muted md:flex"
            >
              <ChevronLeftIcon className="size-5" />
            </button>
          )}
          {canRight && (
            <button
              type="button"
              aria-label="→"
              onClick={() => scrollByPage(1)}
              className="absolute right-0 top-1/2 z-10 hidden size-10 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background shadow-md hover:bg-muted md:flex"
            >
              <ChevronRightIcon className="size-5" />
            </button>
          )}
          <div
            ref={trackRef}
            onScroll={update}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onDragStart={(e) => e.preventDefault()}
            className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-4 sm:gap-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {templates.map((tpl) => (
              <div
                key={tpl.slug}
                className={`shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[19%] ${
                  templates.length > 3 ? "w-[calc((100%-1rem)/3.2)]" : "w-[calc((100%-1rem)/3)]"
                }`}
              >
                <PrivateTemplateCardView
                  template={tpl}
                  starting={opening === tpl.slug}
                  disabled={opening !== null}
                  onSelect={() => choose(tpl.slug)}
                  onPreview={() => preview(tpl.slug)}
                  labels={t}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
