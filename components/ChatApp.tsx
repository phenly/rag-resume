"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { AskPanel } from "./AskPanel";
import { HeaderAvatar } from "./HeaderAvatar";
import { ChatProvider, useChat, useOptionalChat } from "./ChatProvider";
import { SideMenu } from "./SideMenu";
import styles from "./ChatApp.module.css";

const DESKTOP_QUERY = "(width > 768px)";
const PHONE_QUERY = "(width <= 768px)";

type Props = {
  candidateName: string;
  photoUrl?: string;
  starterQuestions: string[];
  breakItQuestions: string[];
  blurb: string;
  tagline?: string;
  proofPoints?: string[];
  preview?: boolean;
  linkedinUrl?: string;
};

/** Uses the layout's ChatProvider when there is one; otherwise (tests, standalone use) brings its own. */
export function ChatApp(props: Props) {
  const shared = useOptionalChat();
  if (shared) return <ChatShell {...props} />;
  return (
    <ChatProvider>
      <ChatShell {...props} />
    </ChatProvider>
  );
}

function ChatShell({ breakItQuestions, starterQuestions, candidateName, photoUrl, blurb, tagline, proofPoints, preview, linkedinUrl }: Props) {
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const subscribeToViewport = useCallback((onChange: () => void) => {
    const media = window.matchMedia(DESKTOP_QUERY);
    function update() {
      // Move focus before the breakpoint change hides the sidebar.
      if (!media.matches && document.getElementById("side-menu")?.contains(document.activeElement)) {
        menuButtonRef.current?.focus();
      }
      onChange();
    }
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // null = viewport unknown (server render and hydration). CSS shows the pinned menu on desktop and hides
  // it on phones until the real value arrives, so the first paint needs no correction.
  const viewport = useSyncExternalStore<boolean | null>(subscribeToViewport, () => window.matchMedia(DESKTOP_QUERY).matches, () => null);
  const auto = viewport === null;
  const pinned = viewport ?? true;
  const [menu, setMenu] = useState({ pinned, open: pinned });
  const { input, setInput, busy, clear, cards } = useChat();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Set by AskPanel just before the first question replaces the first screen.
  const heroRect = useRef<DOMRect | null>(null);
  function takeHeroRect() {
    const rect = heroRect.current;
    heroRect.current = null;
    return rect;
  }

  // Crossing the breakpoint restores that layout's default menu state.
  if (menu.pinned !== pinned) setMenu({ pinned, open: pinned });
  const open = menu.pinned === pinned ? menu.open : pinned;

  function closeMenu() {
    setMenu({ pinned, open: false });
    menuButtonRef.current?.focus();
  }

  // A chip fills the composer, focuses it with the caret at the end, and never submits.
  // Done directly (not in an effect) so it also works when the chip text equals the current input.
  function fill(q: string) {
    flushSync(() => setInput(q));
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    // On the stacked mobile layout the composer may be off screen.
    if (typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches) {
      el.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  }

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.menuButton}
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="side-menu"
          onClick={() => open ? closeMenu() : setMenu({ pinned, open: true })}
        >
          <svg className={styles.menuIcon} viewBox="0 0 18 18" aria-hidden="true" focusable="false">
            <path d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13" />
          </svg>
        </button>
        {/* One h1 whose text still reads "AI-CV · Ask about <name>"; the dot is replaced visually by a rule. */}
        <h1 className={styles.title}>
          <span className={styles.wordmark}>AI-CV</span>{" "}
          <span className="sr-only">·</span>{" "}
          <span className={styles.divider} aria-hidden="true" />
          <span className={styles.subtitle}>Ask about {candidateName}</span>
        </h1>
        {cards.length > 0 && <HeaderAvatar photoUrl={photoUrl} name={candidateName} takeFromRect={takeHeroRect} />}
      </header>
      <div className={`${styles.layout} ${auto ? styles.autoMenu : pinned && open ? styles.withMenu : ""}`}>
        <SideMenu
          open={open}
          pinned={pinned}
          onClose={closeMenu}
          auto={auto}
          onClear={clear}
          clearDisabled={busy || (!input && cards.length === 0)}
          candidateName={candidateName}
          starterQuestions={starterQuestions}
          breakItQuestions={breakItQuestions}
          onPick={(q) => {
            if (!pinned) flushSync(closeMenu);
            fill(q);
          }}
          pickDisabled={busy}
        />
        <section className={styles.main} inert={open && !pinned}>
          <AskPanel
            candidateName={candidateName}
            photoUrl={photoUrl}
            blurb={blurb}
            tagline={tagline}
            proofPoints={proofPoints}
            preview={preview}
            linkedinUrl={linkedinUrl}
            starterQuestions={starterQuestions}
            onPick={fill}
            inputRef={inputRef}
            onFirstAsk={(rect) => { heroRect.current = rect; }}
          />
        </section>
      </div>
    </div>
  );
}
