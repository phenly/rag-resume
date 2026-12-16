import Markdown from "react-markdown";
import { splitBasedOn } from "@/lib/answer-format";
import type { StreamFailure } from "@/lib/events";
import styles from "./AnswerCard.module.css";
import invitation from "./InvitationLink.module.css";

export type AnswerState =
  | { status: "streaming" | "complete" | "incomplete" | "refused" }
  | { status: "invite"; linkedinUrl?: string }
  | { status: "error"; failure: { reason: StreamFailure } | { reason: "http"; message: string } };

export function AnswerCard({ text, state, firstName, onRetry, retryDisabled }: {
  text: string;
  state: AnswerState;
  firstName?: string;
  onRetry?: () => void;
  retryDisabled?: boolean;
}) {
  const { status } = state;
  // The model's trailing "Based on:" line stays in the raw answer text but is not shown.
  const { body } = splitBasedOn(text);
  return (
    <section className={styles.card} data-message="answer" aria-busy={status === "streaming"}>
      <span className="sr-only">Answer:</span>
      {body && (
        <div className={styles.body}>
          <Markdown disallowedElements={["img"]} components={{ a: "span" }}>
            {body}
          </Markdown>
        </div>
      )}
      {status === "streaming" && (
        <span role="status" aria-label="Working…">
          <span className={styles.spinner} aria-hidden="true" />
          <span className={styles.working} aria-hidden="true">Working…</span>
        </span>
      )}
      {status === "incomplete" && <p className={styles.muted}>This answer was cut short. Try a narrower follow-up.</p>}
      {status === "refused" && <p className={styles.muted}>This question was declined.</p>}
      {status === "invite" && (
        <div className={styles.body}>
          {state.linkedinUrl ? (
            <>
              <p>Asking questions needs an invitation link. Message me on LinkedIn and I’ll send you one.</p>
              <a className={invitation.link} href={state.linkedinUrl} target="_blank" rel="noopener noreferrer">
                Message {firstName} on LinkedIn
              </a>
            </>
          ) : (
            <p>Asking questions needs an invitation link. Ask the person who shared this site with you for one.</p>
          )}
        </div>
      )}
      {status === "error" && (
        <div className={styles.error}>
          <p className={styles.errorMessage} role="alert">
            {state.failure.reason === "http" ? state.failure.message
              : state.failure.reason === "unavailable" ? "The answer service is unavailable right now."
              : "The connection dropped."}
          </p>
          {onRetry && <button className={styles.retry} type="button" onClick={onRetry} disabled={retryDisabled}>Ask again</button>}
        </div>
      )}
    </section>
  );
}
