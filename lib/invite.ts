import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const INVITE_COOKIE = "invite";
/** Request header the proxy sets on chat and /api/ask: "ok" with a valid invite (or no gate), "none" without. */
export const INVITE_HEADER = "x-cvai-invite";

export const INVITE_ID_HEADER = "x-cvai-invite-id";

export type InviteResult =
  | { kind: "pass"; inviteId?: string }
  | { kind: "deny" }
  | { kind: "set-cookie"; token: string; inviteId: string };

export type InviteConfig = {
  /** INVITE_TOKENS: comma-separated fixed tokens. */
  configured: string | undefined;
  /** INVITE_SECRET: key for signed per-person invites, made locally with scripts/invite.ts. */
  secret?: string | undefined;
  /** INVITE_REVOKED: comma-separated names whose signed invites no longer work. */
  revoked?: string | undefined;
};

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const SIGNED = /^([a-z0-9][a-z0-9-]{0,39})\.([0-9a-f]{24})$/;

/** Derive an id after validation. Fixed tokens take precedence even if they resemble a signed invite. */
export function inviteId(token: string, kind: "fixed" | "signed"): string {
  return kind === "signed"
    ? token.split(".", 1)[0]
    : `fixed-${createHash("sha256").update(token).digest("hex").slice(0, 12)}`;
}

/** Remove invite credentials if they appear in text that will be stored. */
export function redactInviteTokens(text: string, configured: string | undefined): string {
  const fixed = [...inviteTokens(configured)]
    .sort((a, b) => b.length - a.length)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const signed = SIGNED.source.slice(1, -1);
  return text.replace(new RegExp([signed, ...fixed].join("|"), "g"), "[redacted]");
}

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "");
}

/** Valid tokens from INVITE_TOKENS (comma-separated). */
export function inviteTokens(configured: string | undefined): Set<string> {
  return new Set(list(configured));
}

function signature(secret: string, name: string): string {
  return createHmac("sha256", secret).update(`invite:v1:${name}`).digest("hex").slice(0, 24);
}

/** A signed invite for one person: `<name>.<signature>`. Valid wherever INVITE_SECRET matches. */
export function signInvite(secret: string, name: string): string {
  if (secret.length < 32) throw new Error("INVITE_SECRET must be at least 32 characters");
  if (!NAME.test(name)) throw new Error("Invite names use lowercase letters, digits and hyphens (max 40)");
  return `${name}.${signature(secret, name)}`;
}

function signedValid(token: string, secret: string, revoked: Set<string>): boolean {
  const match = SIGNED.exec(token);
  if (!match) return false;
  const [, name, sig] = match;
  if (revoked.has(name)) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(signature(secret, name)));
}

/** The gate is off when neither fixed tokens nor a signing secret is configured. */
export function checkInvite(
  input: { queryToken: string | null; cookieToken: string | null } & InviteConfig,
): InviteResult {
  const tokens = inviteTokens(input.configured);
  const secret = (input.secret ?? "").trim();
  if (tokens.size === 0 && secret === "") return { kind: "pass" };
  const revoked = new Set(list(input.revoked).map((n) => n.toLowerCase()));
  const validatedId = (token: string) => {
    if (tokens.has(token)) return inviteId(token, "fixed");
    if (secret !== "" && signedValid(token, secret, revoked)) return inviteId(token, "signed");
  };
  // A valid link token (re)sets the cookie; a bad one falls back to the cookie, so a stale link can't lock out
  // someone already invited.
  if (input.queryToken !== null) {
    const id = validatedId(input.queryToken);
    if (id !== undefined) return { kind: "set-cookie", token: input.queryToken, inviteId: id };
  }
  const id = input.cookieToken === null ? undefined : validatedId(input.cookieToken);
  return id === undefined ? { kind: "deny" } : { kind: "pass", inviteId: id };
}

/** Only a LinkedIn link from the profile can become an invitation CTA. */
export function inviteLinkedInUrl(links: readonly { url: string }[]): string | undefined {
  return links.find((l) => /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(l.url))?.url;
}
