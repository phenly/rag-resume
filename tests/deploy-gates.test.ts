import { afterEach, describe, expect, it, vi } from "vitest";
import { checkInvite, signInvite } from "@/lib/invite";
import { allowedHostnames, guardLocalRequest } from "@/lib/request-guard";

describe("checkInvite", () => {
  const configured = "abc, def";

  it("passes everything when no tokens are configured", () => {
    expect(checkInvite({ queryToken: null, cookieToken: null, configured: undefined })).toEqual({ kind: "pass" });
    expect(checkInvite({ queryToken: null, cookieToken: null, configured: " , " })).toEqual({ kind: "pass" });
  });

  it("moves a valid query token into the cookie", () => {
    expect(checkInvite({ queryToken: "def", cookieToken: null, configured })).toEqual({
      kind: "set-cookie",
      token: "def",
      inviteId: "fixed-cb8379ac2098",
    });
  });

  it("falls back to a valid cookie when the link token is wrong", () => {
    expect(checkInvite({ queryToken: "nope", cookieToken: "abc", configured })).toEqual({ kind: "pass", inviteId: "fixed-ba7816bf8f01" });
    expect(checkInvite({ queryToken: "nope", cookieToken: null, configured })).toEqual({ kind: "deny" });
  });

  it("passes a valid cookie and denies a missing or revoked one", () => {
    expect(checkInvite({ queryToken: null, cookieToken: "abc", configured })).toEqual({ kind: "pass", inviteId: "fixed-ba7816bf8f01" });
    expect(checkInvite({ queryToken: null, cookieToken: null, configured })).toEqual({ kind: "deny" });
    expect(checkInvite({ queryToken: null, cookieToken: "old", configured })).toEqual({ kind: "deny" });
  });
});

describe("signed invites", () => {
  const secret = "s".repeat(64);
  const other = "t".repeat(64);
  const signed = signInvite(secret, "pat");

  it("accepts a signed invite with only a secret configured, as query and as cookie", () => {
    expect(signed).toMatch(/^pat\.[0-9a-f]{24}$/);
    expect(checkInvite({ queryToken: signed, cookieToken: null, configured: undefined, secret })).toEqual({
      kind: "set-cookie",
      token: signed,
      inviteId: "pat",
    });
    expect(checkInvite({ queryToken: null, cookieToken: signed, configured: undefined, secret })).toEqual({
      kind: "pass",
      inviteId: "pat",
    });
  });

  it("keeps fixed tokens working beside signed invites", () => {
    expect(checkInvite({ queryToken: null, cookieToken: "abc", configured: "abc", secret })).toEqual({ kind: "pass", inviteId: "fixed-ba7816bf8f01" });
    expect(checkInvite({ queryToken: null, cookieToken: signed, configured: "abc", secret })).toEqual({ kind: "pass", inviteId: "pat" });
  });

  it("denies a forged, renamed, other-secret or malformed invite", () => {
    const sig = signed.split(".")[1];
    for (const token of [
      `pat.${"0".repeat(24)}`,
      `sam.${sig}`,
      signInvite(other, "pat"),
      `pat.${sig.toUpperCase()}`,
      `pat.${sig}0`,
      "pat",
      `.${sig}`,
    ]) {
      expect(checkInvite({ queryToken: null, cookieToken: token, configured: undefined, secret })).toEqual({
        kind: "deny",
      });
    }
  });

  it("denies a revoked name, case-insensitively, without affecting others", () => {
    const revoked = " Pat , other";
    expect(checkInvite({ queryToken: null, cookieToken: signed, configured: undefined, secret, revoked })).toEqual({
      kind: "deny",
    });
    const sam = signInvite(secret, "sam");
    expect(checkInvite({ queryToken: null, cookieToken: sam, configured: undefined, secret, revoked })).toEqual({
      kind: "pass",
      inviteId: "sam",
    });
  });

  it("ignores signed-looking tokens when no secret is set", () => {
    expect(checkInvite({ queryToken: null, cookieToken: signed, configured: "abc" })).toEqual({ kind: "deny" });
  });

  it("refuses short secrets and bad names", () => {
    expect(() => signInvite("short", "pat")).toThrow(/32 characters/);
    expect(() => signInvite(secret, "Pat")).toThrow(/lowercase/);
    expect(() => signInvite(secret, "a.b")).toThrow(/lowercase/);
    expect(() => signInvite(secret, "")).toThrow(/lowercase/);
  });
});

describe("ALLOWED_HOSTS", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("adds deployed hostnames to the loopback set", () => {
    expect(allowedHostnames({ ALLOWED_HOSTS: " Example.vercel.app ,," })).toEqual(
      new Set(["127.0.0.1", "localhost", "[::1]", "example.vercel.app"]),
    );
  });

  it("lets a listed host through and still blocks others", () => {
    vi.stubEnv("ALLOWED_HOSTS", "example.vercel.app");
    const ok = new Request("https://example.vercel.app/api/photo", {
      headers: { host: "example.vercel.app", origin: "https://example.vercel.app" },
    });
    expect(guardLocalRequest(ok)).toBeNull();
    const other = new Request("https://evil.test/api/photo", { headers: { host: "evil.test" } });
    expect(guardLocalRequest(other)?.status).toBe(403);
    const crossSite = new Request("https://example.vercel.app/api/photo", {
      headers: { host: "example.vercel.app", origin: "https://evil.test" },
    });
    expect(guardLocalRequest(crossSite)?.status).toBe(403);
  });
});

describe("proxy invite gate", () => {
  afterEach(() => vi.unstubAllEnvs());

  async function call(path: string, init: { method?: string; accept?: string; cookie?: string; claim?: string } = {}) {
    vi.stubEnv("INVITE_TOKENS", "abc");
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const headers: Record<string, string> = {};
    if (init.accept) headers.accept = init.accept;
    if (init.cookie) headers.cookie = init.cookie;
    if (init.claim) headers["x-cvai-invite"] = init.claim;
    return proxy(new NextRequest(`https://example.vercel.app${path}`, { method: init.method ?? "GET", headers }));
  }
  const passes = (res: Response) => res.headers.get("x-middleware-next") === "1";
  const inviteHeader = (res: Response) => res.headers.get("x-middleware-request-x-cvai-invite");

  it("serves pages, page data and the photo to visitors without an invite, marked noindex", async () => {
    for (const res of [
      await call("/", { accept: "text/html" }),
      await call("/about", { accept: "text/html" }),
      await call("/how-it-works", { accept: "text/x-component" }),
      await call("/api/photo"),
    ]) {
      expect(passes(res)).toBe(true);
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
    }
  });

  it("tells /api/ask whether the visitor is invited, overwriting any claim from the browser", async () => {
    expect(inviteHeader(await call("/api/ask", { method: "POST" }))).toBe("none");
    expect(inviteHeader(await call("/api/ask", { method: "POST", claim: "ok" }))).toBe("none");
    expect(inviteHeader(await call("/api/ask", { method: "POST", cookie: "invite=abc" }))).toBe("ok");
    expect(inviteHeader(await call("/api/ask?invite=abc", { method: "POST" }))).toBe("ok");
  });

  it("forwards the invite decision to the chat page, overwriting browser claims", async () => {
    expect(inviteHeader(await call("/", { claim: "ok" }))).toBe("none");
    expect(inviteHeader(await call("/", { claim: "none", cookie: "invite=abc" }))).toBe("ok");
    expect(inviteHeader(await call("/?invite=abc", { accept: "text/x-component" }))).toBe("ok");
  });

  it.each(["/", "/api/ask"])("forwards only the validated invite id on %s", async (path) => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const secret = "s".repeat(64);
    const signed = signInvite(secret, "sample");
    vi.stubEnv("INVITE_SECRET", secret);
    vi.stubEnv("INVITE_TOKENS", "abc");
    const id = (query: string, cookie = "") => proxy(new NextRequest(
      `https://example.test${path}${query}`,
      { headers: { cookie, "x-cvai-invite-id": "forged" } },
    )).headers.get("x-middleware-request-x-cvai-invite-id");
    expect(id("")).toBeNull();
    expect(id("?invite=invalid", "invite=abc")).toBe("fixed-ba7816bf8f01");
    expect(id(`?invite=${signed}`, "invite=abc")).toBe("sample");
    vi.stubEnv("INVITE_SECRET", "");
    vi.stubEnv("INVITE_TOKENS", "");
    expect(id(`?invite=${signed}`)).toBeNull();
  });

  it("keeps other APIs behind a plain-text 404 without an invite", async () => {
    for (const res of [await call("/api/version"), await call("/api", { accept: "text/html" })]) {
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type")).toBe("text/plain");
      expect(await res.text()).toBe("Not found.");
    }
    expect(passes(await call("/api/version", { cookie: "invite=abc" }))).toBe(true);
  });

  it("saves a valid link token in the cookie without redirecting, so the code stays in the address bar", async () => {
    const res = await call("/?invite=abc", { accept: "text/html" });
    expect(passes(res)).toBe(true);
    expect(res.cookies.get("invite")?.value).toBe("abc");
    const bad = await call("/?invite=nope", { accept: "text/html" });
    expect(passes(bad)).toBe(true);
    expect(bad.cookies.get("invite")).toBeUndefined();
  });
});
