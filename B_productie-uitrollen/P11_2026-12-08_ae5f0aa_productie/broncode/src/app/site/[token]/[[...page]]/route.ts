// Public PunchSite customer pages (no agency login): the test view of a build and the customer's yes or change request,
// and nothing else (owner 29 Nov 2026: no reward for reviews). The link token is the only key; only its hash is stored.
import { buildByToken, customerDecision } from "@/lib/punchsite-studio";
import { renderPage, simplePage, esc } from "@/lib/punchsite-render";
import { planRound } from "@/lib/punchsite-rounds";

export const runtime = "nodejs";
type Context = { params: Promise<{ token: string; page?: string[] }> };
const html = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'", "Referrer-Policy": "no-referrer" } });
const missing = () => html(simplePage("Link niet gevonden", "<p>Deze link bestaat niet (meer). Neem contact op met PunchSite via info@punchsite.be.</p>"), 404);

export async function GET(_request: Request, context: Context) {
  const { token, page = [] } = await context.params;
  const build = await buildByToken(token);
  if (!build?.site || !build.sector) return missing();
  const body = renderPage(build.site, build.sector, page[0] || "home", { kind: "preview", base: "/site/" + token, token, status: build.status, rounds: build.customer_rounds });
  return body ? html(body) : missing();
}

export async function POST(request: Request, context: Context) {
  const { token, page = [] } = await context.params;
  if (Number(request.headers.get("content-length")) > 8192) return html(simplePage("Te lang", "<p>Uw bericht is te lang.</p>"), 413);
  const form = await request.formData().catch(() => null);
  if (!form) return missing();
  try {
    if (page[0] === "akkoord") {
      const approved = form.get("besluit") === "akkoord";
      const build = await customerDecision(token, approved, String(form.get("note") || ""));
      if (!build) return missing();
      // Owner 30 Nov 2026: say exactly what happens next. Rounds 1 and 2 start at once; a further round after payment.
      const paid = !approved && !planRound(build.customer_rounds).included;
      return html(simplePage(approved ? "Bedankt voor uw akkoord" : "Bedankt, we passen het aan",
        approved ? "<p>We zetten uw website nu op uw domeinnaam. U krijgt een e-mail zodra ze online staat.</p>"
          : paid ? "<p>We hebben uw wensen genoteerd. Uw twee inbegrepen correctierondes zijn gebruikt; u krijgt een mail met de betaallink voor een extra ronde (EUR 9,99 excl. btw). Zodra die betaald is, gaan we aan de slag.</p>"
          : "<p>We hebben uw wensen genoteerd: " + esc(planRound(build.customer_rounds).label.toLowerCase()) + ". Uw websitebouwer past alles aan en u krijgt een mail met de nieuwe versie" + (build.extras.rush ? " binnen 1 werkdag" : " binnen 2 werkdagen") + ".</p>"));
    }
  } catch (error) {
    return html(simplePage("Dat lukte niet", "<p>" + esc(String((error as Error).message).replace(/^[A-Z_]+: /, "")) + "</p>"), 400);
  }
  return missing();
}
