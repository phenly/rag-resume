import type { ArchiveDiagram as ArchiveDiagramCopy } from "@/lib/how-it-works-copy";
import { Arrow } from "./Flow";
import styles from "./diagrams.module.css";

/** Placeholder lines of text. */
function Lines({ count }: { count: number }) {
  return <>{Array.from({ length: count }, (_, i) => <span key={i} className={styles.line} />)}</>;
}

// Unreadable entries above and below the picked one: the archive is a tall stack whatever its real size.
const ENTRIES_ABOVE = 3;
const ENTRIES_BELOW = 4;

/** A two-page resume beside the archive: the question goes into the archive and the story comes out. */
export function ArchiveDiagram({ copy }: { copy: ArchiveDiagramCopy }) {
  const { resume, archive } = copy;
  const entry = (key: number) => <span key={key} className={styles.entry}><Lines count={1} /></span>;
  return (
    <div className={styles.versus}>
      <div className={styles.versusSide}>
        <span className={styles.rowLabel}>{resume.title}</span>
        <div className={styles.pages}>
          <div className={styles.page}>
            {resume.headlines.map((headline) => (
              <span key={headline} className={styles.headline}>{headline}<Lines count={2} /></span>
            ))}
          </div>
          <div className={styles.page}><Lines count={9} /></div>
        </div>
        <span className={styles.boxNote}>{resume.note}</span>
      </div>
      <div className={styles.versusSide}>
        <span className={styles.rowLabel}>{archive.title}</span>
        <span className={styles.ask}>{copy.question}</span>
        <Arrow className={styles.arrowDown} />
        <div className={styles.stack}>
          {Array.from({ length: ENTRIES_ABOVE }, (_, i) => entry(i))}
          <span className={styles.entry} data-picked="true">{archive.picked}</span>
          {Array.from({ length: ENTRIES_BELOW }, (_, i) => entry(i))}
        </div>
        <span className={styles.boxNote}>{archive.note}</span>
        <Arrow className={styles.arrowDown} />
        <span className={styles.box} data-tone="question">{copy.story}</span>
      </div>
    </div>
  );
}
