import type { CSSProperties } from "react";
import { nearestPassages, type MeaningSpaceDiagram as MeaningSpaceCopy } from "@/lib/how-it-works-copy";
import styles from "./diagrams.module.css";

/**
 * A scatter of passages with the question and its nearest few. The dots are SVG because the geometry is
 * the point; the labels are HTML placed over it so their size does not scale with the drawing.
 */
export function MeaningSpaceDiagram({ copy }: { copy: MeaningSpaceCopy }) {
  const { width, height, clusters, scattered, question } = copy;
  const percent = (value: number, of: number) => `${(value / of) * 100}%`;
  return (
    <div className={styles.space} style={{ aspectRatio: `${width} / ${height}` }}>
      <svg className={styles.spaceDots} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {nearestPassages(copy).map(([x, y]) => (
          <line key={`${x},${y}`} className={styles.spaceLine} x1={question.x} y1={question.y} x2={x} y2={y} />
        ))}
        {[...clusters.flatMap((c) => c.points), ...scattered].map(([x, y]) => (
          <circle key={`${x},${y}`} className={styles.spaceDot} data-dot="passage" cx={x} cy={y} r={1.7} />
        ))}
        <circle className={styles.spaceRing} cx={question.x} cy={question.y} r={4} />
        <circle className={styles.spaceQuestion} data-dot="question" cx={question.x} cy={question.y} r={2.2} />
      </svg>
      {clusters.map((c) => (
        <span key={c.label} className={styles.spaceLabel} style={{ left: percent(c.at[0], width), top: percent(c.at[1], height) }}>{c.label}</span>
      ))}
      {/* Right-aligned so the label ends just left of its dot at any width. */}
      <span
        className={styles.spaceLabel}
        data-question="true"
        style={{ "--dot-x": percent(question.x, width), top: percent(question.y, height) } as CSSProperties}
      >
        {question.label}
      </span>
    </div>
  );
}
