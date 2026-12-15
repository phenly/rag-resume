import { createHmac, timingSafeEqual } from "node:crypto";

export const INVITE_COOKIE = "invite";
/** Request header the proxy sets on /api/ask: "ok" with a valid invite (or no gate), "none" without. */
export const INVITE_HEADER = "x-cvai-invite";

export type InviteResult = { kind: "pass" } | { kind: "deny" } | { kind: "set-cookie"; token: string };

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
  const valid = (token: string) => tokens.has(token) || (secret !== "" && signedValid(token, secret, revoked));
  // A valid link token (re)sets the cookie; a bad one falls back to the cookie, so a stale link can't lock out
  // someone already invited.
  if (input.queryToken !== null && valid(input.queryToken)) return { kind: "set-cookie", token: input.queryToken };
  return input.cookieToken !== null && valid(input.cookieToken) ? { kind: "pass" } : { kind: "deny" };
}

/** What a visitor without an invite gets instead of an answer. Never reaches the model. */
export function inviteNeededAnswer(corpus: { profile: { links: { url: string }[] } } | null): string {
  const linkedin = corpus?.profile.links.find((l) => /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(l.url))?.url;
  return linkedin
    ? `Thanks for trying this! Asking questions needs an invite code. To get one, message me on LinkedIn: ${linkedin}`
    : "Thanks for trying this! Asking questions needs an invite code. Ask the person who shared this site with you for one.";
}
