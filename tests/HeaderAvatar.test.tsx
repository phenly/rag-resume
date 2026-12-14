import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatApp } from "@/components/ChatApp";

const enc = new TextEncoder();
const line = (o: object) => JSON.stringify(o) + "\n";
const ndjson = (chunks: string[]) =>
  new Response(new ReadableStream<Uint8Array>({
    start(c) { chunks.forEach((x) => c.enqueue(enc.encode(x))); c.close(); },
  }), { status: 200, headers: { "Content-Type": "application/x-ndjson" } });

const props = {
  starterQuestions: ["Starter one?"],
  breakItQuestions: ["Break one?"],
  blurb: "Ask anything.",
  candidateName: "Jordan Example",
};

let animate: ReturnType<typeof vi.fn>;
function stubEnv({ reducedMotion = false } = {}) {
  vi.stubGlobal("fetch", vi.fn(async () => ndjson([line({ type: "text", text: "Hi" }), line({ type: "done", status: "complete" })])));
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    matches: query === "(width > 768px)" || (reducedMotion && query === "(prefers-reduced-motion: reduce)"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
  animate = vi.fn();
  // jsdom has no Web Animations API or layout; give elements a size and an animate().
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const hero = this.hasAttribute("data-hero-photo");
    return { left: hero ? 100 : 500, top: hero ? 300 : 10, width: hero ? 112 : 32, height: hero ? 112 : 32, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} } as DOMRect;
  });
  Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true, writable: true });
}

function ask(text: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
}

const headerAvatar = () => document.querySelector("header [data-header-avatar]");

beforeEach(() => stubEnv());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (Element.prototype as { animate?: unknown }).animate;
});

describe("header avatar", () => {
  it("is absent on the first screen and appears in the top bar after the first question", async () => {
    render(<ChatApp {...props} />);
    expect(headerAvatar()).toBeNull();
    ask("First?");
    await waitFor(() => expect(headerAvatar()).not.toBeNull());
    // Decorative: the heading text is unchanged.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("CV-AI · Ask about Jordan Example");
  });

  it("glides from the first-screen photo once, with a transform-only animation", async () => {
    render(<ChatApp {...props} />);
    ask("First?");
    await waitFor(() => expect(headerAvatar()).not.toBeNull());
    expect(animate).toHaveBeenCalledTimes(1);
    const [frames, options] = animate.mock.calls[0];
    // Centres: hero (156, 356), header (516, 26); scale 112 / 32.
    expect(frames[0]).toEqual({ transform: "translate(-360px, 330px) scale(3.5)" });
    expect(frames[1]).toEqual({ transform: "none" });
    expect(options.duration).toBeLessThanOrEqual(500);
    await waitFor(() => expect(screen.getByText("Hi")).toBeInTheDocument());
    ask("Second?");
    await waitFor(() => expect(screen.getAllByText("Hi")).toHaveLength(2));
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it("does not animate when the visitor prefers reduced motion", async () => {
    stubEnv({ reducedMotion: true });
    render(<ChatApp {...props} />);
    ask("First?");
    await waitFor(() => expect(headerAvatar()).not.toBeNull());
    expect(animate).not.toHaveBeenCalled();
  });

  it("does not animate from a photo that has not finished loading", async () => {
    render(<ChatApp {...props} photoUrl="/api/photo" />);
    // jsdom never loads images: complete is false for a src it cannot fetch.
    Object.defineProperty(document.querySelector("[data-hero-photo]")!, "complete", { value: false });
    ask("First?");
    await waitFor(() => expect(headerAvatar()).not.toBeNull());
    expect(headerAvatar()!.tagName).toBe("IMG");
    expect(headerAvatar()).toHaveAttribute("alt", "");
    expect(animate).not.toHaveBeenCalled();
  });

  it("without a photo shows initials in the top bar", async () => {
    render(<ChatApp {...props} />);
    ask("First?");
    await waitFor(() => expect(headerAvatar()?.textContent).toBe("JE"));
  });
});
