// Print a signed invite link with a random id, so the link never carries the person's name.
// Runs locally: no deploy, no network. Reads INVITE_SECRET from the untracked .env.deploy
// (scripts/vercel-env.sh creates it and pushes it to Vercel).
// Usage: npx tsx scripts/invite.ts
// The link goes to stdout and the id to stderr; keep your own private note of who each id is for.
// SITE_URL overrides the default https://rag-resume.pixelbytes.net. To revoke an invite, add its id to
// INVITE_REVOKED in Vercel (that one change needs a redeploy).
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { signInvite } from "../lib/invite";

if (process.argv.length > 2) {
  console.error("usage: npx tsx scripts/invite.ts   (takes no arguments; the id is random so no name is in the link)");
  process.exit(2);
}

let envFile: string;
try {
  envFile = readFileSync(join(__dirname, "..", ".env.deploy"), "utf8");
} catch {
  console.error("No .env.deploy; run scripts/vercel-env.sh first");
  process.exit(1);
}
const line = envFile.split(/\r?\n/).find((l) => l.startsWith("INVITE_SECRET="));
const secret = line?.slice("INVITE_SECRET=".length).trim();
if (!secret) {
  console.error("No INVITE_SECRET in .env.deploy; run scripts/vercel-env.sh first");
  process.exit(1);
}

const id = randomBytes(4).toString("hex");
const site = (process.env.SITE_URL ?? "https://rag-resume.pixelbytes.net").replace(/\/+$/, "");
try {
  console.log(`${site}/?invite=${signInvite(secret, id)}`);
  console.error(`invite id: ${id} (note who it is for; revoke by adding it to INVITE_REVOKED)`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
