"use client";

import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { isSidebarCollapsed, subscribeToSidebar, toggleSidebar } from "@/lib/sidebar";
import { AskPanel } from "./AskPanel";
import { HeaderAvatar } from "./HeaderAvatar";
import { ChatProvider, useChat, useOptionalChat } from "./ChatProvider";
import { SIDEBAR_ID, SideMenu, type InfoPage } from "./SideMenu";
import { PanelIcon } from "./SidebarIcons";
import menuStyles from "./SideMenu.module.css";
import styles from "./ChatApp.module.css";

const DESKTOP_QUERY = "(width > 768px)";
const PHONE_QUERY = "(width <= 768px)";

type SidebarProfile = {
  candidateName: string;
  photoUrl?: string;
  starterQuestions: string[];
  breakItQuestions: string[];
};

type Props = SidebarProfile & {
  blurb: string;
  tagline?: string;
  proofPoints?: string[];
  preview?: boolean;
  linkedinUrl?: string;
};

type ArticleProps = SidebarProfile & { page: InfoPage; children: ReactNode };

/** Uses the layout's ChatProvider when there is one; otherwise brings its own. */
export function ChatApp(props: Props) {
  const shared = useOptionalChat();
  if (shared) return <ChatShell {...props} />;
  return (
    <ChatProvider>
      <ChatShell {...props} />
    </ChatProvider>
  );
}

export function SidebarArticle(props: ArticleProps) {
  const router = useRouter();
  return <ChatShell {...props} returnToChat={() => router.push("/")} />;
}

type ShellProps = Props | (ArticleProps & { returnToChat(): void });

function ChatShell(props: ShellProps) {
  const { breakItQuestions, starterQuestions, candidateName, photoUrl } = props;
  const currentPage = "page" in props ? props.page : undefined;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const restoreToggleFocus = useRef(false);
  const subscribeToViewport = useCallback((onChange: () => void) => {
    const media = window.matchMedia(DESKTOP_QUERY);
    function update() {
      const focused = document.activeElement;
      restoreToggleFocus.current = focused === menuButtonRef.current ||
        !!document.getElementById(SIDEBAR_ID)?.contains(focused);
      onChange();
    }
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // CSS handles the viewport and the saved sidebar width before hydration.
  const viewport = useSyncExternalStore<boolean | null>(subscribeToViewport, () => window.matchMedia(DESKTOP_QUERY).matches, () => null);
  const collapsed = useSyncExternalStore(subscribeToSidebar, isSidebarCollapsed, () => false);
  const [drawer, setDrawer] = useState(false);
  if (viewport && drawer) setDrawer(false);

  const drawerOpen = viewport === false && drawer;
  const { input, setInput, busy, clear, cards, requestComposerFocus, takeComposerFocus } = useChat();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Set by AskPanel just before the first question replaces the first screen.
  const heroRect = useRef<DOMRect | null>(null);

  useLayoutEffect(() => {
    if (!restoreToggleFocus.current) return;
    restoreToggleFocus.current = false;
    if (viewport) sidebarToggleRef.current?.focus();
    else menuButtonRef.current?.focus();
  }, [viewport]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && takeComposerFocus()) focusComposer(el);
  }, [takeComposerFocus]);

  function takeHeroRect() {
    const rect = heroRect.current;
    heroRect.current = null;
    return rect;
  }

  function closeDrawer() {
    flushSync(() => setDrawer(false));
    menuButtonRef.current?.focus();
  }

  function newChat() {
    clear();
    if (drawerOpen) closeDrawer();
    if ("returnToChat" in props) props.returnToChat();
  }

  function fill(question: string) {
    if (drawerOpen) closeDrawer();
    if ("returnToChat" in props) {
      setInput(question);
      requestComposerFocus();
      props.returnToChat();
      return;
    }

    // The same question can be picked twice, so focus directly even if the draft hasn't changed.
    flushSync(() => setInput(question));
    if (inputRef.current) focusComposer(inputRef.current);
  }

  return (
    <div className={styles.app}>
      <SideMenu
        viewport={viewport}
        drawerOpen={drawerOpen}
        rail={viewport !== false && collapsed}
        toggleRef={sidebarToggleRef}
        onToggle={toggleSidebar}
        onClose={closeDrawer}
        onNewChat={newChat}
        newChatDisabled={busy || (!input && cards.length === 0)}
        candidateName={candidateName}
        photoUrl={photoUrl}
        currentPage={currentPage}
        starterQuestions={starterQuestions}
        breakItQuestions={breakItQuestions}
        onPick={fill}
        pickDisabled={busy}
      />
      <div className={styles.content} inert={drawerOpen}>
        <header className={`${styles.topbar} ${currentPage ? styles.articleTopbar : ""}`}>
          <button
            ref={menuButtonRef}
            type="button"
            className={`${menuStyles.iconButton} ${styles.phoneOnly}`}
            hidden={viewport === true}
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
            aria-expanded={drawerOpen}
            aria-controls={SIDEBAR_ID}
            onClick={() => setDrawer(!drawerOpen)}
          >
            <PanelIcon />
          </button>
          <span className={`${menuStyles.wordmark} ${styles.phoneOnly}`} hidden={viewport === true}>AI-CV</span>
          {!currentPage && (
            <>
              {/* Kept for screen readers and document outline; not shown. */}
              <h1 className="sr-only">Ask about {candidateName}</h1>
              {cards.length > 0 && <HeaderAvatar photoUrl={photoUrl} name={candidateName} takeFromRect={takeHeroRect} />}
            </>
          )}
        </header>
        {"children" in props ? (
          <main className={styles.article}>{props.children}</main>
        ) : (
          <main className={styles.chat}>
            <AskPanel
              candidateName={candidateName}
              photoUrl={photoUrl}
              blurb={props.blurb}
              tagline={props.tagline}
              proofPoints={props.proofPoints}
              preview={props.preview}
              linkedinUrl={props.linkedinUrl}
              starterQuestions={starterQuestions}
              onPick={fill}
              inputRef={inputRef}
              onFirstAsk={(rect) => { heroRect.current = rect; }}
            />
          </main>
        )}
      </div>
    </div>
  );
}

function focusComposer(el: HTMLTextAreaElement) {
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
  if (window.matchMedia(PHONE_QUERY).matches) {
    el.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }
}
