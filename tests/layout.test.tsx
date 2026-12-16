import { describe, it, expect } from "vitest";
import type { ReactElement } from "react";
import RootLayout from "@/app/layout";

describe("root layout fonts", () => {
  it("exposes the serif and sans web fonts as CSS variables on <html>", () => {
    const html = RootLayout({ children: null } as never) as ReactElement<{ lang: string; className?: string }>;
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
    // vitest.setup.ts mocks next/font/google: each font's `variable` class is "font-var" + its CSS variable name.
    const classes = (html.props.className ?? "").split(/\s+/);
    expect(classes).toEqual([
      "font-var--font-newsreader",
      "font-var--font-inter",
      "font-var--font-space-grotesk",
      "font-var--font-plex-sans",
    ]);
  });
});
