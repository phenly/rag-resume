"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const KEY = "cvai-invite";

/**
 * Keeps ?invite=<code> in the address bar on every page, so a URL copied from any page still carries the invite.
 * The code comes from the link the visitor opened (the cookie is httpOnly) and is remembered in this browser.
 */
export function InviteUrlKeeper() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const fromUrl = url.searchParams.get("invite");
      if (fromUrl) {
        localStorage.setItem(KEY, fromUrl);
        return;
      }
      const saved = localStorage.getItem(KEY);
      if (!saved) return;
      url.searchParams.set("invite", saved);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // Storage can be blocked; the cookie still admits this visitor.
    }
  }, [pathname]);
  return null;
}
