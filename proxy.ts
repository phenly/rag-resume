import { NextResponse, type NextRequest } from "next/server";
import { checkInvite, INVITE_COOKIE, INVITE_HEADER, INVITE_ID_HEADER } from "@/lib/invite";

/**
 * Invite gate for deployed copies. With INVITE_TOKENS and INVITE_SECRET unset (local dev) every request passes.
 * Signed invites (scripts/invite.ts) need no redeploy; fixed INVITE_TOKENS do.
 *
 * A visitor opens /?invite=<token>; a valid token is saved in an httpOnly cookie and stays in the address bar,
 * so a copied URL still works. Without a valid invite the site runs as a preview: pages and the photo load as
 * usual, /api/ask is told (via INVITE_HEADER) to answer with how to get an invite instead of asking the model,
 * and every other API returns a plain-text 404. The proxy never reads the corpus.
 */
const PREVIEW_APIS = new Set(["/api/photo"]);

export function proxy(request: NextRequest) {
  const result = checkInvite({
    queryToken: request.nextUrl.searchParams.get("invite"),
    cookieToken: request.cookies.get(INVITE_COOKIE)?.value ?? null,
    configured: process.env.INVITE_TOKENS,
    secret: process.env.INVITE_SECRET,
    revoked: process.env.INVITE_REVOKED,
  });
  const invited = result.kind !== "deny";
  const path = request.nextUrl.pathname;

  let response: NextResponse;
  if (path === "/" || path === "/api/ask") {
    // Always overwrite the header so a browser can't claim an invite it doesn't have.
    const headers = new Headers(request.headers);
    headers.set(INVITE_HEADER, invited ? "ok" : "none");
    if (result.kind !== "deny" && result.inviteId !== undefined) headers.set(INVITE_ID_HEADER, result.inviteId);
    else headers.delete(INVITE_ID_HEADER);
    response = NextResponse.next({ request: { headers } });
  } else if (!invited && (path === "/api" || path.startsWith("/api/")) && !PREVIEW_APIS.has(path)) {
    return new NextResponse("Not found.", { status: 404, headers: { "content-type": "text/plain" } });
  } else {
    response = NextResponse.next();
  }
  if (result.kind === "set-cookie") {
    response.cookies.set(INVITE_COOKIE, result.token, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
  }
  // The preview is public; keep it out of search results.
  response.headers.set("x-robots-tag", "noindex");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
