"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createEventParser } from "@/lib/events";
import { MAX_HISTORY_CHARS, MAX_HISTORY_TURNS, type Turn } from "@/lib/history";
import type { AnswerState } from "./AnswerCard";

const ANNOUNCEMENTS = {
  complete: "Answer finished.",
  incomplete: "Answer cut off at its length limit.",
  refused: "Answer declined.",
  invite: "Invitation required.",
  error: "Answer failed.",
} as const;

export type Card = { id: number; question: string; text: string; state: AnswerState; sig?: string; retryHistory?: Turn[] };

export type Chat = {
  cards: Card[];
  input: string;
  setInput(value: string): void;
  busy: boolean;
  announce: string;
  submit(raw: string): void;
  retry(id: number): void;
  clear(): void;
  requestComposerFocus(): void;
  takeComposerFocus(): boolean;
};

const ChatContext = createContext<Chat | null>(null);

/**
 * Holds the conversation (cards with their signatures, the composer draft, the busy flag) above the
 * pages, so it survives client navigation to /about and back. Memory only: a full reload starts over.
 * An answer still streaming when the chat page unmounts keeps streaming into this state.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<Card[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");
  const nextId = useRef(1);
  const focusComposer = useRef(false);
  // Bumped by clear(); a request from an older generation stops touching state.
  const generation = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  // submit() builds history from the latest committed cards.
  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  const chat = useMemo<Chat>(() => {
    function submit(raw: string) {
      const question = raw.trim();
      if (!question || inFlight.current) return;
      // Only answers the server signed go back as history, oldest first.
      const history: Turn[] = cardsRef.current
        .filter((c) => c.sig)
        .slice(-MAX_HISTORY_TURNS)
        .map((c) => ({ question: c.question, answer: c.text, sig: c.sig as string }));
      // The server rejects oversize history, so drop the oldest turns until it fits.
      let chars = history.reduce((n, t) => n + t.question.length + t.answer.length, 0);
      while (history.length > 0 && chars > MAX_HISTORY_CHARS) {
        const dropped = history.shift() as Turn;
        chars -= dropped.question.length + dropped.answer.length;
      }
      void attempt(nextId.current++, question, history, false);
    }

    function retry(id: number) {
      const card = cardsRef.current.find((c) => c.id === id);
      if (inFlight.current || !card?.retryHistory) return;
      void attempt(id, card.question, card.retryHistory, true);
    }

    async function attempt(id: number, question: string, history: Turn[], replacing: boolean) {
      const gen = generation.current;
      const controller = new AbortController();
      inFlight.current = controller;
      const live = () => generation.current === gen;
      const update = (patch: (c: Card) => Card) => {
        if (live()) setCards((cs) => cs.map((c) => (c.id === id ? patch(c) : c)));
      };
      setAnnounce("");
      setBusy(true);
      const next: Card = { id, question, text: "", state: { status: "streaming" } };
      if (replacing) update(() => next);
      else {
        setInput("");
        setCards((cs) => [...cs, next]);
      }

      function fail(failure: Extract<AnswerState, { status: "error" }>["failure"], retryable: boolean) {
        update((c) => ({ ...c, state: { status: "error", failure }, retryHistory: retryable ? history : undefined }));
      }

      let terminal = false;
      let outcome: keyof typeof ANNOUNCEMENTS = "error";
      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, history }),
          signal: controller.signal,
        });
        if (res.status !== 200) {
          let message = "Something went wrong.";
          try {
            const data = await res.json();
            if (typeof data?.error === "string") message = data.error;
          } catch {}
          fail({ reason: "http", message }, res.status >= 500 || res.status === 408 || res.status === 429);
          return;
        }
        if (!res.body) throw new Error("no body");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const parse = createEventParser();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const ev of parse(decoder.decode(value, { stream: true }))) {
            if (terminal) break;
            if (ev.type === "text") {
              update((c) => ({ ...c, text: c.text + ev.text }));
            } else if (ev.type === "done") {
              terminal = true;
              outcome = ev.status;
              update((c) => ({ ...c, state: { status: ev.status }, sig: ev.status === "complete" ? ev.sig : undefined }));
            } else if (ev.type === "invite") {
              terminal = true;
              outcome = "invite";
              update((c) => ({ ...c, state: { status: "invite", linkedinUrl: ev.linkedinUrl } }));
            } else if (ev.type === "error") {
              terminal = true;
              fail({ reason: ev.reason }, true);
            }
          }
        }
        if (!terminal) fail({ reason: "connection" }, true);
      } catch {
        if (!terminal) fail({ reason: "connection" }, true);
      } finally {
        if (inFlight.current === controller) inFlight.current = null;
        if (live()) {
          setAnnounce(ANNOUNCEMENTS[outcome]);
          setBusy(false);
        }
      }
    }

    function clear() {
      generation.current++;
      inFlight.current?.abort();
      inFlight.current = null;
      setCards([]);
      setInput("");
      setBusy(false);
      setAnnounce("");
    }

    return {
      cards: [],
      input: "",
      setInput,
      busy: false,
      announce: "",
      submit,
      retry,
      clear,
      requestComposerFocus() { focusComposer.current = true; },
      takeComposerFocus() {
        const requested = focusComposer.current;
        focusComposer.current = false;
        return requested;
      },
    };
  }, []);

  const value = useMemo(() => ({ ...chat, cards, input, busy, announce }), [chat, cards, input, busy, announce]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** The shared conversation, or null outside a ChatProvider. */
export function useOptionalChat() {
  return useContext(ChatContext);
}

export function useChat() {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error("useChat must be used inside <ChatProvider>.");
  return chat;
}
