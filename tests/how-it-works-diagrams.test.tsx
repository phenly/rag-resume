import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HowItWorksArticle } from "@/components/HowItWorksArticle";
import { howItWorksCopy, nearestPassages, type HowItWorksMode } from "@/lib/how-it-works-copy";
import { WIDE_SELECTION_CONFIG } from "@/lib/retrieval/wide-select";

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
      ["When you ask a question", "request"],
      ["How it is tested", "tests"],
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
    expect(d.clusters.map((c) => c.label)).toEqual(["Pricing work", "Team leadership", "AI products"]);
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

  it("only wide has the request and two-kinds-of-test diagrams", () => {
    for (const mode of ["whole", "jev"] as const) {
      expect(howItWorksCopy(mode).requestDiagram).toBeUndefined();
      expect(howItWorksCopy(mode).testsDiagram).toBeUndefined();
    }
  });

  it("the request stacks rules, profile, always-sent material, the closest passages, the unsent rest and the question", () => {
    const wide = howItWorksCopy("wide");
    const d = wide.requestDiagram!;
    expect(d.layers.map((l) => l.kind)).toEqual(["rules", "profile", "always", "passages", "question"]);
    expect(d.layers.find((l) => l.kind === "always")!.tag).toBe("On every question");
    expect(d.layers.find((l) => l.kind === "always")!.title).toMatch(/timeline and role summaries/i);
    // The count is the one the retrieval code uses, and the one the text states.
    expect(d.passages.count).toBe(WIDE_SELECTION_CONFIG.retrievedLimit);
    expect(d.layers.find((l) => l.kind === "passages")!.title).toContain(String(d.passages.count));
    expect(JSON.stringify(wide.sections)).toContain(`Up to ${d.passages.count} more passages`);
    expect(d.passages.bars).toBeGreaterThanOrEqual(5);
    expect(d.passages.restBars).toBeGreaterThanOrEqual(2);
    expect(d.passages.cut).toMatch(/not sent/i);
    expect(d.layers.find((l) => l.kind === "question")!.title).toMatch(/question and the accepted conversation/i);
    for (const fact of [...d.layers.map((l) => l.title), d.passages.cut, d.passages.rest]) expect(d.alt).toContain(fact);
  });

  it.each(MODES)("%s shows who sees what: the browser, the server, then exactly the services its privacy text names", (mode) => {
    const copy = howItWorksCopy(mode);
    const d = copy.dataFlowDiagram;
    const expected = { whole: ["Anthropic (Claude)"], wide: ["Voyage AI", "Anthropic (Claude)"], jev: ["Voyage AI", "TypeSafe", "Anthropic (Claude)"] }[mode];
    expect(d.services.map((s) => s.name)).toEqual(expected);
    // Each arrow label is the privacy paragraph's own wording.
    const privacy = copy.privacy.join(" ");
    for (const s of d.services) expect(privacy.toLowerCase()).toContain(`${s.name} receives ${s.receives}`.toLowerCase());
    for (const name of ["Voyage AI", "TypeSafe", "Anthropic"]) {
      if (!expected.some((e) => e.startsWith(name))) expect(JSON.stringify(d)).not.toContain(name);
    }
    // What goes from the browser to the server is what the steps say.
    expect(d.toServer).toContain("the earlier turns of this conversation");
    expect(JSON.stringify(copy.sections)).toContain("the earlier turns of this conversation");
    expect(d.legend.map((l) => l.tone)).toEqual(["question", "service"]);
    for (const fact of [d.browser.title, d.server.title, d.toServer, ...d.services.flatMap((s) => [s.name, s.receives])]) expect(d.alt).toContain(fact);
  });

  it("who sees what: whole sends the archive only to Anthropic, wide the selected evidence, jev adds TypeSafe", () => {
    expect(howItWorksCopy("whole").dataFlowDiagram.services[0].receives).toContain("the career archive");
    const wide = howItWorksCopy("wide").dataFlowDiagram.services;
    expect(wide[0].receives).toMatch(/^Your question and a limited amount of recent conversation context/);
    expect(wide[1].receives).toMatch(/accepted history.*selected career evidence/);
    expect(howItWorksCopy("jev").dataFlowDiagram.services[1].receives).toMatch(/candidate passages and answer rules/);
  });

  it("two kinds of test: needed passages checked with ticks and one miss, and answers graded including a declined one", () => {
    const d = howItWorksCopy("wide").testsDiagram!;
    const needed = d.retrieval.needed;
    expect(needed.length).toBeGreaterThanOrEqual(3);
    expect(needed.filter((n) => !n.supplied)).toHaveLength(1);
    expect(d.retrieval.verdict).toContain(`${needed.length - 1} of ${needed.length}`);
    expect(d.answers.cases).toHaveLength(2);
    expect(d.answers.cases[1].kind).toMatch(/try to break it/i);
    expect(d.answers.cases[1].expected).toMatch(/declined/i);
    for (const fact of [d.retrieval.title, d.answers.title, d.retrieval.verdict, ...d.answers.cases.map((c) => c.expected)]) expect(d.alt).toContain(fact);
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

  it("wide draws what Claude receives inside the question section", () => {
    const { copy } = show("wide");
    const d = copy.requestDiagram!;
    const figure = figureOf(d.alt);
    expect(figure.closest("section")).toHaveTextContent("When you ask a question");
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const l of d.layers) {
      expect(within(figure).getByText(l.title)).toBeInTheDocument();
      expect(within(figure).getByText(l.note)).toBeInTheDocument();
    }
    expect(within(figure).getByText("On every question")).toBeInTheDocument();
    expect(within(figure).getByText(d.passages.cut)).toBeInTheDocument();
    expect(within(figure).getByText(d.passages.rest)).toBeInTheDocument();
    expect(figure.querySelectorAll("[data-bar='sent']")).toHaveLength(d.passages.bars);
    expect(figure.querySelectorAll("[data-bar='rest']")).toHaveLength(d.passages.restBars);
  });

  it.each(MODES)("%s draws who sees what inside the privacy section, with a legend", (mode) => {
    const { copy } = show(mode);
    const d = copy.dataFlowDiagram;
    const figure = figureOf(d.alt);
    expect(figure.closest("section")).toHaveTextContent("Your questions and privacy");
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const t of [d.browser.title, d.server.title, d.toServer, ...d.services.flatMap((s) => [s.name, s.receives])]) {
      expect(within(figure).getByText(t)).toBeInTheDocument();
    }
    expect(figure.querySelectorAll("[data-tone='service']:not([aria-hidden])")).toHaveLength(d.services.length);
    const legend = within(figure).getByRole("list", { name: "Legend" });
    expect(within(legend).getAllByRole("listitem").map((li) => li.textContent)).toEqual(d.legend.map((l) => l.label));
    // The paragraphs it illustrates, including the sharing warning, are still there.
    for (const p of copy.privacy) expect(figure.closest("section")).toHaveTextContent(p);
  });

  it("wide draws the two kinds of test inside the testing section", () => {
    const { copy } = show("wide");
    const d = copy.testsDiagram!;
    const figure = figureOf(d.alt);
    expect(figure.closest("section")).toHaveTextContent("How it is tested");
    expect(within(figure).getByText(d.caption)).toBeInTheDocument();
    for (const t of [d.retrieval.title, d.retrieval.question, d.retrieval.verdict, d.answers.title, d.answers.grader]) {
      expect(within(figure).getByText(t)).toBeInTheDocument();
    }
    for (const n of d.retrieval.needed) expect(within(figure).getByText(n.passage)).toBeInTheDocument();
    expect(figure.querySelectorAll("[data-check='pass']")).toHaveLength(d.retrieval.needed.length - 1 + d.answers.cases.length);
    expect(figure.querySelectorAll("[data-check='miss']")).toHaveLength(1);
    for (const c of d.answers.cases) {
      expect(within(figure).getByText(c.kind)).toBeInTheDocument();
      expect(within(figure).getByText(c.question)).toBeInTheDocument();
      expect(within(figure).getByText(c.expected)).toBeInTheDocument();
    }
  });

  it.each([["whole", 3], ["jev", 3], ["wide", 7]] as const)("%s has %i figures, each with a caption and a text alternative", (mode, count) => {
    show(mode);
    const figures = screen.getAllByRole("figure");
    expect(figures).toHaveLength(count);
    for (const f of figures) {
      expect(f.querySelector("figcaption")?.textContent).not.toBe("");
      expect(within(f).getByRole("img").getAttribute("aria-label")).not.toBe("");
    }
  });
});
