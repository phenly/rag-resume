import { afterEach, expect, it, vi } from "vitest";
import { get, list } from "@vercel/blob";
import { runQuestions } from "../scripts/questions";

vi.mock("@vercel/blob", () => ({ list: vi.fn(), get: vi.fn() }));

afterEach(() => vi.resetAllMocks());

const env = "BLOB_READ_WRITE_TOKEN= synthetic-blob-token \r\nINVITE_SAMPLE=abc\nINVITE_SECRET=secret\nINVITE_REVOKED=revoked\n";
const fixed = "fixed-ba7816bf8f01";
const entry = {
  v: 1, id: "fe839901-31d5-4796-b985-ad6d96a087c9", inviteId: fixed,
  askedAt: "2026-12-23T05:05:09.000Z", askedAtEastern: "2026-12-23 00:05:09 EST",
  question: "what?\x1b[31m", answer: "this\x07", status: "stopped",
};

const page = (names: string[], cursor?: string): Awaited<ReturnType<typeof list>> => ({
  hasMore: cursor !== undefined, cursor,
  blobs: names.map((name) => ({ pathname: `questions/${name}.json`, url: "", downloadUrl: "", size: 10, uploadedAt: new Date(), etag: "" })),
});

function mockEntry(value: unknown): Awaited<ReturnType<typeof get>> {
  return { statusCode: 200, stream: new Response(JSON.stringify(value)).body!, headers: new Headers(),
    blob: { url: "", downloadUrl: "", pathname: "", contentDisposition: "", cacheControl: "", uploadedAt: new Date(), etag: "", contentType: "application/json", size: 10 } };
}

it("paginates private reads, sorts by UTC, filters, and reports broken entries without leaking SDK errors", async () => {
  vi.mocked(list).mockResolvedValueOnce(page(["later", "missing"], "page-two"))
    .mockResolvedValueOnce(page(["earlier", "broken", "excluded"]));
  const earlier = { ...entry, question: "earlier", askedAt: "2026-12-23T05:05:08.000Z", askedAtEastern: "2026-12-23 00:05:08 EST" };
  vi.mocked(get).mockImplementation(async (path) => {
    if (path.includes("missing")) throw new Error("synthetic-blob-token");
    if (path.includes("broken")) return mockEntry({ v: 1 });
    if (path.includes("excluded")) return mockEntry({ ...entry, inviteId: "other" });
    return mockEntry(path.includes("earlier") ? earlier : entry);
  });
  const out = vi.fn(), error = vi.fn();
  expect(await runQuestions(["--json", "--invite", fixed], env, { out, error })).toBe(1);
  expect(out).toHaveBeenCalledTimes(1);
  expect(JSON.parse(out.mock.calls[0][0])).toEqual([
    { ...earlier, inviteName: "sample" }, { ...entry, inviteName: "sample" },
  ]);
  expect(error).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(error.mock.calls)).not.toContain("synthetic-blob-token");
  expect(list).toHaveBeenNthCalledWith(2, expect.objectContaining({ prefix: "questions/", cursor: "page-two" }));
  expect(get).toHaveBeenCalledWith("questions/earlier.json", expect.objectContaining({ access: "private", token: "synthetic-blob-token" }));
});

it("strips terminal escapes from human output and resolves fixed names", async () => {
  vi.mocked(list).mockResolvedValue(page(["sample"]));
  vi.mocked(get).mockResolvedValue(mockEntry(entry));
  const out = vi.fn(), error = vi.fn();
  expect(await runQuestions([], env, { out, error })).toBe(0);
  expect(out).toHaveBeenCalledWith("2026-12-23 00:05:09 EST  fixed-ba7816bf8f01 (sample)  stopped\nwhat?\nthis");
});

it("requires the .env.deploy token before using the SDK", async () => {
  const out = vi.fn(), error = vi.fn();
  expect(await runQuestions([], "BLOB_READ_WRITE_TOKEN= ", { out, error })).toBe(1);
  expect(error).toHaveBeenCalledWith(expect.stringContaining("BLOB_READ_WRITE_TOKEN"));
  expect(list).not.toHaveBeenCalled();
});

it("reads multiple entries concurrently with a fixed upper bound", async () => {
  vi.mocked(list).mockResolvedValue(page(Array.from({ length: 21 }, (_, i) => String(i))));
  let inFlight = 0;
  let peak = 0;
  vi.mocked(get).mockImplementation(async () => {
    peak = Math.max(peak, ++inFlight);
    await new Promise<void>((resolve) => setImmediate(resolve));
    inFlight--;
    return mockEntry(entry);
  });
  const out = vi.fn(), error = vi.fn();
  expect(await runQuestions(["--json"], env, { out, error })).toBe(0);
  expect(peak).toBeGreaterThan(1);
  expect(peak).toBeLessThanOrEqual(8);
  expect(JSON.parse(out.mock.calls[0][0])).toHaveLength(21);
});
