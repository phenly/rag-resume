"use client";

import { useState } from "react";
import styles from "./ExampleQuestions.module.css";

type DisclosureProps = {
  label: string;
  id: string;
  questions: string[];
  variant: "ask" | "break";
  disabled: boolean;
  onPick: (question: string) => void;
};

function QuestionDisclosure({ label, id, questions, variant, disabled, onPick }: DisclosureProps) {
  const [show, setShow] = useState(false);

  if (questions.length === 0) return null;

  const breakIt = variant === "break";
  return (
    <div>
      <button
        type="button"
        className={styles.disclosure}
        aria-expanded={show}
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus();
          setShow((v) => !v);
        }}
      >
        {label} ({questions.length})
        <svg className={styles.chevron} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
          <path d={show ? "m3.5 5.25 3.5 3.5 3.5-3.5" : "m5.25 3.5 3.5 3.5-3.5 3.5"} />
        </svg>
      </button>
      <div id={id} className={styles.chips} role="group" aria-label={label} hidden={!show}>
        {show && questions.map((q) => (
          <button key={q} type="button" className={`${styles.chip} ${breakIt ? styles.breakChip : ""}`} disabled={disabled} onClick={() => onPick(q)}>{q}</button>
        ))}
      </div>
    </div>
  );
}

type Props = { questions: string[]; disabled: boolean; onPick: (question: string) => void };

export function TryAskingQuestions(props: Props) {
  return <QuestionDisclosure {...props} label="Try asking" id="try-asking-chips" variant="ask" />;
}

export function BreakItQuestions({ breakItQuestions, ...rest }: Omit<Props, "questions"> & { breakItQuestions: string[] }) {
  return <QuestionDisclosure {...rest} questions={breakItQuestions} label="Try to break it" id="break-it-chips" variant="break" />;
}
