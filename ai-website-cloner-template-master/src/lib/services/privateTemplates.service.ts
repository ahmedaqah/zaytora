import { apiClient, ApiError } from "@/lib/api/client";
import { API_BASE_URL } from "@/lib/api/config";

// Customer-designed private invitations: an admin marks an invitation as a template and picks the fields a customer
// may change; the customer starts a copy, edits only those fields, previews it watermarked and pays to unlock it.
// While the "available to customers" switch is off every call below answers 404 to non-admins.

export type TemplateFieldType =
  | "text"
  | "textarea"
  | "datetime"
  | "phone"
  | "url"
  | "image"
  | "audio"
  | "toggle" // a section switch: value "true" / "false"
  | "font" // a font id: built-in key or "cf:<id>" of an uploaded one
  | "color" // #rrggbb
  | "size" // font size in percent, 50-250
  | "schedule" // the programme: a JSON list [{time,title,detail}]
  | "notes"; // the notes: a JSON list [{text}]

export interface TemplateFieldCatalogItem {
  path: string;
  label: string;
  type: TemplateFieldType;
  // Heading the field is listed under (the server sends the Arabic label).
  group: string;
  groupLabel: string;
}

export interface PrivateTemplateCard {
  slug: string;
  title: string;
  coverImage?: string | null;
  name1?: string | null;
  name2?: string | null;
}

export interface PrivateTemplateField extends TemplateFieldCatalogItem {
  value: string;
}

export interface PrivateTemplateFontOption {
  value: string;
  label: string;
  uploaded: boolean;
}

export interface PrivateTemplateCopy {
  fontOptions: PrivateTemplateFontOption[];
  slug: string;
  title: string;
  paymentStatus: "paid" | "unpaid" | "pending";
  sourceTemplateSlug?: string | null;
  fields: PrivateTemplateField[];
}

export function getPrivateTemplatesSettings() {
  return apiClient.get<{ publicEnabled: boolean }>("/private-templates/settings");
}

// Admin
export function setPrivateTemplatesPublic(publicEnabled: boolean) {
  return apiClient.put<{ publicEnabled: boolean }>("/private-templates/settings", { publicEnabled });
}

// The fields an invitation's look actually draws (royal / ivory / swans / classic show their text from different places).
export function getTemplateFieldCatalog(slug: string) {
  return apiClient.get<TemplateFieldCatalogItem[]>(`/private-templates/catalog?slug=${encodeURIComponent(slug)}`);
}

// Admin — mark / unmark an invitation as a customer template and choose its editable fields.
export function markPrivateTemplate(slug: string, isTemplate: boolean, editableFields: string[], coverImageUrl: string, templateName = "") {
  return apiClient.put<void>(`/private-templates/admin/templates/${encodeURIComponent(slug)}`, {
    isTemplate,
    editableFields,
    coverImageUrl,
    templateName,
  });
}

// Admin — a copy of an invitation with the same sample names, places and numbers in every template (the original is untouched).
export function createSafeTemplateCopy(slug: string) {
  return apiClient.post<{ slug: string; wasTemplate: boolean }>(`/private-templates/admin/templates/${encodeURIComponent(slug)}/safe-copy`, {});
}

export function listPrivateTemplates() {
  return apiClient.get<PrivateTemplateCard[]>("/private-templates");
}

// Choosing the same template again continues the user's unpaid copy; fresh = true drops it and starts a clean one.
export function startPrivateTemplate(slug: string, fresh = false) {
  return apiClient.post<{ slug: string }>(`/private-templates/start/${encodeURIComponent(slug)}${fresh ? "?fresh=true" : ""}`, {});
}

// Admin: unpaid trial copies (never templates, paid copies or other invitations).
export function countPrivateTemplateCopies() {
  return apiClient.get<{ count: number }>("/private-templates/admin/copies");
}

export function deletePrivateTemplateCopies() {
  return apiClient.delete<{ deleted: number }>("/private-templates/admin/copies");
}

export function getPrivateTemplateCopy(slug: string) {
  return apiClient.get<PrivateTemplateCopy>(`/private-templates/mine/${encodeURIComponent(slug)}`);
}

export function savePrivateTemplateCopy(slug: string, values: Record<string, string>) {
  return apiClient.put<void>(`/private-templates/mine/${encodeURIComponent(slug)}`, { values }, { timeoutMs: 30_000 });
}

// A short-lived link to the watermarked page of a copy (or of a template, for an admin).
export function createPrivatePreviewLink(slug: string) {
  return apiClient.post<{ url: string }>(`/private-templates/preview-link/${encodeURIComponent(slug)}`, {});
}

// Admin trial only — marks a copy as paid, to see what the customer gets after paying.
export function simulatePrivateTemplatePayment(slug: string) {
  return apiClient.post<void>(`/private-templates/mine/${encodeURIComponent(slug)}/simulate-payment`, {});
}

// A customer's own photo / music for an image or audio field. Raw multipart fetch (apiClient always JSON-encodes).
export async function uploadPrivateTemplateMedia(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append("file", file);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/private-templates/media`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : "Network error uploading file", 0);
  }

  const payload = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(payload?.message ?? response.statusText, response.status, payload);
  }
  return payload as { url: string };
}

// A change the customer asks the admin to make ("طلب تعديل").
export interface PrivateTemplateRequestDto {
  id: string;
  inviteSlug: string;
  inviteTitle: string;
  message: string;
  status: "new" | "done";
  createdAt: string;
  handledAt?: string | null;
  ownerEmail?: string | null;
  ownerName?: string | null;
}

export function createPrivateTemplateRequest(slug: string, message: string) {
  return apiClient.post<PrivateTemplateRequestDto>("/private-templates/requests", { slug, message });
}

export function listMyPrivateTemplateRequests(slug: string) {
  return apiClient.get<PrivateTemplateRequestDto[]>(`/private-templates/requests/mine?slug=${encodeURIComponent(slug)}`);
}

export function listPrivateTemplateRequests() {
  return apiClient.get<PrivateTemplateRequestDto[]>("/private-templates/admin/requests");
}

export function setPrivateTemplateRequestStatus(id: string, status: "new" | "done") {
  return apiClient.put<void>(`/private-templates/admin/requests/${encodeURIComponent(id)}`, { status });
}
