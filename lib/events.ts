/** Wire protocol for /api/ask: newline-delimited JSON, one AskEvent per line. `sig` (complete answers only) lets the client send the turn back as history. */
export type StreamFailure = "unavailable" | "connection";

export type AskEvent =
  | { type: "text"; text: string }
  | { type: "done"; status: "complete"; sig?: string }
  | { type: "done"; status: "incomplete" | "refused" }
  | { type: "invite"; linkedinUrl?: string }
  | { type: "error"; reason: StreamFailure };

/** Longest question the server accepts. (Lives here: Next route files may only export handlers/config.) */
export const MAX_QUESTION_CHARS = 1000;

export function encodeEvent(e: AskEvent): string {
  return JSON.stringify(e) + "\n";
}

function decodeEvent(line: string): AskEvent {
  const event = JSON.parse(line);
  switch (event?.type) {
    case "text":
      if (typeof event.text === "string") return event;
      break;
    case "done":
      if (event.status === "incomplete" || event.status === "refused"
        || (event.status === "complete" && (event.sig === undefined || typeof event.sig === "string"))) return event;
      break;
    case "invite":
      if (event.linkedinUrl === undefined || typeof event.linkedinUrl === "string") return event;
      break;
    case "error":
      if (event.reason === "unavailable" || event.reason === "connection") return event;
      break;
  }
  throw new Error("Invalid answer event");
}

/** Returns a parser that buffers partial lines across chunks. */
export function createEventParser(): (chunk: string) => AskEvent[] {
  let buffer = "";
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    return lines.filter((l) => l.trim() !== "").map(decodeEvent);
  };
}
