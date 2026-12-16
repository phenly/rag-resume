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

  it("the layout sets the default look on <html>", () => {
    const html = RootLayout({ children: null } as never) as ReactElement<{ "data-skin"?: string }>;
    expect(html.props["data-skin"]).toBe("cvai");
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

  it("the icon button switches both ways and remembers the choice", async () => {
    document.documentElement.dataset.skin = "cvai";
    render(<SkinToggle />);
    const toggle = screen.getByRole("button", { name: "Switch to Digital (Dark)" });
    expect(toggle).toHaveAttribute("title", "Switch to Digital (Dark)");
    await act(async () => { fireEvent.click(toggle); });
    expect(document.documentElement.dataset.skin).toBe("pixelbytes");
    expect(localStorage.getItem(SKIN_STORAGE_KEY)).toBe("pixelbytes");
    expect(toggle).toHaveAccessibleName("Switch to Paper (Light)");
    expect(toggle).toHaveAttribute("title", "Switch to Paper (Light)");
    await act(async () => { fireEvent.click(toggle); });
    expect(document.documentElement.dataset.skin).toBe("cvai");
    expect(localStorage.getItem(SKIN_STORAGE_KEY)).toBe("cvai");
    expect(toggle).toHaveAccessibleName("Switch to Digital (Dark)");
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
