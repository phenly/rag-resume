"use client";

import { useSyncExternalStore } from "react";
import { isSkin, SKIN_STORAGE_KEY, type Skin } from "@/lib/skin";
import styles from "./SkinToggle.module.css";

const LABELS: Record<Skin, string> = { cvai: "Paper (Light)", pixelbytes: "Digital (Dark)" };

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin"] });
  return () => observer.disconnect();
}

function currentSkin(): Skin | null {
  const value = document.documentElement.dataset.skin;
  return isSkin(value) ? value : null;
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
  // null during server render and hydration: no option shows as pressed until the real value is known.
  const skin = useSyncExternalStore(subscribe, currentSkin, () => null);

  return (
    <div className={styles.toggle} role="group" aria-label="Site style">
      <span className={styles.label} aria-hidden="true">Style</span>
      <div className={styles.options}>
        {(Object.keys(LABELS) as Skin[]).map((option) => (
          <button
            key={option}
            type="button"
            className={styles.option}
            aria-pressed={skin === option}
            onClick={() => applySkin(option)}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>
    </div>
  );
}
