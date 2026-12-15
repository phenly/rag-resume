import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AnswerCard } from "@/components/AnswerCard";

describe("AnswerCard", () => {
  it("never renders images or live links from answers", () => {
    const { container } = render(
      <AnswerCard
        text="![x](https://evil.example/a.png) [y](https://evil.example)"
        state={{ status: "complete" }}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(screen.getByText("y")).toBeInTheDocument();
  });

  it("never shows the Based on line, while streaming or complete", () => {
    const text = "Body text.\n\nBased on: Doc A";
    const { rerender } = render(<AnswerCard text={text} state={{ status: "streaming" }} />);
    expect(screen.queryByText(/Based on/)).toBeNull();
    rerender(<AnswerCard text={text} state={{ status: "complete" }} />);
    expect(screen.queryByText(/Based on/)).toBeNull();
    expect(screen.getByText("Body text.")).toBeInTheDocument();
  });

  it("provides a named loading indicator and swaps its spinner for static text under reduced motion", () => {
    const { rerender } = render(<AnswerCard text="" state={{ status: "streaming" }} />);
    const status = screen.getByRole("status", { name: "Working…" });
    expect(status).toHaveTextContent("Working…");
    const css = readFileSync("components/AnswerCard.module.css", "utf8");
    expect(css).toMatch(/\.spinner \{[^}]*animation: spin/);
    expect(css).toMatch(/\.working \{ display: none;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.spinner \{ display: none; animation: none; \}\s*\.working \{ display: inline-block; \}/);
    rerender(<AnswerCard text="x" state={{ status: "complete" }} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps partial text at the length limit and asks for a narrower follow-up", () => {
    render(<AnswerCard text="partial" state={{ status: "incomplete" }} />);
    expect(screen.getByText("partial")).toBeInTheDocument();
    expect(screen.getByText("This answer was cut short. Try a narrower follow-up.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ask again" })).toBeNull();
  });

  it("renders fenced code blocks inside a pre", () => {
    const { container } = render(<AnswerCard text={"Intro\n\n```\nconst x = 1;\n```"} state={{ status: "complete" }} />);
    expect(container.querySelector("pre code")).toHaveTextContent("const x = 1;");
  });
});
