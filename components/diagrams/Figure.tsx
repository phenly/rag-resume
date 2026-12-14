import type { ReactNode } from "react";
import type { DiagramTone } from "@/lib/how-it-works-copy";
import styles from "./diagrams.module.css";

/**
 * Frame shared by every diagram: the drawing, an optional legend and a visible caption.
 * The drawing is one image to assistive technology, described by `alt`, which must state the same facts.
 */
export function Figure({ caption, alt, legend, children }: {
  caption: string;
  alt: string;
  legend?: { tone: DiagramTone; label: string }[];
  children: ReactNode;
}) {
  return (
    <figure className={styles.figure}>
      <div className={styles.drawing} role="img" aria-label={alt}>{children}</div>
      {legend && legend.length > 0 && (
        // role="list": Safari drops the list role when list-style is none.
        <ul className={styles.legend} role="list" aria-label="Legend">
          {legend.map((item) => (
            <li key={item.tone} className={styles.legendItem}>
              <span className={styles.swatch} data-tone={item.tone} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  );
}
