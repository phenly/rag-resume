import "server-only";

import { BlobError, put } from "@vercel/blob";
import { logServerError } from "./log";

export type QuestionEntry = {
  v: 1;
  id: string;
  inviteId: string;
  question: string;
  answer: string;
  status: "complete" | "truncated" | "error" | "stopped";
  askedAt: string;
  askedAtEastern: string;
};

export function questionLogEnabled(): boolean {
  return process.env.VERCEL_ENV === "production" && Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  timeZoneName: "short",
});

export function easternTimestamp(date: Date): string {
  const parts = Object.fromEntries(eastern.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second} ${parts.timeZoneName}`;
}

async function putQuestion(path: string, body: string): Promise<void> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException("Blob upload timed out", "TimeoutError");
      reject(error);
      abort.abort(error);
    }, 3000);
  });
  try {
    await Promise.race([
      put(path, body, {
        access: "private",
        contentType: "application/json",
        allowOverwrite: false,
        addRandomSuffix: false,
        abortSignal: abort.signal,
        token: process.env.BLOB_READ_WRITE_TOKEN?.trim(),
      }),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function saveQuestion(entry: QuestionEntry): Promise<void> {
  try {
    const path = `questions/${entry.askedAt.replaceAll(":", "-")}-${entry.id}.json`;
    const body = JSON.stringify(entry);
    try {
      await putQuestion(path, body);
    } catch {
      try {
        await putQuestion(path, body);
      } catch (error) {
        // The upload may have succeeded before its response was lost. The SDK reports collisions as BlobError.
        if (!(error instanceof BlobError && /\bblob already exists\b/i.test(error.message))) throw error;
      }
    }
  } catch (error) {
    try {
      logServerError(`[question-log] ${entry.id}`, error instanceof Error ? error.name : "Error");
    } catch {
      // Logging is best-effort, including the failure diagnostic.
    }
  }
}
