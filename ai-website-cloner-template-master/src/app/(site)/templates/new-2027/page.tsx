import type { Metadata } from "next";
import { NewTemplatesPageView } from "./NewTemplatesPageView";

const title = "قوالب جديدة 2027 | ZAYTORA";
const description = "كتالوج القوالب الجديدة 2027: اختر قالبك، عدّله بنفسك مباشرة، ثم ادفع واحصل على رابط دعوتك.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
};

export default function NewTemplates2027Page() {
  return <NewTemplatesPageView />;
}
