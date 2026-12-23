import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { get, list } from "@vercel/blob";
import { inviteId } from "../lib/invite";
import type { QuestionEntry } from "../lib/question-log";

const PREFIX = "questions/";
const READ_CONCURRENCY = 8;
const READ_TIMEOUT_MS = 10_000;

function printable(text: string): string {
  return Array.from(stripVTControlCharacters(text)).filter((char) => {
    const code = char.charCodeAt(0);
    return char === "\n" || (code >= 32 && (code < 127 || code > 159));
  }).join("");
}

function isEntry(value: unknown): value is QuestionEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<QuestionEntry>;
  return entry.v === 1
    && typeof entry.id === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(entry.id)
    && typeof entry.inviteId === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(entry.inviteId)
    && typeof entry.question === "string" && typeof entry.answer === "string"
    && typeof entry.askedAt === "string" && Number.isFinite(Date.parse(entry.askedAt))
    && new Date(entry.askedAt).toISOString() === entry.askedAt
    && typeof entry.askedAtEastern === "string"
    && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} E[DS]T$/.test(entry.askedAtEastern)
    && (entry.status === "complete" || entry.status === "truncated" || entry.status === "error" || entry.status === "stopped");
}

type Output = { out: (text: string) => void; error: (text: string) => void };
type DisplayEntry = QuestionEntry & { inviteName?: string };

export async function runQuestions(args: string[], envFile: string, io: Output): Promise<number> {
  let values: { invite?: string; json?: boolean };
  try {
    ({ values } = parseArgs({ args, options: { invite: { type: "string" }, json: { type: "boolean" } } }));
  } catch {
    io.error("Usage: npx tsx scripts/questions.ts [--invite <id>] [--json]");
    return 2;
  }
  const lines = envFile.split(/\r?\n/);
  const tokenKey = "BLOB_READ_WRITE_TOKEN=";
  const token = lines.find((line) => line.startsWith(tokenKey))?.slice(tokenKey.length).trim();
  if (!token) {
    io.error("No BLOB_READ_WRITE_TOKEN in .env.deploy");
    return 1;
  }
  const fixedNames = new Map<string, string>();
  for (const line of lines) {
    const match = /^INVITE_([^=]+)=(.*)$/.exec(line);
    if (!match) continue;
    const [, name, value] = match;
    if (name !== "SECRET" && name !== "REVOKED" && value.trim()) {
      fixedNames.set(inviteId(value.trim(), "fixed"), name.toLowerCase());
    }
  }

  const entries: DisplayEntry[] = [];
  let failed = false;
  let cursor: string | undefined;
  const report = (message: string) => {
    failed = true;
    io.error(printable(message));
  };
  async function read(pathname: string) {
    try {
      const blob = await get(pathname, { access: "private", token, abortSignal: AbortSignal.timeout(READ_TIMEOUT_MS) });
      if (!blob?.stream) throw new Error("Missing body");
      const entry: unknown = await new Response(blob.stream).json();
      if (!isEntry(entry)) throw new Error("Invalid entry");
      if (values.invite !== undefined && entry.inviteId !== values.invite) return;
      const inviteName = fixedNames.get(entry.inviteId);
      entries.push({ ...entry, inviteName });
    } catch {
      report(`Could not read question entry ${pathname}`);
    }
  }
  do {
    try {
      const page = await list({ prefix: PREFIX, cursor, token, abortSignal: AbortSignal.timeout(READ_TIMEOUT_MS) });
      for (let i = 0; i < page.blobs.length; i += READ_CONCURRENCY) {
        await Promise.all(page.blobs.slice(i, i + READ_CONCURRENCY).map(({ pathname }) => read(pathname)));
      }
      if (page.hasMore && (!page.cursor || page.cursor === cursor)) throw new Error("Missing next page");
      cursor = page.hasMore ? page.cursor : undefined;
    } catch {
      report("Could not list question entries");
      break;
    }
  } while (cursor);

  entries.sort((a, b) => a.askedAt.localeCompare(b.askedAt) || a.id.localeCompare(b.id));
  if (values.json) io.out(JSON.stringify(entries, null, 2));
  else for (const entry of entries) {
    const label = entry.inviteName ? `${entry.inviteId} (${entry.inviteName})` : entry.inviteId;
    io.out(printable(`${entry.askedAtEastern}  ${label}  ${entry.status}\n${entry.question}\n${entry.answer}`));
  }
  return failed ? 1 : 0;
}

async function main() {
  let envFile: string;
  try {
    envFile = readFileSync(join(__dirname, "..", ".env.deploy"), "utf8");
  } catch {
    console.error("Could not read .env.deploy for BLOB_READ_WRITE_TOKEN");
    return 1;
  }
  return runQuestions(process.argv.slice(2), envFile, { out: console.log, error: console.error });
}

if (require.main === module) {
  void main().then((code) => { process.exitCode = code; }, () => {
    console.error("Could not read the question log");
    process.exitCode = 1;
  });
}
