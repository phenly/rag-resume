import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HowItWorksArticle } from "@/components/HowItWorksArticle";
import { howItWorksCopy, nearestPassages, type HowItWorksMode } from "@/lib/how-it-works-copy";

const MODES = ["whole", "wide", "jev"] as const;
const show = (mode: HowItWorksMode) => {
  const copy = howItWorksCopy(mode);
  return { copy, ...render(<HowItWorksArticle copy={copy} opening={<p>Opening slot.</p>} />) };
};
/** The figure whose drawing carries this text alternative. */
const figureOf = (alt: string) => screen.getByRole("img", { name: alt }).closest("figure")!;

describe("diagram data", () => {
  it.each(MODES)("%s has the resume-versus-archive diagram, with no counts of entries", (mode) => {
    const d = howItWorksCopy(mode).archiveDiagram;
    expect(d.caption).toMatch(/resume keeps the headlines/i);
    expect(d.caption).toMatch(/archive keeps the story/i);
    expect(d.resume.headlines.length).toBeGreaterThanOrEqual(3);
    // The picked archive entry is the story behind one of the resume's headlines.
    expect(d.resume.headlines).toContain(d.archive.picked);
    expect(JSON.stringify(d)).not.toMatch(/\d/);
    for (const fact of [d.resume.title, d.archive.title, d.question, d.story]) expect(d.alt).toContain(fact);
  });

  it("only wide has the privacy-layer and meaning-space diagrams, each under its own section", () => {
    for (const mode of ["whole", "jev"] as const) {
      const copy = howItWorksCopy(mode);
      expect(copy.privacyLayerDiagram).toBeUndefined();
      expect(copy.meaningSpaceDiagram).toBeUndefined();
      expect(copy.sections.some((s) => s.figure)).toBe(false);
    }
    const wide = howItWorksCopy("wide");
    expect(wide.privacyLayerDiagram).toBeDefined();
    expect(wide.meaningSpaceDiagram).toBeDefined();
    expect(wide.sections.filter((s) => s.figure).map((s) => [s.title, s.figure])).toEqual([
      ["Before any question: building the index", "privacyLayer"],
      ["What an embedding is", "meaningSpace"],
    ]);
  });

  it("the privacy layer marks four parts before and leaves two replacements and a context line after", () => {
    const d = howItWorksCopy("wide").privacyLayerDiagram!;
    const marks = (parts: { mark?: string }[]) => parts.map((p) => p.mark).filter(Boolean);
    expect([...marks(d.before.body), ...d.before.extras.map((e) => e.mark)]).toEqual(["customer", "colleague", "internal", "source"]);
    expect(marks(d.after.body)).toEqual(["customer", "colleague"]);
    expect(d.after.context.text).not.toBe("");
    // Unmarked text passes through the export unchanged; marked text does not.
    const plain = (parts: { text: string; mark?: string }[]) => parts.filter((p) => !p.mark).map((p) => p.text);
    expect(plain(d.after.body)).toEqual(plain(d.before.body));
    const after = JSON.stringify(d.after);
    for (const p of d.before.body.filter((p) => p.mark)) expect(after).not.toContain(p.text);
    for (const e of d.before.extras) expect(after).not.toContain(e.text);
    // One filter action for each change the drawing shows.
    expect(d.filter.actions).toHaveLength(5);
    for (const fact of [d.before.title, d.filter.title, d.after.title, ...d.filter.actions]) expect(d.alt).toContain(fact);
  });

  it("the privacy-layer example is the sample corpus's fictional world", () => {
    const d = howItWorksCopy("wide").privacyLayerDiagram!;
    expect(d.after.context.text).toContain("Gullwing Freight Labs");
  });

  it("meaning space has about thirty passage dots, three labelled clusters and one question joined to its nearest handful", () => {
    const d = howItWorksCopy("wide").meaningSpaceDiagram!;
    expect(d.clusters.map((c) => c.label)).toEqual(["pricing work", "team leadership", "AI products"]);
    const dots = [...d.clusters.flatMap((c) => c.points), ...d.scattered];
    expect(dots.length).toBeGreaterThanOrEqual(28);
    expect(dots.length).toBeLessThanOrEqual(32);
    for (const [x, y] of [...dots, [d.question.x, d.question.y]]) {
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(d.width);
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(d.height);
    }
    const near = nearestPassages(d);
    expect(near).toHaveLength(d.nearest);
    // The question sits by the AI cluster: every nearest passage is one of that cluster's.
    const ai = d.clusters[2].points;
    for (const p of near) expect(ai).toContainEqual(p);
    expect(d.caption).toMatch(/near each other even when they share no words/);
    expect(d.caption).toContain("1,024 dimensions");
    expect(d.caption).toMatch(/flattened/);
    for (const fact of [...d.clusters.map((c) => c.label), d.question.label, "1,024"]) expect(d.alt).toContain(fact);
  });

  it("the dimension count in the picture matches the one in the text", () => {
    const wide = howItWorksCopy("wide");
    expect(JSON.stringify(wide.sections)).toContain("a list of 1,024 numbers");
  });
});

describe("diagrams on the page", () => {
  it.each(MODES)("%s draws the resume and the archive straight after the opening", (mode) => {
    const { copy, container } = show(mode);
    const d = copy.archiveDiagram;
    const figure = figureOf(d.alt);
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const t of [d.resume.title, d.archive.title, d.question, d.story, ...d.resume.headlines]) {
      expect(within(figure).getAllByText(t).length).toBeGreaterThan(0);
    }
    const text = container.textContent ?? "";
    expect(text.indexOf("Opening slot.")).toBeLessThan(text.indexOf(d.caption));
    expect(text.indexOf(d.caption)).toBeLessThan(text.indexOf(copy.sections[0].title));
  });

  it("wide draws the privacy layer inside the index section", () => {
    const { copy } = show("wide");
    const d = copy.privacyLayerDiagram!;
    const figure = figureOf(d.alt);
    expect(figure.closest("section")).toHaveTextContent("Before any question: building the index");
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const p of [...d.before.body, ...d.after.body].filter((p) => p.mark)) expect(within(figure).getByText(p.text)).toBeInTheDocument();
    for (const e of d.before.extras) expect(within(figure).getByText(e.text)).toBeInTheDocument();
    for (const a of d.filter.actions) expect(within(figure).getByText(a)).toBeInTheDocument();
    expect(within(figure).getByText(d.after.context.text)).toBeInTheDocument();
    // The bullet list it illustrates is still there.
    expect(figure.closest("section")).toHaveTextContent("Customer names are replaced with generic descriptions");
  });

  it("wide draws meaning space inside the embedding section", () => {
    const { copy } = show("wide");
    const d = copy.meaningSpaceDiagram!;
    const figure = figureOf(d.alt);
    expect(figure.closest("section")).toHaveTextContent("What an embedding is");
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const c of d.clusters) expect(within(figure).getByText(c.label)).toBeInTheDocument();
    expect(within(figure).getByText(d.question.label)).toBeInTheDocument();
    const dots = d.clusters.flatMap((c) => c.points).length + d.scattered.length;
    expect(figure.querySelectorAll("circle[data-dot='passage']")).toHaveLength(dots);
    expect(figure.querySelectorAll("circle[data-dot='question']")).toHaveLength(1);
    expect(figure.querySelectorAll("line")).toHaveLength(d.nearest);
  });

  it.each([["whole", 2], ["jev", 2], ["wide", 4]] as const)("%s has %i figures, each with a caption and a text alternative", (mode, count) => {
    show(mode);
    const figures = screen.getAllByRole("figure");
    expect(figures).toHaveLength(count);
    for (const f of figures) {
      expect(f.querySelector("figcaption")?.textContent).not.toBe("");
      expect(within(f).getByRole("img").getAttribute("aria-label")).not.toBe("");
    }
  });
});
