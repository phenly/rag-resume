import { describe, expect, it } from "vitest";
import { createEventParser, encodeEvent, type AskEvent } from "@/lib/events";

describe("events", () => {
  it("round-trips each event type", () => {
    const events: AskEvent[] = [
      { type: "text", text: "hi\nthere" },
      { type: "done", status: "complete" },
      { type: "done", status: "incomplete" },
      { type: "done", status: "refused" },
      { type: "invite" },
      { type: "invite", linkedinUrl: "https://www.linkedin.com/in/fictional-example" },
      { type: "error", reason: "unavailable" },
      { type: "error", reason: "connection" },
    ];
    for (const e of events) {
      const line = encodeEvent(e);
      expect(line.endsWith("\n")).toBe(true);
      expect(createEventParser()(line)).toEqual([e]);
    }
  });

  it("parses an event split across two chunks", () => {
    const parse = createEventParser();
    const line = encodeEvent({ type: "text", text: "split me" });
    expect(parse(line.slice(0, 7))).toEqual([]);
    expect(parse(line.slice(7))).toEqual([{ type: "text", text: "split me" }]);
  });

  it("parses several events in one chunk", () => {
    const a: AskEvent = { type: "text", text: "a" };
    const b: AskEvent = { type: "done", status: "complete" };
    expect(createEventParser()(encodeEvent(a) + encodeEvent(b))).toEqual([a, b]);
  });

  it("drops a malformed invite or an unknown stream failure", () => {
    expect(createEventParser()('{"type":"invite","linkedinUrl":42}\n')).toEqual([]);
    expect(createEventParser()('{"type":"error","reason":"unknown"}\n')).toEqual([]);
  });

  it("keeps the good events when a bad line arrives in the same chunk", () => {
    const chunk = '{"type":"text","text":"Hi"}\nnot json\n{"type":"mystery"}\n{"type":"done","status":"complete","sig":"s"}\n';
    expect(createEventParser()(chunk)).toEqual([
      { type: "text", text: "Hi" },
      { type: "done", status: "complete", sig: "s" },
    ]);
  });
});
