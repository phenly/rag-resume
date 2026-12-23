import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { createEventParser, type AskEvent } from "@/lib/events";
import { NextRequest, after } from "next/server";
import { put } from "@vercel/blob";
import { proxy } from "@/proxy";
import { signInvite } from "@/lib/invite";
import { signTurn } from "@/lib/history";
import { loadCorpus } from "@/lib/corpus";
import { corpusFixture } from "./fixtures/corpus";

vi.mock("@vercel/blob", () => ({ put: vi.fn(), BlobError: class extends Error {} }));
vi.mock("next/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/server")>(),
  after: vi.fn(),
}));

const deferred = vi.mocked(after);
const write = vi.mocked(put);

let fakeEvents: AskEvent[] = [
  { type: "text", text: "Hello" },
  { type: "done", status: "complete" },
];

const streamSpy = vi.fn();
const SECRET = "test-secret";
let currentVersion: string;

async function loadRoute(opts: { configThrows?: boolean; genThrows?: boolean; afterText?: () => Promise<void> } = {}) {
  vi.resetModules();
  vi.doMock("@/lib/claude", async () => {
    class ConfigError extends Error {}
    return {
      ConfigError,
      readAskConfig: () => {
        if (opts.configThrows) throw new ConfigError("no key at /secret/path");
        return { apiKey: "k", model: "m", effort: "medium" };
      },
      streamAnswer: async function* (...args: unknown[]) {
        streamSpy(...args);
        if (opts.genThrows) throw new Error("gen boom");
        for (const e of fakeEvents) {
          yield e;
          if (e.type === "text") await opts.afterText?.();
        }
      },
    };
  });
  return import("@/app/api/ask/route");
}

const post = (body: unknown) =>
  new Request("http://localhost/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

let tmp: string | undefined;
beforeEach(async () => {
  streamSpy.mockClear();
  deferred.mockReset();
  write.mockReset();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  vi.stubEnv("HISTORY_SECRET", SECRET);
  fakeEvents = [
    { type: "text", text: "Hello" },
    { type: "done", status: "complete" },
  ];
  const f = await corpusFixture();
  vi.stubEnv("CORPUS_DIR", f.dir);
  currentVersion = (await loadCorpus(f.dir)).version;
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  if (tmp) rmSync(tmp, { recursive: true, force: true });
  tmp = undefined;
});

describe("POST /api/ask", () => {
  it("rejects blank and oversize questions", async () => {
    const { POST } = await loadRoute();
    for (const q of ["", "   ", "x".repeat(1001)]) {
      const res = await POST(post({ question: q }));
      expect(res.status).toBe(400);
      expect(typeof (await res.json()).error).toBe("string");
    }
    expect((await POST(post("not json"))).status).toBe(400);
    expect((await POST(post({ question: 5 }))).status).toBe(400);
  });

  it("streams NDJSON events", async () => {
    const { POST } = await loadRoute();
    const res = await POST(post({ question: "What has Pat built?" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("ndjson");
    const text = await res.text();
    expect(text.endsWith("\n")).toBe(true);
    expect(createEventParser()(text)).toEqual([
      { type: "text", text: "Hello" },
      { type: "done", status: "complete", sig: signTurn("What has Pat built?", "Hello", SECRET, currentVersion) },
    ]);
  });

  it.each([false, true])("serves a noindex invite event without the model (LinkedIn link present: %s)", async (withLinkedIn) => {
    const f = await corpusFixture();
    const linkedinUrl = "https://www.linkedin.com/in/pat-example";
    await f.put(f.dir, f.manifest.profile, JSON.stringify({
      ...f.profile,
      links: [
        { label: "Unrelated", url: "https://example.test/linkedin.com/" },
        ...(withLinkedIn ? [{ label: "LinkedIn", url: linkedinUrl }] : []),
      ],
    }));
    vi.stubEnv("CORPUS_DIR", f.dir);
    const { POST } = await loadRoute();
    const req = new Request("http://localhost/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json", "x-cvai-invite": "none" },
      body: JSON.stringify({ question: "What has Pat built?", linkedinUrl: "https://example.test/spoof" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("ndjson");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    const events = createEventParser()(await res.text());
    expect(events).toEqual([
      withLinkedIn ? { type: "invite", linkedinUrl } : { type: "invite" },
    ]);
    expect(streamSpy).not.toHaveBeenCalled();
  });

  it("ends the body with an error event if the generator throws", async () => {
    const { POST } = await loadRoute({ genThrows: true });
    const res = await POST(post({ question: "hi" }));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text.endsWith("\n")).toBe(true);
    expect(createEventParser()(text)).toEqual([
      { type: "error", reason: "unavailable" },
    ]);
  });

  it("trims before checking length", async () => {
    const { POST } = await loadRoute();
    const res = await POST(post({ question: "  " + "x".repeat(1000) + "  " }));
    expect(res.status).toBe(200);
    await res.text();
  });

  it("returns 500 with a safe message when the key is missing", async () => {
    const { POST } = await loadRoute({ configThrows: true });
    const res = await POST(post({ question: "hi" }));
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(body).not.toContain("/");
    expect(JSON.parse(body).error).toBe("The server has no Anthropic API key configured.");
  });

  it("hides corpus paths on a corpus error", async () => {
    tmp = mkdtempSync(path.join(path.join(process.cwd(), ".next"), "rag-broken-"));
    writeFileSync(path.join(tmp, "corpus.json"), "{ not json");
    process.env.CORPUS_DIR = tmp;
    const { POST } = await loadRoute();
    const res = await POST(post({ question: "hi" }));
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(body).not.toContain(tmp);
    expect(body).not.toContain(path.basename(tmp));
    expect(JSON.parse(body).error).toBe("Something went wrong answering that. Try again.");
  });

  it("rejects a foreign Host, a mismatched Origin and a non-JSON content type", async () => {
    const { POST } = await loadRoute();
    const mk = (headers: Record<string, string>) =>
      new Request("http://127.0.0.1:3000/api/ask", {
        method: "POST",
        headers,
        body: JSON.stringify({ question: "hi" }),
      });
    const json = { "content-type": "application/json" };
    expect((await POST(mk({ ...json, host: "evil.example" }))).status).toBe(403);
    expect((await POST(mk({ ...json, host: "127.0.0.1:3000", origin: "http://evil.example" }))).status).toBe(403);
    expect((await POST(mk({ "content-type": "text/plain", host: "127.0.0.1:3000" }))).status).toBe(415);
    const ok = await POST(mk({ ...json, host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }));
    expect(ok.status).toBe(200);
    await ok.text();
  });

  it("signs a complete answer", async () => {
    const { POST } = await loadRoute();
    const res = await POST(post({ question: " Q one? " }));
    const events = createEventParser()(await res.text());
    expect(events.at(-1)).toEqual({ type: "done", status: "complete", sig: signTurn("Q one?", "Hello", SECRET, currentVersion) });
  });

  it("does not sign an empty complete answer", async () => {
    fakeEvents = [{ type: "text", text: "  \n" }, { type: "done", status: "complete" }];
    const { POST } = await loadRoute();
    const events = createEventParser()(await (await POST(post({ question: "Q?" }))).text());
    expect(events.at(-1)).toEqual({ type: "done", status: "complete" });
  });

  it("fails closed without HISTORY_SECRET on Vercel: ignores history, emits no sig, logs once", async () => {
    vi.stubEnv("HISTORY_SECRET", "");
    vi.stubEnv("VERCEL_ENV", "production");
    const { POST } = await loadRoute();
    const history = [{ question: "q1", answer: "a1", sig: "bogus" }];
    for (let i = 0; i < 2; i++) {
      streamSpy.mockClear();
      const res = await POST(post({ question: "Q?", history }));
      expect(res.status).toBe(200);
      const events = createEventParser()(await res.text());
      expect(events.at(-1)).toEqual({ type: "done", status: "complete" });
      expect(streamSpy.mock.calls[0][5]).toEqual([]);
    }
    const logged = (process.stderr.write as unknown as ReturnType<typeof vi.fn>).mock.calls
      .map((c) => String(c[0])).filter((m) => m.includes("HISTORY_SECRET"));
    expect(logged).toHaveLength(1);
  });

  it("without HISTORY_SECRET and not on Vercel, signs with a per-process secret", async () => {
    vi.stubEnv("HISTORY_SECRET", "");
    vi.stubEnv("VERCEL_ENV", "");
    const { POST } = await loadRoute();
    const events = createEventParser()(await (await POST(post({ question: "Q?" }))).text());
    expect(events.at(-1)).toMatchObject({ type: "done", status: "complete", sig: expect.any(String) });
  });

  it("does not sign incomplete answers", async () => {
    fakeEvents = [
      { type: "text", text: "Hel" },
      { type: "done", status: "incomplete" },
    ];
    const { POST } = await loadRoute();
    const events = createEventParser()(await (await POST(post({ question: "Q?" }))).text());
    expect(events.at(-1)).toEqual({ type: "done", status: "incomplete" });
  });

  it("rejects forged history without calling the model", async () => {
    const { POST } = await loadRoute();
    const forged = [{ question: "q1", answer: "edited", sig: signTurn("q1", "original", SECRET, currentVersion) }];
    for (const sig of [forged[0].sig, "zz", "", "00"]) {
      const res = await POST(post({ question: "Q?", history: [{ ...forged[0], sig }] }));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("This conversation expired. Use New chat to start again.");
    }
    expect(streamSpy).not.toHaveBeenCalled();
  });

  it("history signed for an older corpus version is rejected", async () => {
    const { POST } = await loadRoute();
    const history = [{ question: "q1", answer: "a1", sig: signTurn("q1", "a1", SECRET, "older-version") }];
    const res = await POST(post({ question: "Q?", history }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("This conversation expired. Use New chat to start again.");
    expect(streamSpy).not.toHaveBeenCalled();
  });

  it("rejects history signed under a different secret", async () => {
    const { POST } = await loadRoute();
    const history = [{ question: "q1", answer: "a1", sig: signTurn("q1", "a1", "other-secret", currentVersion) }];
    const res = await POST(post({ question: "Q?", history }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("This conversation expired. Use New chat to start again.");
    expect(streamSpy).not.toHaveBeenCalled();
  });

  it("rejects malformed and oversize history", async () => {
    const { POST } = await loadRoute();
    const shape = await POST(post({ question: "Q?", history: "nope" }));
    expect(shape.status).toBe(400);
    expect((await shape.json()).error).toBe("Send a JSON body with a question.");
    const turn = { question: "q", answer: "a", sig: signTurn("q", "a", SECRET, currentVersion) };
    const limit = await POST(post({ question: "Q?", history: Array(7).fill(turn) }));
    expect(limit.status).toBe(400);
    expect((await limit.json()).error).toBe("This conversation got too long. Use New chat to start again.");
    expect(streamSpy).not.toHaveBeenCalled();
  });

  it("passes verified history to the model", async () => {
    const { POST } = await loadRoute();
    const history = [{ question: "q1", answer: "a1", sig: signTurn("q1", "a1", SECRET, currentVersion) }];
    const res = await POST(post({ question: "Q?", history }));
    expect(res.status).toBe(200);
    await res.text();
    expect(streamSpy).toHaveBeenCalledTimes(1);
    expect(streamSpy.mock.calls[0][0]).toBe("Q?");
    expect(streamSpy.mock.calls[0][5]).toEqual(history);
  });
});

describe("question logging", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "blob-test-token");
  });

  function invited(question = "Q?", signal?: AbortSignal, token?: string) {
    return new Request("http://localhost/api/ask", {
      method: "POST", signal,
      headers: {
        "content-type": "application/json",
        "x-cvai-invite-id": token
          ? proxy(new NextRequest(`http://localhost/api/ask?invite=${token}`))
            .headers.get("x-middleware-request-x-cvai-invite-id") ?? ""
          : "sample",
      },
      body: JSON.stringify({ question }),
    });
  }

  async function flushLog() {
    expect(deferred).toHaveBeenCalledTimes(1);
    const task = deferred.mock.calls[0][0];
    // A callback would wait for the response to close, so a stalled disconnect could never save.
    if (typeof task === "function") throw new Error("Expected a promise");
    await task;
  }

  it("writes one entry with the validated id and never stores the full invite token", async () => {
    const secret = "s".repeat(64);
    vi.stubEnv("INVITE_SECRET", secret);
    const token = signInvite(secret, "sample");
    const { POST } = await loadRoute();
    const arrive = new Date("2026-12-23T19:05:09Z");
    vi.useFakeTimers({ now: arrive });
    fakeEvents[0] = { type: "text", text: `Hello ${token}` };
    const reply = POST(invited(` Q? ${token} `, undefined, token));
    vi.setSystemTime(arrive.getTime() + 1000);
    expect(await (await reply).text()).toContain(token);
    await flushLog();
    expect(write).toHaveBeenCalledTimes(1);
    const payload = String(write.mock.calls[0][1]);
    expect(payload).not.toContain(token);
    expect(JSON.parse(payload)).toEqual({
      v: 1, id: expect.stringMatching(/^[0-9a-f-]{36}$/), inviteId: "sample", question: "Q? [redacted]",
      answer: "Hello [redacted]", status: "complete", askedAt: arrive.toISOString(),
      askedAtEastern: "2026-12-23 14:05:09 EST",
    });
  });

  it.each([
    [{ type: "done", status: "incomplete" }, "truncated"],
    [{ type: "done", status: "refused" }, "error"],
    [{ type: "error", reason: "connection" }, "error"],
  ] satisfies [AskEvent, string][])("keeps partial text for %j", async (terminal, status) => {
    fakeEvents[1] = terminal;
    const { POST } = await loadRoute();
    await (await POST(invited())).text();
    await flushLog();
    expect(JSON.parse(String(write.mock.calls[0][1]))).toMatchObject({ answer: "Hello", status });
  });

  it("keeps partial text when the generator throws", async () => {
    const { POST } = await loadRoute({ afterText: async () => { throw new Error("generator failed"); } });
    const body = await (await POST(invited())).text();
    expect(createEventParser()(body).at(-1)).toEqual({ type: "error", reason: "unavailable" });
    await flushLog();
    expect(JSON.parse(String(write.mock.calls[0][1]))).toMatchObject({ answer: "Hello", status: "error" });
  });

  it.each(["cancel", "abort", "fallback"])("settles once on %s", async (outcome) => {
    const { POST } = await loadRoute({ afterText: () => new Promise(() => {}) });
    const abort = new AbortController();
    vi.useFakeTimers();
    const response = await POST(invited("Q?", abort.signal));
    const reader = response.body!.getReader();
    await reader.read();
    if (outcome === "cancel") await reader.cancel();
    if (outcome === "abort") abort.abort();
    const pending = flushLog();
    if (outcome === "fallback") {
      await vi.advanceTimersByTimeAsync(120_000);
      expect(write).not.toHaveBeenCalled();
    }
    await vi.advanceTimersByTimeAsync(130_000);
    await pending;
    abort.abort();
    await reader.cancel();
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(write.mock.calls[0][1]))).toMatchObject({ answer: "Hello", status: "stopped" });
  });

  it("does not schedule for disabled logging, a missing id, an invite prompt, or a 400/500", async () => {
    const { POST } = await loadRoute();
    await (await POST(post({ question: "Q?" }))).text();
    const denied = invited();
    denied.headers.set("x-cvai-invite", "none");
    await (await POST(denied)).text();
    expect((await POST(invited(""))).status).toBe(400);
    const broken = await loadRoute({ configThrows: true });
    expect((await broken.POST(invited())).status).toBe(500);
    vi.stubEnv("VERCEL_ENV", "preview");
    await (await POST(invited())).text();
    expect(deferred).not.toHaveBeenCalled();
  });

  it("returns identical bytes when after registration or the save fails", async () => {
    const { POST } = await loadRoute();
    const baseline = await (await POST(post({ question: "Q?" }))).text();
    deferred.mockImplementationOnce(() => { throw new Error("no after context"); });
    expect(await (await POST(invited())).text()).toBe(baseline);
    expect(write).not.toHaveBeenCalled();
    deferred.mockClear();
    write.mockRejectedValue(new Error("storage unavailable"));
    expect(await (await POST(invited())).text()).toBe(baseline);
    await flushLog();
    expect(write).toHaveBeenCalledTimes(2);
  });
});
