import type { Metadata } from "next";
import { Suspense } from "react";
import { LoaderIcon } from "@/components/icons";
import { ClaimInvitationView } from "./ClaimInvitationView";

// The same link is sent for studio and private invitations (?kind=private), usually on
// Instagram/WhatsApp. A page-level openGraph replaces the site-wide one entirely, so the
// preview image has to be repeated here or the link unfurls without a picture.
export const metadata: Metadata = {
  title: "استلام دعوة | ZAYTORA",
  openGraph: {
    type: "website",
    siteName: "ZAYTORA | زيتورا",
    title: "استلم دعوتك الرقمية | ZAYTORA",
    description: "اضغط لاستلام دعوتك الرقمية وإضافتها إلى حسابك.",
    locale: "ar_AR",
    images: [{ url: "/seo/og-image.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "ZAYTORA | زيتورا" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "استلم دعوتك الرقمية | ZAYTORA",
    description: "اضغط لاستلام دعوتك الرقمية وإضافتها إلى حسابك.",
    images: ["/seo/og-image.jpg"],
  },
};

export default function ClaimInvitationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          <LoaderIcon className="size-6 animate-spin" />
        </div>
      }
    >
      <ClaimInvitationView />
    </Suspense>
  );
}
