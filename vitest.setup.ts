import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";

// next/font/google only works through the Next.js compiler. In tests each font returns class names that
// name its CSS variable, so a test can check which fonts the layout puts on <html>.
vi.mock("next/font/google", () => {
  const font = (options?: { variable?: string }) => ({
    className: "font-class",
    variable: `font-var${options?.variable ?? ""}`,
    style: { fontFamily: "test-font" },
  });
  return { Inter: font, Newsreader: font, Space_Grotesk: font, IBM_Plex_Sans: font, IBM_Plex_Mono: font };
});

afterEach(async () => {
  // Only the jsdom project has a DOM to clean up.
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
  }
});
