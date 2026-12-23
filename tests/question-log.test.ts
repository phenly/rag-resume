import { afterEach, expect, it, vi } from "vitest";
import { BlobError, put } from "@vercel/blob";
import { easternTimestamp, questionLogEnabled, saveQuestion, type QuestionEntry } from "@/lib/question-log";
import { logServerError } from "@/lib/log";

vi.mock("@vercel/blob", () => ({ put: vi.fn(), BlobError: class extends Error {} }));
vi.mock("@/lib/log", () => ({ logServerError: vi.fn() }));

const entry: QuestionEntry = {
  v: 1, id: "fe839901-31d5-4796-b985-ad6d96a087c9", inviteId: "demo",
  question: "Private question", answer: "Private answer", status: "complete",
  askedAt: "2026-12-23T05:05:09.000Z", askedAtEastern: "2026-12-23 00:05:09 EST",
};

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it.each([["production", "test", true], ["production", " ", false], ["preview", "test", false], [undefined, "test", false]])(
  "gates storage by deployment and token (%s, %s)", (env, token, expected) => {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", token);
    expect(questionLogEnabled()).toBe(expected);
  },
);

it.each([
  [entry.askedAt, entry.askedAtEastern],
  ["2026-07-01T04:05:09.000Z", "2026-07-01 00:05:09 EDT"],
  ["2026-03-08T06:59:59.000Z", "2026-03-08 01:59:59 EST"],
  ["2026-03-08T07:00:00.000Z", "2026-03-08 03:00:00 EDT"],
])("formats %s in Eastern time", (utc, expected) => {
  expect(easternTimestamp(new Date(utc))).toBe(expected);
});

it("retries at the same private path and accepts an existing entry on retry", async () => {
  vi.mocked(put).mockRejectedValueOnce(new Error("connection lost"))
    .mockRejectedValueOnce(new BlobError("This blob already exists, use allowOverwrite to overwrite it."));
  await saveQuestion(entry);
  expect(put).toHaveBeenCalledTimes(2);
  for (const [path, body, options] of vi.mocked(put).mock.calls) {
    expect(path).toBe(`questions/2026-12-23T05-05-09.000Z-${entry.id}.json`);
    expect(JSON.parse(String(body))).toEqual(entry);
    expect(options).toMatchObject({ access: "private", contentType: "application/json", allowOverwrite: false, addRandomSuffix: false, abortSignal: expect.any(AbortSignal) });
  }
  expect(logServerError).not.toHaveBeenCalled();
});

it("bounds stalled writes and reports only the id and error name", async () => {
  vi.useFakeTimers();
  vi.mocked(put).mockImplementationOnce(() => new Promise(() => {}))
    .mockRejectedValueOnce(new TypeError("private detail"));
  const pending = saveQuestion(entry);
  await vi.advanceTimersByTimeAsync(10_000);
  await pending;
  expect(put).toHaveBeenCalledTimes(2);
  expect(vi.mocked(put).mock.calls[0][2].abortSignal?.aborted).toBe(true);
  expect(logServerError).toHaveBeenCalledExactlyOnceWith(`[question-log] ${entry.id}`, "TypeError");
});
