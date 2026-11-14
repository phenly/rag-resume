import type { CSSProperties } from "react";
import type { RequestDiagram as RequestCopy } from "@/lib/how-it-works-copy";
import styles from "./diagrams.module.css";

/** The closest passages as ranked bars that shorten and fade, then a cut line and the unsent rest. */
function Passages({ passages }: { passages: RequestCopy["passages"] }) {
  const sent = Array.from({ length: passages.bars }, (_, i) => i);
  const rest = Array.from({ length: passages.restBars }, (_, i) => i);
  return (
    <div className={styles.ranked}>
      {sent.map((i) => (
        <span key={i} className={styles.rankRow}>
          <span className={styles.rankBar} data-bar="sent" style={{ "--rank": i / passages.bars } as CSSProperties} />
          {i === 0 && <span className={styles.rankLabel}>{passages.first}</span>}
          {i === sent.length - 1 && <span className={styles.rankLabel}>{passages.last}</span>}
        </span>
      ))}
      <span className={styles.cut}>{passages.cut}</span>
      {rest.map((i) => (
        <span key={i} className={styles.rankRow}>
          <span className={styles.rankBar} data-bar="rest" style={{ "--rank": (passages.bars + i) / passages.bars } as CSSProperties} />
          {i === 0 && <span className={styles.rankLabel} data-rest="true">{passages.rest}</span>}
        </span>
      ))}
    </div>
  );
}

/** What Claude receives for one question, as a stack of layers. */
export function RequestDiagram({ copy }: { copy: RequestCopy }) {
  return (
    <div className={styles.request}>
      <span className={styles.rowLabel} data-tone="question">{copy.title}</span>
      {copy.layers.map((layer) => (
        <div key={layer.kind} className={styles.layer} data-kind={layer.kind}>
          <span className={styles.layerHead}>
            <span className={styles.boxTitle}>{layer.title}</span>
            {layer.tag && <span className={styles.tag}>{layer.tag}</span>}
          </span>
          <span className={styles.boxNote}>{layer.note}</span>
          {layer.kind === "passages" && <Passages passages={copy.passages} />}
        </div>
      ))}
    </div>
  );
}
