"use client";

import { Fragment, useEffect, useRef, type RefObject } from "react";
import { EmptyState } from "./EmptyState";
import { StarterChips } from "./StarterChips";
import { AnswerCard } from "./AnswerCard";
import { useChat } from "./ChatProvider";
import { firstName } from "@/lib/first-name";
import styles from "./AskPanel.module.css";
import invitation from "./InvitationLink.module.css";

const NEAR_BOTTOM_PX = 80;

type AskPanelProps = {
  candidateName: string;
  photoUrl?: string;
  blurb: string;
  tagline?: string;
  proofPoints?: string[];
  preview?: boolean;
  linkedinUrl?: string;
  starterQuestions: string[];
  onPick: (q: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** Called with the first-screen photo's position just before the first question replaces it. */
  onFirstAsk?: (photoRect: DOMRect) => void;
};

// The conversation lives in ChatProvider (mounted in the root layout) so it survives navigation.
export function AskPanel({ candidateName, photoUrl, blurb, tagline, proofPoints, preview, linkedinUrl, starterQuestions, onPick, inputRef, onFirstAsk }: AskPanelProps) {
  const { cards, announce, input, setInput: onInputChange, busy, submit: send, retry } = useChat();
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Auto-scroll as cards change, but only if the reader is already near the bottom.
  useEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [cards]);

  function onListScroll() {
    const el = listRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  }

  function submit(raw: string) {
    if (!raw.trim() || busy) return;
    if (cards.length === 0 && onFirstAsk) {
      const photo = listRef.current?.querySelector<HTMLElement>("[data-hero-photo]");
      // Animate only from a photo that has finished loading; otherwise the header shows it plainly.
      const ready = photo && (!(photo instanceof HTMLImageElement) || (photo.complete && photo.naturalWidth > 0));
      if (photo && ready) onFirstAsk(photo.getBoundingClientRect());
    }
    stickToBottom.current = true;
    send(raw);
  }

  return (
    <div className={styles.panel}>
      <div
        ref={listRef}
        className={cards.length > 0 ? `${styles.answers} ${styles.hasMessages}` : styles.answers}
        role="region"
        aria-label="Answers"
        tabIndex={0}
        onScroll={onListScroll}
      >
        {cards.length === 0 && (
          <EmptyState photoUrl={photoUrl} name={candidateName} blurb={blurb} tagline={tagline} proofPoints={proofPoints} />
        )}
        {cards.map((c) => (
          <Fragment key={c.id}>
            <div className={styles.userBubble} data-message="user">
              <p className={styles.userText}><span className="sr-only">You asked: </span>{c.question}</p>
            </div>
            <AnswerCard
              text={c.text}
              state={c.state}
              firstName={firstName(candidateName)}
              onRetry={c.retryHistory ? () => retry(c.id) : undefined}
              retryDisabled={busy}
            />
          </Fragment>
        ))}
      </div>
      <div className={styles.announcer} aria-live="polite">{announce}</div>

      {cards.length === 0 && <StarterChips questions={starterQuestions} disabled={busy} onPick={onPick} />}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        {/* Screen-reader only: the placeholder already says what to ask; the box keeps its accessible name. */}
        <label htmlFor="question" className="sr-only">Ask about {candidateName}</label>
        {preview && (
          <div className={styles.preview}>
            <p>You’re viewing a preview. Asking questions needs an invitation link from {firstName(candidateName)}.</p>
            {linkedinUrl && (
              <a className={invitation.link} href={linkedinUrl} target="_blank" rel="noopener noreferrer">Request an invitation</a>
            )}
          </div>
        )}
        <div className={styles.composer} data-composer="">
          <textarea
            id="question"
            ref={inputRef}
            className={styles.textarea}
            rows={2}
            maxLength={1000}
            value={input}
            placeholder={`What would you like to know about ${candidateName}?`}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(input);
              }
            }}
          />
          <button type="submit" className={styles.ask} disabled={busy || !input.trim()}>Ask</button>
        </div>
      </form>
    </div>
  );
}
