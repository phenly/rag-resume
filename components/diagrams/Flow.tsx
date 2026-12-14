import { Fragment, type CSSProperties } from "react";
import type { DiagramTone, HowItWorksBox } from "@/lib/how-it-works-copy";
import styles from "./diagrams.module.css";

/** Points right; the stylesheet turns it to point down when a row stacks on a phone. */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg className={className ?? styles.arrow} viewBox="0 0 20 12" aria-hidden="true" focusable="false">
      <path d="M1 6h16M12 1.5 17.5 6 12 10.5" />
    </svg>
  );
}

/** A row of steps joined by arrows. Below 640px it becomes a vertical stack with downward arrows. */
export function FlowRow({ boxes, tone }: { boxes: HowItWorksBox[]; tone: DiagramTone }) {
  return (
    <div className={styles.row}>
      {boxes.map((box, i) => (
        <Fragment key={box.title}>
          {i > 0 && <Arrow />}
          <div className={styles.box} data-tone={box.tone ?? tone}>
            <span className={styles.boxTitle}>{box.title}</span>
            <span className={styles.boxNote}>{box.note}</span>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/**
 * The per-question flow. With `indexBoxes`, a first row shows the work done when the notes change, and a
 * connector runs from its last box to the second box of the flow.
 */
export function FlowDiagram({ boxes, indexBoxes, rowLabels, indexLink }: {
  boxes: HowItWorksBox[];
  indexBoxes?: HowItWorksBox[];
  rowLabels?: { notes: string; question: string };
  indexLink?: string;
}) {
  if (!indexBoxes) return <FlowRow boxes={boxes} tone="question" />;
  // The stylesheet places the connector from these counts, so it follows the boxes at any width.
  const ends = { "--from-count": indexBoxes.length, "--from-index": indexBoxes.length - 1, "--to-count": boxes.length, "--to-index": 1 } as CSSProperties;
  return (
    <div className={styles.flow}>
      {rowLabels && <span className={styles.rowLabel} data-tone="notes">{rowLabels.notes}</span>}
      <FlowRow boxes={indexBoxes} tone="notes" />
      <div className={styles.link} style={ends}>
        <span className={styles.linkOut} />
        <span className={styles.linkIn} />
        {indexLink && (
          <span className={styles.linkLabel}>
            <Arrow className={styles.linkArrow} />
            {indexLink}
          </span>
        )}
        {rowLabels && <span className={styles.rowLabel} data-tone="question">{rowLabels.question}</span>}
      </div>
      <FlowRow boxes={boxes} tone="question" />
    </div>
  );
}
