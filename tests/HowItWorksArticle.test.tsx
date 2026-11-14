import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HowItWorksArticle, HowItWorksOpening } from "@/components/HowItWorksArticle";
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
    return { copy, ...render(<HowItWorksArticle copy={copy} opening={<p>Opening slot.</p>} />) };
  };

  it("has the title, standfirst and opening before the first section", () => {
    const { copy, container } = show("wide");
    expect(screen.getByRole("heading", { level: 1, name: "How CV-AI works" })).toBeInTheDocument();
    const text = container.textContent ?? "";
    expect(text.indexOf(copy.standfirst)).toBeGreaterThan(-1);
    expect(text.indexOf(copy.standfirst)).toBeLessThan(text.indexOf("Opening slot."));
    expect(text.indexOf("Opening slot.")).toBeLessThan(text.indexOf(copy.sections[0].title));
  });

  it.each(["whole", "wide", "jev"] as const)("numbers every section of %s in order, keeping heading names clean", (mode) => {
    const { copy, container } = show(mode);
    const titles = [...copy.sections.map((s) => s.title), "Your questions and privacy", "What to keep in mind", "What’s next"];
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(titles.length);
    const eyebrows = [...container.querySelectorAll("h2 > [aria-hidden='true']")].map((e) => e.textContent);
    expect(eyebrows).toEqual(titles.map((_, i) => String(i + 1).padStart(2, "0")));
    for (const t of titles) expect(screen.getByRole("heading", { level: 2, name: t })).toBeInTheDocument();
  });

  it.each(["whole", "wide", "jev"] as const)("draws the %s flow as a figure with a caption, a text alternative and a legend", (mode) => {
    const { copy } = show(mode);
    const figure = screen.getByRole("figure");
    expect(within(figure).getByText(copy.diagramCaption)).toBeInTheDocument();
    const drawing = within(figure).getByRole("img", { name: copy.diagramLabel });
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
