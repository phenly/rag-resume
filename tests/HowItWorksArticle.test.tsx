import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HowItWorksArticle, HowItWorksContents, HowItWorksOpening, HowItWorksSummary } from "@/components/HowItWorksArticle";
import { howItWorksCopy } from "@/lib/how-it-works-copy";

const note = ["I built this to tell the longer story.", "Ask it anything about my work."];

describe("HowItWorksOpening", () => {
  it("shows the builder's note with a label, the paragraphs, the photo and a signature", () => {
    const { container } = render(<HowItWorksOpening name="Jordan Example" builderNote={note} photoUrl="/api/photo?v=1" intro="Generic opening." />);
    const block = screen.getByRole("note", { name: "A note from Jordan" });
    for (const p of note) expect(within(block).getByText(p)).toBeInTheDocument();
    expect(within(block).getByText("Jordan Example")).toBeInTheDocument();
    // The photo is decorative: the label and signature already name the author.
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    expect(container.querySelector("img")).toHaveAttribute("src", "/api/photo?v=1");
    expect(screen.queryByText("Generic opening.")).toBeNull();
  });

  it("omits the photo when there is none", () => {
    const { container } = render(<HowItWorksOpening name="Jordan Example" builderNote={note} intro="Generic opening." />);
    expect(screen.getByRole("note")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it.each([["absent", undefined], ["empty", []]])("falls back to the generic opening when the note is %s", (_name, builderNote) => {
    const { container } = render(<HowItWorksOpening name="Jordan Example" builderNote={builderNote} photoUrl="/api/photo?v=1" intro="Generic opening." />);
    expect(screen.getByText("Generic opening.")).toBeInTheDocument();
    expect(screen.queryByRole("note")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByText("Jordan Example")).toBeNull();
  });
});

describe("HowItWorksArticle", () => {
  const show = (mode: "whole" | "wide" | "jev") => {
    const copy = howItWorksCopy(mode);
    return { copy, ...render(<HowItWorksArticle copy={copy} opening={
      <>
        <HowItWorksSummary items={copy.summary("  Jordan Example")} />
        <HowItWorksContents sections={copy.sections} />
        <HowItWorksOpening name="Jordan Example" builderNote={["Opening slot."]} intro={copy.intro} />
      </>
    } />) };
  };

  it("has the title, standfirst and opening before the first section", () => {
    const { copy, container } = show("wide");
    expect(screen.getByRole("heading", { level: 1, name: "How AI-CV works" })).toBeInTheDocument();
    const text = container.textContent ?? "";
    expect(text.indexOf(copy.standfirst)).toBeGreaterThan(-1);
    expect(text.indexOf(copy.standfirst)).toBeLessThan(text.indexOf("Opening slot."));
    const firstSection = screen.getAllByRole("heading", { level: 2 })[0];
    expect(screen.getByText("Opening slot.").compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(["whole", "wide", "jev"] as const)("numbers every section of %s in order, keeping heading names clean", (mode) => {
    const { copy, container } = show(mode);
    const titles = [...copy.sections.map((s) => s.title), "Your questions and privacy", "What to keep in mind", "What’s next"];
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(titles.length);
    const eyebrows = [...container.querySelectorAll("h2 > [aria-hidden='true']")].map((e) => e.textContent);
    expect(eyebrows).toEqual(titles.map((_, i) => String(i + 1).padStart(2, "0")));
    for (const t of titles) expect(screen.getByRole("heading", { level: 2, name: t })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 });
    const links = within(screen.getByRole("navigation", { name: "On this page" })).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(titles);
    expect(links.map((link) => link.getAttribute("href"))).toEqual(sections.map((heading) => `#${heading.id}`));
    expect(new Set(sections.map((heading) => heading.id)).size).toBe(sections.length);
    expect(links.find((link) => link.textContent === "Your questions and privacy")).toHaveAttribute("href", "#privacy");
  });

  it.each([
    ["whole", "Anthropic"],
    ["wide", "Anthropic and Voyage AI"],
    ["jev", "Anthropic, Voyage AI and TypeSafe"],
  ] as const)("shows the %s summary before the builder's note", (mode, providers) => {
    show(mode);
    const answers = screen.getByText("Answers come only from Jordan’s own career notes, not the web.");
    const list = answers.closest("ul")!;
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Answers come only from Jordan’s own career notes, not the web.",
      "It’s built to say when the notes don’t cover a question, but answers can still contain mistakes.",
      `Your questions are sent to ${providers} to produce answers, so don’t share anything confidential.`,
    ]);
    // Summary, then the jump links, then the builder's note.
    const contents = screen.getByRole("navigation", { name: "On this page" });
    expect(list.nextElementSibling).toBe(contents);
    expect(contents.nextElementSibling).toBe(screen.getByRole("note"));
  });

  it.each(["whole", "wide", "jev"] as const)("draws the %s flow as a figure with a caption, a text alternative and a legend", (mode) => {
    const { copy } = show(mode);
    const drawing = screen.getByRole("img", { name: copy.diagramLabel });
    const figure = drawing.closest("figure")!;
    expect(within(figure).getByText(copy.diagramCaption)).toBeInTheDocument();
    for (const box of [...(copy.indexBoxes ?? []), ...copy.boxes, ...(copy.outcome ? [copy.outcome] : [])]) {
      expect(within(drawing).getByText(box.title)).toBeInTheDocument();
      expect(within(drawing).getByText(box.note)).toBeInTheDocument();
    }
    const legend = within(figure).getByRole("list", { name: "Legend" });
    expect(within(legend).getAllByRole("listitem").map((li) => li.textContent)).toEqual(copy.legend.map((l) => l.label));
  });

  it("wide labels both rows and the link between them", () => {
    const { copy } = show("wide");
    const drawing = screen.getByRole("img", { name: copy.diagramLabel });
    expect(within(drawing).getByText("When the notes change")).toBeInTheDocument();
    expect(within(drawing).getByText("On every question")).toBeInTheDocument();
    expect(within(drawing).getByText(copy.indexLink!)).toBeInTheDocument();
  });

  it("keeps every disclosure and the limits paragraph on the page", () => {
    const { copy, container } = show("jev");
    const text = container.textContent ?? "";
    for (const p of [...copy.privacy, copy.limits]) expect(text).toContain(p);
    for (const n of copy.next) expect(text).toContain(n.text);
  });
});
