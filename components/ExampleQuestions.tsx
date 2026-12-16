"use client";

import { useState } from "react";
import { SidebarIcon } from "./SidebarIcons";
import styles from "./SideMenu.module.css";

type Props = {
  label: string;
  id: string;
  questions: string[];
  defaultOpen: boolean;
  disabled: boolean;
  onPick: (question: string) => void;
};

export function ExampleQuestions({ label, id, questions, defaultOpen, disabled, onPick }: Props) {
  const [open, setOpen] = useState<boolean | null>(null);
  const expanded = open ?? defaultOpen;

  if (questions.length === 0) return null;

  return (
    <div>
      <button
        type="button"
        className={styles.disclosure}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(!expanded);
        }}
      >
        {label}
        <SidebarIcon small><path d="m9 5 7 7-7 7" /></SidebarIcon>
      </button>
      <div id={id} className={styles.questionList} role="group" aria-label={label} hidden={!expanded}>
        {questions.map((question) => (
          <button
            key={question}
            type="button"
            className={styles.question}
            title={question}
            disabled={disabled}
            onClick={() => onPick(question)}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}
