import { API_BASE_URL } from "@/lib/api/config";

// Same-origin relay used by a private invitation opened from a personal link (?g=<code>, see "ضيوفي"): it returns the
// highest number of guests for that link and the guest's own earlier answer. Never cached, so a changed answer shows at once.
const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;
const CODE = /^[A-Za-z0-9]{6,32}$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; code: string }> },
): Promise<Response> {
  const { slug, code } = await context.params;
  if (!SLUG.test(slug) || !CODE.test(code) || !API_BASE_URL) return new Response("Not found", { status: 404 });

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE_URL}/private-invites/${slug}/guest/${code}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return new Response("Upstream unreachable", { status: 502 });
  }
  if (!upstream.ok) return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });
  return new Response(await upstream.text(), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
