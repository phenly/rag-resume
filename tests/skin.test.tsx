import { act, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import RootLayout from "@/app/layout";
import { SkinToggle } from "@/components/SkinToggle";
import { defaultSkin, SKIN_BOOT_SCRIPT, SKIN_STORAGE_KEY } from "@/lib/skin";

afterEach(() => {
  delete document.documentElement.dataset.skin;
  localStorage.clear();
});

describe("site look", () => {
  it("defaults to cvai and accepts only known looks from CVAI_SKIN", () => {
    expect(defaultSkin({})).toBe("cvai");
    expect(defaultSkin({ CVAI_SKIN: "pixelbytes" })).toBe("pixelbytes");
    expect(defaultSkin({ CVAI_SKIN: " pixelbytes " })).toBe("pixelbytes");
    expect(defaultSkin({ CVAI_SKIN: "neon" })).toBe("cvai");
  });

  it("the layout sets the default look on <html> and loads the PixelBytes fonts as variables", () => {
    const html = RootLayout({ children: null } as never) as ReactElement<{ className?: string; "data-skin"?: string }>;
    expect(html.props["data-skin"]).toBe("cvai");
    const classes = (html.props.className ?? "").split(/\s+/);
    for (const v of ["--font-space-grotesk", "--font-plex-sans", "--font-plex-mono"]) expect(classes).toContain(`font-var${v}`);
  });

  it("the boot script applies a saved look and ignores unknown values", () => {
    document.documentElement.dataset.skin = "cvai";
    localStorage.setItem(SKIN_STORAGE_KEY, "pixelbytes");
    new Function(SKIN_BOOT_SCRIPT)();
    expect(document.documentElement.dataset.skin).toBe("pixelbytes");
    localStorage.setItem(SKIN_STORAGE_KEY, "<script>");
    document.documentElement.dataset.skin = "cvai";
    new Function(SKIN_BOOT_SCRIPT)();
    expect(document.documentElement.dataset.skin).toBe("cvai");
  });

  it("the toggle shows the current look, switches the whole page and remembers the choice", async () => {
    document.documentElement.dataset.skin = "cvai";
    render(<SkinToggle />);
    const group = screen.getByRole("group", { name: "Site style" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Paper (Light)" })).toHaveAttribute("aria-pressed", "true");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Digital (Dark)" })); });
    expect(document.documentElement.dataset.skin).toBe("pixelbytes");
    expect(localStorage.getItem(SKIN_STORAGE_KEY)).toBe("pixelbytes");
    expect(screen.getByRole("button", { name: "Digital (Dark)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Paper (Light)" })).toHaveAttribute("aria-pressed", "false");
  });

  it("the PixelBytes block overrides every colour and font token the default look defines", () => {
    const css = readFileSync("app/theme.css", "utf8");
    const block = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    const names = (text: string, re: RegExp) => new Set([...text.matchAll(re)].map((m) => m[1]));
    const tokenRe = /(--(?:color|font)-[a-z-]+)\s*:/g;
    const base = names(block(":root"), tokenRe);
    const skin = names(block(':root[data-skin="pixelbytes"]'), tokenRe);
    for (const name of base) {
      if (name.startsWith("--font-size")) continue;
      expect(skin, name).toContain(name);
    }
  });
});
