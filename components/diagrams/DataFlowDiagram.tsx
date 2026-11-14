import type { DataFlowDiagram as DataFlowCopy } from "@/lib/how-it-works-copy";
import { Arrow } from "./Flow";
import styles from "./diagrams.module.css";

/** An arrow labelled with what crosses it. */
function Hop({ label }: { label: string }) {
  return (
    <span className={styles.hop}>
      <span className={styles.hopLabel}>{label}</span>
      <span className={styles.hopLine}><Arrow className={styles.hopArrow} /></span>
    </span>
  );
}

/** Your browser, the CV-AI server, then one arrow to each outside service. */
export function DataFlowDiagram({ copy }: { copy: DataFlowCopy }) {
  return (
    <div className={styles.dataFlow}>
      <div className={styles.box} data-tone="question">
        <span className={styles.boxTitle}>{copy.browser.title}</span>
        <span className={styles.boxNote}>{copy.browser.note}</span>
      </div>
      <Hop label={copy.toServer} />
      <div className={styles.box} data-tone="question">
        <span className={styles.boxTitle}>{copy.server.title}</span>
        <span className={styles.boxNote}>{copy.server.note}</span>
      </div>
      <div className={styles.services}>
        {copy.services.map((service) => (
          <div key={service.name} className={styles.service}>
            <Hop label={service.receives} />
            <div className={styles.box} data-tone="service">
              <span className={styles.boxTitle}>{service.name}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
