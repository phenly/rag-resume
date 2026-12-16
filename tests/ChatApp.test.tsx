import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatApp, SidebarArticle } from "@/components/ChatApp";
import { ChatProvider } from "@/components/ChatProvider";
import { SIDEBAR_BOOT_SCRIPT, SIDEBAR_STORAGE_KEY } from "@/lib/sidebar";
import { SKIN_STORAGE_KEY } from "@/lib/skin";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
  localStorage.clear();
  delete document.documentElement.dataset.sidebar;
  delete document.documentElement.dataset.skin;
});

describe("ChatApp", () => {
  it("places the desktop toggle and wordmark in the sidebar and keeps one chat heading", () => {
    render(<ChatApp {...props} />);
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).getByText("AI-CV")).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent))
      .toEqual(["Ask about Jordan Example"]);
    const toggle = within(sidebar).getByRole("button", { name: "Toggle sidebar" });
    expect(screen.getAllByRole("button", { name: "Toggle sidebar" })).toEqual([toggle]);
    expect(toggle).toHaveAttribute("aria-controls", sidebar.id);
    expect(toggle.querySelector('svg[aria-hidden="true"] rect')).not.toBeNull();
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

  it("desktop: collapses to an accessible icon rail and restores the saved state on load", async () => {
    const { unmount } = render(<ChatApp {...props} />);
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    const button = within(sidebar).getByRole("button", { name: "Toggle sidebar" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent question" } });
    await act(async () => { fireEvent.click(button); });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("collapsed");
    for (const name of ["AI-CV", "New chat", "About Jordan", "How AI-CV works", profile.name]) {
      expect(within(sidebar).getByText(name)).not.toBeVisible();
    }
    expect(within(sidebar).queryByRole("button", { name: "Try asking" })).toBeNull();
    expect(within(sidebar).queryByRole("button", { name: /Switch to/ })).toBeNull();
    expect(within(sidebar).getByRole("button", { name: "New chat" })).toHaveAttribute("title", "New chat");
    expect(within(sidebar).getByRole("link", { name: "About Jordan" })).toHaveAttribute("title", "About Jordan");
    expect(within(sidebar).getByRole("link", { name: "How AI-CV works" })).toHaveAttribute("title", "How AI-CV works");
    expect(within(sidebar).getByRole("link", { name: profile.name })).toBeVisible();
    expect(screen.getByRole("textbox")).toHaveValue("Unsent question");

    unmount();
    delete document.documentElement.dataset.sidebar;
    new Function(SIDEBAR_BOOT_SCRIPT)();
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
    render(<ChatApp {...props} />);
    const restoredToggle = screen.getByRole("button", { name: "Toggle sidebar" });
    expect(restoredToggle).toHaveAttribute("aria-expanded", "false");
    await act(async () => { fireEvent.click(restoredToggle); });
    expect(restoredToggle).toHaveAttribute("aria-expanded", "true");
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("expanded");
    expect(within(screen.getByRole("complementary")).getByText("AI-CV")).toBeVisible();
  });

  it("phone: menu closed by default; opens as a dialog; closes on Escape and backdrop click", () => {
    stubMatchMedia(false);
    document.documentElement.dataset.sidebar = "collapsed";
    render(<ChatApp {...props} />);
    const button = screen.getByRole("button", { name: "Toggle sidebar" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Sidebar" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByText("AI-CV")).toBeVisible();
    expect(within(dialog).getByText("About Jordan")).toBeVisible();
    expect(button.closest("[inert]")).not.toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Close sidebar backdrop" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("phone: picking a break-it question fills the composer and closes the menu", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Try to break it" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    expect(screen.getByRole("button", { name: "Close sidebar backdrop" })).toBeInTheDocument();
    resize(true);
    expect(screen.queryByRole("button", { name: "Close sidebar backdrop" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("complementary", { name: "Sidebar" })).toBeVisible();
    resize(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Toggle sidebar" })).toHaveAttribute("aria-expanded", "false");
  });

  it("orders the sidebar actions, links, question sections and footer", async () => {
    render(<ChatApp {...props} photoUrl="/api/photo?v=1" />);
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).getByRole("link", { name: "About Jordan" })).toHaveAttribute("href", "/about");
    expect(within(sidebar).getByRole("link", { name: "How AI-CV works" })).toHaveAttribute("href", "/how-it-works");
    const order = Array.from(sidebar.querySelectorAll("a, button")).map((el) => el.getAttribute("aria-label") ?? el.textContent);
    expect(order).toEqual([
      "Toggle sidebar", "New chat", "About Jordan", "How AI-CV works", "Try asking", "Starter one?", "Starter two?",
      "Try to break it", "Break it?", profile.name, "Switch to Digital (Dark)",
    ]);

    const profileLink = within(sidebar).getByRole("link", { name: profile.name });
    expect(profileLink).toHaveAttribute("href", "/about");
    const photo = profileLink.querySelector("img");
    expect(photo).toHaveAttribute("src", "/api/photo?v=1");
    fireEvent.error(photo!);
    expect(profileLink).toHaveTextContent("JE");
    const style = within(sidebar).getByRole("button", { name: "Switch to Digital (Dark)" });
    await act(async () => { fireEvent.click(style); });
    expect(style).toHaveAccessibleName("Switch to Paper (Light)");
    expect(style).toHaveAttribute("title", "Switch to Paper (Light)");
    expect(localStorage.getItem(SKIN_STORAGE_KEY)).toBe("pixelbytes");
  });

  it.each([
    ["/about", "About Jordan"],
    ["/how-it-works", "How AI-CV works"],
  ] as const)("marks the active link on %s and lets a sidebar question start a draft", (page, label) => {
    const { rerender } = render(
      <ChatProvider><SidebarArticle {...props} page={page}><p>Article content</p></SidebarArticle></ChatProvider>,
    );
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Break it?" }));
    expect(push).toHaveBeenCalledWith("/");
    rerender(<ChatProvider><ChatApp {...props} /></ChatProvider>);
    const composer = screen.getByRole("textbox");
    expect(composer).toHaveValue("Break it?");
    expect(composer).toHaveFocus();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns focus to Menu when resizing to phone hides a focused sidebar control", () => {
    const resize = stubMatchMedia(true);
    render(<ChatApp {...props} />);
    screen.getByRole("link", { name: "About Jordan" }).focus();
    resize(false);
    expect(screen.getByRole("button", { name: "Toggle sidebar" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("phone: keeps keyboard focus inside the open menu and has a close button", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    const close = screen.getByRole("button", { name: "Close sidebar" });
    const last = screen.getByRole("button", { name: "Switch to Digital (Dark)" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.click(close);
    expect(screen.getByRole("button", { name: "Toggle sidebar" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["Try asking", "try-asking-questions", "Starter one?"],
    ["Try to break it", "break-it-questions", "Break it?"],
  ])("%s starts open on desktop and toggles while keeping focus", (label, id, question) => {
    render(<ChatApp {...props} />);
    const sidebar = within(screen.getByRole("complementary"));
    const toggle = sidebar.getByRole("button", { name: label });
    expect(toggle.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(toggle).toHaveAttribute("aria-controls", id);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const item = within(sidebar.getByRole("group", { name: label })).getByRole("button", { name: question });
    expect(item).toBeVisible();
    expect(item).toHaveAttribute("title", question);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(item).not.toBeVisible();
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(item).toBeVisible();
  });

  it("picking the same question twice fills the box and places the caret at the end", () => {
    render(<ChatApp {...props} />);
    const chip = screen.getByRole("button", { name: "Break it?" });
    fireEvent.click(chip);
    fireEvent.click(chip);
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box).toHaveValue("Break it?");
    expect(box).toHaveFocus();
    expect(box.selectionStart).toBe(box.value.length);
    box.setSelectionRange(3, 3);
    fireEvent.change(box, { target: { value: "Brexak it?" } });
    box.setSelectionRange(5, 5);
    expect(box.selectionStart).toBe(5);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("complementary", { name: "Sidebar" })).toBeVisible();
  });

  it("phone: Escape still closes the menu after clicking non-focusable content inside it", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    const dialog = screen.getByRole("dialog", { name: "Sidebar" });
    expect(dialog).toHaveAttribute("tabindex", "-1");
    // A real click on non-focusable content (padding, gaps) moves focus to the nearest focusable ancestor.
    act(() => dialog.focus());
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("New chat is disabled with an empty draft and no history and enabled with an unsent draft", () => {
    render(<ChatApp {...props} />);
    const clear = screen.getByRole("button", { name: "New chat" });
    expect(clear).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent" } });
    expect(clear).toBeEnabled();
    fireEvent.click(clear);
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(clear).toBeDisabled();
  });

  it("phone: the menu closes after pressing New chat", () => {
    stubMatchMedia(false);
    render(<ChatApp {...props} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Unsent" } });
    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Toggle sidebar" })).toHaveAttribute("aria-expanded", "false");
  });

  it("server render and hydration leave the menu to CSS (no JS viewport guess)", async () => {
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(<ChatApp {...props} />);
    expect(html).toContain('data-auto="true"');
    expect(html).not.toMatch(/<aside[^>]*\shidden/);
    expect(html).toContain("phoneOnly");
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
