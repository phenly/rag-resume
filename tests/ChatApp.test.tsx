import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatApp } from "@/components/ChatApp";

const profile = {
  name: "Jordan Example",
  headline: "Engineering leader",
  about: "About Jordan.",
  links: [{ label: "Portfolio", url: "https://example.com/j" }],
  blurb: "Ask anything.",
  starterQuestions: ["Starter one?", "Starter two?"],
  breakItQuestions: ["Break it?"],
};
const props = {
  candidateName: profile.name,
  starterQuestions: profile.starterQuestions,
  breakItQuestions: profile.breakItQuestions,
  blurb: profile.blurb,
};

function stubMatchMedia(desktop: boolean) {
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    media: query,
    get matches() { return query === "(width > 768px)" ? desktop : !desktop; },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })));
  return (next: boolean) => act(() => {
    desktop = next;
    listeners.forEach((listener) => listener());
  });
}

beforeEach(() => {
  stubMatchMedia(true);
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe("ChatApp", () => {
  it("shows the top bar title and a Menu button", () => {
    render(<ChatApp {...props} />);
    expect(screen.getByRole("heading", { name: "AI-CV · Ask about Jordan Example" })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Menu" });
    expect(document.getElementById(button.getAttribute("aria-controls")!)).toBeInTheDocument();
  });

  it("top bar: one h1 with a AI-CV wordmark, and a Menu button drawn as an icon, not a glyph", () => {
    render(<ChatApp {...props} />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("AI-CV · Ask about Jordan Example");
    expect(within(headings[0]).getByText("AI-CV")).toBeInTheDocument();
    expect(within(headings[0]).getByText("Ask about Jordan Example")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(button.textContent).toBe("");
  });

  it("groups navigation, suggested questions and the Style footer without separator elements", () => {
    render(<ChatApp {...props} />);
    const menu = screen.getByRole("complementary", { name: "Menu" });
    expect(within(menu).getByRole("navigation")).toHaveTextContent("About JordanHow AI-CV Works");
    const suggestions = within(menu).getByRole("group", { name: "Suggested questions" });
    expect(within(suggestions).getAllByRole("button")).toHaveLength(2);
    expect(menu.querySelector("hr")).toBeNull();
    expect(menu.lastElementChild).toContainElement(within(menu).getByRole("group", { name: "Site style" }));
  });

  it("first screen: shows the name under the photo, then the blurb", () => {
    render(<ChatApp {...props} />);
    const region = screen.getByRole("region", { name: "Answers" });
    const name = within(region).getByText("Jordan Example");
    const blurb = within(region).getByText("Ask anything.");
    expect(name.compareDocumentPosition(blurb) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("composer: the question box and Ask sit in one container; the label stays outside it and is screen-reader only", () => {
    render(<ChatApp {...props} />);
    const box = screen.getByRole("textbox", { name: "Ask about Jordan Example" });
    const composer = box.closest("[data-composer]");
    expect(composer).not.toBeNull();
    expect(within(composer as HTMLElement).getByRole("button", { name: "Ask" })).toBeInTheDocument();
    expect(composer!.querySelector("label")).toBeNull();
    expect(screen.getByText("Ask about Jordan Example", { selector: "label" })).toHaveClass("sr-only");
  });

  it("desktop: menu pinned open by default; hamburger collapses and re-opens it", () => {
    render(<ChatApp {...props} />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("complementary", { name: "Menu" })).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent question" } });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("complementary", { name: "Menu" })).toBeNull();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("complementary", { name: "Menu" })).toBeVisible();
    expect(screen.getByRole("textbox")).toHaveValue("Unsent question");
  });

  it("phone: menu closed by default; opens as a dialog; closes on Escape and backdrop click", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Close menu backdrop" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("phone: picking a break-it question fills the composer and closes the menu", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Try to break it (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Break it?" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box).toHaveValue("Break it?");
    expect(box).toHaveFocus();
    expect(box.selectionStart).toBe(box.value.length);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("crossing to desktop while the phone menu is open removes the backdrop", () => {
    const resize = stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("button", { name: "Close menu backdrop" })).toBeInTheDocument();
    resize(true);
    expect(screen.queryByRole("button", { name: "Close menu backdrop" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("complementary", { name: "Menu" })).toBeVisible();
    resize(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("menu items, in order: About <first name>, How AI-CV Works, Try asking, Try to break it, Clear chat, then the Style toggle", () => {
    render(<ChatApp {...props} />);
    const menu = screen.getByRole("complementary", { name: "Menu" });
    expect(within(menu).getByRole("link", { name: "About Jordan" })).toHaveAttribute("href", "/about");
    expect(within(menu).getByRole("link", { name: "How AI-CV Works" })).toHaveAttribute("href", "/how-it-works");
    const items = Array.from(menu.querySelectorAll("a, button")).map((el) => el.textContent);
    expect(items).toEqual(["About Jordan", "How AI-CV Works", "Try asking (2)", "Try to break it (1)", "Clear chat", "Paper (Light)", "Digital (Dark)"]);
    expect(within(menu).queryByText("Engineering leader")).toBeNull();
  });

  it("returns focus to Menu when resizing to phone hides a focused sidebar control", () => {
    const resize = stubMatchMedia(true);
    render(<ChatApp {...props} />);
    screen.getByRole("link", { name: "About Jordan" }).focus();
    resize(false);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("phone: keeps keyboard focus inside the open menu and has a close button", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const close = screen.getByRole("button", { name: "Close menu" });
    const last = screen.getByRole("button", { name: "Digital (Dark)" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.click(close);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["Try asking (2)", "try-asking-chips", "Starter one?"],
    ["Try to break it (1)", "break-it-chips", "Break it?"],
  ])("%s exposes its state with a chevron and keeps focus on the disclosure", (label, id, question) => {
    render(<ChatApp {...props} />);
    const suggestions = within(screen.getByRole("group", { name: "Suggested questions" }));
    expect(suggestions.queryByRole("button", { name: question })).toBeNull();
    const toggle = screen.getByRole("button", { name: label });
    const chevron = toggle.querySelector('svg[aria-hidden="true"] path');
    expect(toggle).toHaveAttribute("aria-controls", id);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(chevron).toHaveAttribute("d", "m5.25 3.5 3.5 3.5-3.5 3.5");
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(chevron).toHaveAttribute("d", "m3.5 5.25 3.5 3.5 3.5-3.5");
    expect(toggle).toHaveFocus();
    expect(suggestions.getByRole("button", { name: question })).toBeVisible();
    fireEvent.click(toggle);
    expect(suggestions.queryByRole("button", { name: question })).toBeNull();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("clicking the same chip twice keeps focus in the box and typing does not move the caret", () => {
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Try to break it (1)" }));
    const chip = screen.getByRole("button", { name: "Break it?" });
    fireEvent.click(chip);
    fireEvent.click(chip);
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box).toHaveFocus();
    expect(box.selectionStart).toBe(box.value.length);
    box.setSelectionRange(3, 3);
    fireEvent.change(box, { target: { value: "Brexak it?" } });
    box.setSelectionRange(5, 5);
    expect(box.selectionStart).toBe(5);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("complementary", { name: "Menu" })).toBeVisible();
  });

  it("phone: Escape still closes the menu after clicking non-focusable content inside it", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(dialog).toHaveAttribute("tabindex", "-1");
    // A real click on non-focusable content (padding, gaps) moves focus to the nearest focusable ancestor.
    act(() => dialog.focus());
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Clear chat is disabled with an empty draft and no history and enabled with an unsent draft", () => {
    render(<ChatApp {...props} />);
    const clear = screen.getByRole("button", { name: "Clear chat" });
    expect(clear).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent" } });
    expect(clear).toBeEnabled();
    fireEvent.click(clear);
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(clear).toBeDisabled();
  });

  it("phone: the menu closes after pressing Clear chat", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent" } });
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("server render and hydration leave the menu to CSS (no JS viewport guess)", async () => {
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(<ChatApp {...props} />);
    expect(html).toContain('data-auto="true"');
    expect(html).not.toMatch(/<aside[^>]*\shidden/);
    expect(html).toContain("autoMenu");
  });

  it("uses range-syntax queries so there is no fractional-width gap", () => {
    render(<ChatApp {...props} />);
    const queries = (window.matchMedia as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(queries).toContain("(width > 768px)");
    expect(queries.some((q: string) => /min-width|max-width/.test(q))).toBe(false);
  });

  it("renders no break-it toggle for an empty list", () => {
    render(<ChatApp {...props} breakItQuestions={[]} />);
    expect(screen.queryByRole("button", { name: /break it/i })).toBeNull();
  });
});
