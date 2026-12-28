"use client";

import { ArrowRightIcon, EyeIcon, LoaderIcon } from "@/components/icons";
import type { PrivateTemplateCard } from "@/lib/services/privateTemplates.service";

// Same phone-frame card as the studio's catalog (components/templates/TemplateCard.tsx): dark phone frame with the
// template picture, name underneath, and "choose" / "preview" buttons.
export function PrivateTemplateCardView({
  template,
  starting,
  disabled,
  onSelect,
  onPreview,
  labels,
  elegant = false,
}: {
  template: PrivateTemplateCard;
  starting: boolean;
  disabled: boolean;
  onSelect: () => void;
  onPreview?: () => void;
  labels: { select: string; preview: string; starting: string };
  // calmer look used by the home-page slider and the new-templates catalog (the studio keeps the classic card)
  elegant?: boolean;
}) {
  if (elegant) {
    return (
      <div className="group flex flex-col">
        <div className="relative">
          <div className="relative rounded-[1.6rem] bg-gray-900 p-[2px]">
            <div className="relative aspect-[9/18] overflow-hidden rounded-[1.45rem] bg-background">
              {template.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={template.coverImage} alt={template.title} className="absolute inset-0 size-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-muted-foreground">
                  {template.title}
                </div>
              )}
            </div>
          </div>
        </div>
        <p className="mt-2 truncate text-center text-xs font-medium text-foreground">{template.title}</p>
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="flex items-center justify-center gap-1 rounded-full border border-border bg-background px-2.5 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted sm:text-xs"
            >
              <EyeIcon className="size-3.5" />
              {labels.preview}
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={onSelect}
            className="flex items-center justify-center gap-1 rounded-full bg-[#C8A24A] px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-[#B8923A] disabled:opacity-60 sm:text-xs"
          >
            {starting ? <LoaderIcon className="size-3.5 animate-spin" /> : null}
            {starting ? labels.starting : labels.select}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="group flex flex-col">
      <div className="relative mx-auto w-full">
        <div className="relative rounded-[2rem] bg-gray-900 p-[3px] shadow-lg">
          <div className="absolute top-[6px] left-1/2 z-10 h-3 w-16 -translate-x-1/2 rounded-full bg-gray-900" />
          <div className="relative aspect-[9/18] overflow-hidden rounded-[1.85rem] bg-background">
            {template.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={template.coverImage} alt={template.title} className="absolute inset-0 size-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-muted-foreground">
                {template.title}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-2 text-center">
        <p className="text-sm font-medium text-foreground transition-colors group-hover:text-[#C8A24A]">{template.title}</p>
      </div>

      <div className="mt-3 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <button
          type="button"
          disabled={disabled}
          onClick={onSelect}
          className="flex w-full items-center justify-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:opacity-60 sm:w-auto"
        >
          {starting ? <LoaderIcon className="size-3.5 animate-spin" /> : <ArrowRightIcon className="size-3.5" />}
          {starting ? labels.starting : labels.select}
        </button>
        {onPreview && (
          <button
            type="button"
            onClick={onPreview}
            className="flex w-full items-center justify-center gap-1 rounded-full bg-[#C8A24A] px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#B8923A] sm:w-auto"
          >
            <EyeIcon className="size-3.5" />
            {labels.preview}
          </button>
        )}
      </div>
    </div>
  );
}
