"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { initials } from "@/lib/initials";
import styles from "./HeaderAvatar.module.css";

const DURATION_MS = 420;
const EASING = "cubic-bezier(0.2, 0.7, 0.2, 1)";

type Props = {
  photoUrl?: string;
  name: string;
  /** Returns, once, where the first-screen photo was when the first question was sent. */
  takeFromRect: () => DOMRect | null;
};

/**
 * The candidate's photo in the top bar once a conversation exists. On the first question it
 * glides there from the first-screen photo: one transform-only animation on the compositor, no
 * extra request (the same, already-loaded image URL), skipped for reduced motion or without a
 * start position, so a slow connection never waits on it.
 */
export function HeaderAvatar({ photoUrl, name, takeFromRect }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  useLayoutEffect(() => {
    const from = takeFromRect();
    const el = ref.current;
    if (!from || !el || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const to = el.getBoundingClientRect();
    if (!to.width || !from.width) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const scale = from.width / to.width;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }],
      { duration: DURATION_MS, easing: EASING },
    );
    // Mount only: the glide belongs to the moment the avatar arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return photoUrl && !photoFailed ? (
    // Decorative: the name is already in the heading. Plain <img> for the same reason as EmptyState.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref as RefObject<HTMLImageElement>}
      className={styles.avatar}
      src={photoUrl}
      alt=""
      decoding="async"
      data-header-avatar=""
      onError={() => setPhotoFailed(true)}
    />
  ) : (
    <div ref={ref as RefObject<HTMLDivElement>} className={styles.avatar} aria-hidden="true" data-header-avatar="">
      {initials(name)}
    </div>
  );
}
