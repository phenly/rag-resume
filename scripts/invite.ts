// Print a signed invite link for one person. Runs locally: no deploy, no network.
// Reads INVITE_SECRET from the untracked .env.deploy (scripts/vercel-env.sh creates it and pushes it to Vercel).
// Usage: npx tsx scripts/invite.ts <name>    e.g. npx tsx scripts/invite.ts pat
// SITE_URL overrides the default https://rag-resume.pixelbytes.net. To revoke someone, add their name to
// INVITE_REVOKED in Vercel (that one change needs a redeploy).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { signInvite } from "../lib/invite";

const name = (process.argv[2] ?? "").trim().toLowerCase();
if (!name) {
  console.error("usage: npx tsx scripts/invite.ts <name>");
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

const site = (process.env.SITE_URL ?? "https://rag-resume.pixelbytes.net").replace(/\/+$/, "");
try {
  console.log(`${site}/?invite=${signInvite(secret, name)}`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
