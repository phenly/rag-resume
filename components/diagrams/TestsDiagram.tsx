import type { TestsDiagram as TestsCopy } from "@/lib/how-it-works-copy";
import styles from "./diagrams.module.css";

/** A tick or a cross. The word beside it carries the meaning; the shape and colour repeat it. */
function Check({ pass }: { pass: boolean }) {
  return (
    <svg className={styles.check} data-check={pass ? "pass" : "miss"} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={pass ? "M3 8.5 6.5 12 13 4.5" : "M4 4l8 8M12 4l-8 8"} />
    </svg>
  );
}

/** Two tracks: what search supplied against the passages a question needs, and written answers against a grader. */
export function TestsDiagram({ copy }: { copy: TestsCopy }) {
  const { retrieval, answers } = copy;
  return (
    <div className={styles.tracks}>
      <div className={styles.track}>
        <span className={styles.rowLabel}>{retrieval.title}</span>
        <span className={styles.boxNote}>{retrieval.note}</span>
        <div className={styles.sheet}>
          <span className={styles.ask}>{retrieval.question}</span>
          <span className={styles.extraLabel} data-plain="true">{retrieval.neededLabel}</span>
          {retrieval.needed.map((n) => (
            <span key={n.passage} className={styles.checkRow} data-pass={n.supplied}>
              <Check pass={n.supplied} />
              <span className={styles.checkText}>{n.passage}</span>
              <span className={styles.checkState}>{n.supplied ? retrieval.supplied : retrieval.missing}</span>
            </span>
          ))}
          <span className={styles.verdict}>{retrieval.verdict}</span>
        </div>
      </div>
      <div className={styles.track}>
        <span className={styles.rowLabel}>{answers.title}</span>
        <span className={styles.boxNote}>{answers.note}</span>
        {answers.cases.map((c, i) => (
          <div key={c.kind} className={styles.sheet} data-dashed={i > 0}>
            <span className={styles.extraLabel} data-plain="true">{c.kind}</span>
            <span className={styles.ask}>{c.question}</span>
            <span className={styles.checkRow} data-pass="true">
              <Check pass />
              <span className={styles.checkText}>{c.expected}</span>
              <span className={styles.checkState}>{answers.pass}</span>
            </span>
          </div>
        ))}
        <span className={styles.boxNote}>{answers.grader}</span>
      </div>
    </div>
  );
}
