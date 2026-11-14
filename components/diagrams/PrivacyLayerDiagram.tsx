import type { MarkedText, PrivacyLayerDiagram as PrivacyLayerCopy } from "@/lib/how-it-works-copy";
import { Arrow } from "./Flow";
import styles from "./diagrams.module.css";

function Body({ parts }: { parts: MarkedText[] }) {
  return (
    <p className={styles.sheetText}>
      {parts.map((part) => (part.mark ? <mark key={part.text} className={styles.mark}>{part.text}</mark> : part.text))}
    </p>
  );
}

/** One entry before the export step, the step as a labelled filter, and the passage after it. */
export function PrivacyLayerDiagram({ copy }: { copy: PrivacyLayerCopy }) {
  const { before, filter, after } = copy;
  return (
    <div className={styles.beforeAfter}>
      <div className={styles.stage}>
        <span className={styles.rowLabel}>{before.title}</span>
        <div className={styles.sheet}>
          <span className={styles.boxTitle}>{before.heading}</span>
          <Body parts={before.body} />
          {before.extras.map((extra) => (
            <p key={extra.label} className={styles.extra}>
              <span className={styles.extraLabel}>{extra.label}</span>
              {extra.text}
            </p>
          ))}
        </div>
      </div>
      <Arrow />
      <div className={styles.stage}>
        <span className={styles.rowLabel} data-tone="notes">{filter.title}</span>
        <div className={styles.filter}>
          <span className={styles.boxNote}>{filter.note}</span>
          <ul className={styles.actions}>
            {filter.actions.map((action) => <li key={action}>{action}</li>)}
          </ul>
        </div>
      </div>
      <Arrow />
      <div className={styles.stage}>
        <span className={styles.rowLabel}>{after.title}</span>
        <div className={styles.sheet}>
          <p className={styles.extra}>
            <span className={styles.extraLabel}>{after.context.label}</span>
            {after.context.text}
          </p>
          <Body parts={after.body} />
        </div>
      </div>
    </div>
  );
}
