import type { Metadata } from "next";
import { PrivateStudioView } from "./PrivateStudioView";

// Not linked from anywhere on the site and kept out of search. Until an admin turns the "available to customers"
// switch on, the API answers 404 to everyone but admins, and this page then just says the service is unavailable.
export const metadata: Metadata = {
  title: "تصميم دعوة خاصة | ZAYTORA",
  robots: { index: false, follow: false },
};

export default function PrivateStudioPage() {
  return <PrivateStudioView />;
}
