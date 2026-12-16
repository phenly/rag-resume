"use client";

import { useSyncExternalStore } from "react";
import { isSkin, SKIN_STORAGE_KEY, type Skin } from "@/lib/skin";
import { MoonIcon, SunIcon } from "./SidebarIcons";
import styles from "./SideMenu.module.css";

const LABELS: Record<Skin, string> = { cvai: "Paper (Light)", pixelbytes: "Digital (Dark)" };

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin"] });
  return () => observer.disconnect();
}

function currentSkin(): Skin {
  const value = document.documentElement.dataset.skin;
  return isSkin(value) ? value : "cvai";
}

function applySkin(next: Skin) {
  document.documentElement.dataset.skin = next;
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, next);
  } catch {
    // Storage blocked: the choice still applies until the page reloads.
  }
}

/** Switches the whole site's look; the visitor's choice is remembered in this browser only. */
export function SkinToggle() {
  const skin = useSyncExternalStore(subscribe, currentSkin, () => "cvai");
  const next = skin === "cvai" ? "pixelbytes" : "cvai";
  const label = `Switch to ${LABELS[next]}`;

  return (
    <button
      type="button"
      className={`${styles.iconButton} ${styles.skinToggle}`}
      aria-label={label}
      title={label}
      onClick={() => applySkin(next)}
    >
      <MoonIcon />
      <SunIcon />
    </button>
  );
}
