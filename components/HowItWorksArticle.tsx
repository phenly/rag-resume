import { useId, type ReactNode } from "react";
import { builderNoteLabel, LIMITS_SECTION, NEXT_SECTION, ON_THIS_PAGE, PRIVACY_SECTION, type HowItWorksCopy } from "@/lib/how-it-works-copy";
import { Figure } from "./diagrams/Figure";
import { ArchiveDiagram } from "./diagrams/ArchiveDiagram";
import { DataFlowDiagram } from "./diagrams/DataFlowDiagram";
import { FlowDiagram } from "./diagrams/Flow";
import { MeaningSpaceDiagram } from "./diagrams/MeaningSpaceDiagram";
import { PrivacyLayerDiagram } from "./diagrams/PrivacyLayerDiagram";
import { RequestDiagram } from "./diagrams/RequestDiagram";
import { TestsDiagram } from "./diagrams/TestsDiagram";
import styles from "./HowItWorksArticle.module.css";

/**
 * The opening under the title: the builder's first-person note when the profile has one, otherwise the
 * generic paragraph with no photo or signature.
 */
export function HowItWorksOpening({ name, builderNote, photoUrl, intro }: {
  name?: string;
  builderNote?: string[];
  photoUrl?: string;
  intro: string;
}) {
  const labelId = useId();
  if (!name || !builderNote || builderNote.length === 0) return <p className={styles.intro}>{intro}</p>;
  return (
    <aside className={styles.note} role="note" aria-labelledby={labelId}>
      <div className={styles.noteHead}>
        {photoUrl && (
          // Plain <img>: the source is a local API route, so next/image optimization adds nothing.
          // Empty alt: the label and the signature already name the author.
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.notePhoto} src={photoUrl} alt="" />
        )}
        <p className={styles.noteLabel} id={labelId}>{builderNoteLabel(name)}</p>
      </div>
      {builderNote.map((paragraph) => <p key={paragraph} className={styles.noteText}>{paragraph}</p>)}
      <p className={styles.signature}>{name}</p>
    </aside>
  );
}

export function HowItWorksSummary({ items }: { items: string[] }) {
  return <ul className={styles.list}>{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

/** Jump links to every numbered section; sits right under the summary. */
export function HowItWorksContents({ sections }: Pick<HowItWorksCopy, "sections">) {
  return (
    <nav className={styles.contents} aria-label={ON_THIS_PAGE}>
      <p className={styles.contentsTitle}>{ON_THIS_PAGE}</p>
      <ul className={styles.list}>
        {[...sections, PRIVACY_SECTION, LIMITS_SECTION, NEXT_SECTION].map(({ id, title }) => (
          <li key={id}><a href={`#${id}`}>{title}</a></li>
        ))}
      </ul>
    </nav>
  );
}

function Heading({ number, id, children }: { number: number; id: string; children: ReactNode }) {
  return (
    <h2 className={styles.heading} id={id}>
      <span className={styles.eyebrow} aria-hidden="true">{String(number).padStart(2, "0")}</span>
      {children}
    </h2>
  );
}

/** The How it Works article for one answering mode. `opening` is the slot under the standfirst. */
export function HowItWorksArticle({ copy, opening }: { copy: HowItWorksCopy; opening: ReactNode }) {
  const { sections, privacy, limits, next } = copy;
  const flowBoxes = copy.outcome ? [...copy.boxes, copy.outcome] : copy.boxes;
  let number = 0;
  return (
    <article className={styles.card}>
      <header>
        <h1 className={styles.title}>How AI-CV works</h1>
        <p className={styles.standfirst}>{copy.standfirst}</p>
      </header>
      {opening}
      <Figure caption={copy.archiveDiagram.caption} alt={copy.archiveDiagram.alt}>
        <ArchiveDiagram copy={copy.archiveDiagram} />
      </Figure>

      {sections.map((section) => (
        <section key={section.id}>
          <Heading number={++number} id={section.id}>{section.title}</Heading>
          {section.paragraphs?.map((p) => <p key={p}>{p}</p>)}
          {section.diagram && (
            <Figure caption={copy.diagramCaption} alt={copy.diagramLabel} legend={copy.legend}>
              <FlowDiagram boxes={flowBoxes} indexBoxes={copy.indexBoxes} rowLabels={copy.rowLabels} indexLink={copy.indexLink} />
            </Figure>
          )}
          {section.figure === "privacyLayer" && copy.privacyLayerDiagram && (
            <Figure caption={copy.privacyLayerDiagram.caption} alt={copy.privacyLayerDiagram.alt}>
              <PrivacyLayerDiagram copy={copy.privacyLayerDiagram} />
            </Figure>
          )}
          {section.figure === "meaningSpace" && copy.meaningSpaceDiagram && (
            <Figure caption={copy.meaningSpaceDiagram.caption} alt={copy.meaningSpaceDiagram.alt}>
              <MeaningSpaceDiagram copy={copy.meaningSpaceDiagram} />
            </Figure>
          )}
          {section.figure === "request" && copy.requestDiagram && (
            <Figure caption={copy.requestDiagram.caption} alt={copy.requestDiagram.alt}>
              <RequestDiagram copy={copy.requestDiagram} />
            </Figure>
          )}
          {section.figure === "tests" && copy.testsDiagram && (
            <Figure caption={copy.testsDiagram.caption} alt={copy.testsDiagram.alt}>
              <TestsDiagram copy={copy.testsDiagram} />
            </Figure>
          )}
          {section.steps && (
            <ol className={styles.list}>
              {section.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          )}
          {section.bullets && (
            <ul className={styles.list}>
              {section.bullets.map((b) => <li key={b}>{b}</li>)}
            </ul>
          )}
        </section>
      ))}

      <section>
        <Heading number={++number} id={PRIVACY_SECTION.id}>{PRIVACY_SECTION.title}</Heading>
        {privacy.map((p) => <p key={p}>{p}</p>)}
        <Figure caption={copy.dataFlowDiagram.caption} alt={copy.dataFlowDiagram.alt} legend={copy.dataFlowDiagram.legend}>
          <DataFlowDiagram copy={copy.dataFlowDiagram} />
        </Figure>
      </section>

      <section>
        <Heading number={++number} id={LIMITS_SECTION.id}>{LIMITS_SECTION.title}</Heading>
        <p>{limits}</p>
      </section>

      <section>
        <Heading number={++number} id={NEXT_SECTION.id}>{NEXT_SECTION.title}</Heading>
        <ul className={styles.list}>
          {next.map((n) => (
            <li key={n.title}><strong>{n.title}.</strong> {n.text}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
