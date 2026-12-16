"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { firstName } from "@/lib/first-name";
import { initials } from "@/lib/initials";
import { ExampleQuestions } from "./ExampleQuestions";
import { BookIcon, PanelIcon, PersonIcon, PlusIcon } from "./SidebarIcons";
import { SkinToggle } from "./SkinToggle";
import styles from "./SideMenu.module.css";

export const SIDEBAR_ID = "side-menu";
export type InfoPage = "/about" | "/how-it-works";

type Props = {
  viewport: boolean | null;
  drawerOpen: boolean;
  rail: boolean;
  toggleRef: RefObject<HTMLButtonElement | null>;
  onToggle(): void;
  onClose(): void;
  onNewChat(): void;
  newChatDisabled: boolean;
  candidateName: string;
  photoUrl?: string;
  currentPage?: InfoPage;
  starterQuestions: string[];
  breakItQuestions: string[];
  onPick(q: string): void;
  pickDisabled: boolean;
};

export function SideMenu({
  viewport, drawerOpen, rail, toggleRef, onToggle, onClose, onNewChat, newChatDisabled,
  candidateName, photoUrl, currentPage, starterQuestions, breakItQuestions, onPick, pickDisabled,
}: Props) {
  const phone = viewport === false;
  const about = `About ${firstName(candidateName)}`;
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (drawerOpen) toggleRef.current?.focus();
  }, [drawerOpen, toggleRef]);

  return (
    <>
      {drawerOpen && (
        <button type="button" className={styles.backdrop} tabIndex={-1} aria-label="Close sidebar backdrop" onClick={onClose} />
      )}
      <aside
        id={SIDEBAR_ID}
        ref={menuRef}
        className={styles.menu}
        hidden={phone && !drawerOpen}
        data-auto={viewport === null ? "true" : undefined}
        tabIndex={phone ? -1 : undefined}
        role={phone ? "dialog" : "complementary"}
        aria-label="Sidebar"
        aria-modal={drawerOpen || undefined}
        onKeyDown={(event) => {
          if (!drawerOpen) return;
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          } else if (event.key === "Tab") {
            const controls = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(":is(button:not(:disabled), a[href])") ?? [])
              .filter((control) => !control.closest("[hidden]"));
            const first = controls[0];
            const last = controls[controls.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || active === menuRef.current)) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && active === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className={styles.header}>
          <button
            ref={toggleRef}
            type="button"
            className={styles.iconButton}
            aria-label={phone ? "Close sidebar" : "Toggle sidebar"}
            title={phone ? "Close sidebar" : "Toggle sidebar"}
            aria-controls={SIDEBAR_ID}
            aria-expanded={phone ? drawerOpen : !rail}
            onClick={phone ? onClose : onToggle}
          >
            <PanelIcon />
          </button>
          <span className={`${styles.wordmark} ${styles.railHide}`} hidden={rail}>AI-CV</span>
        </div>

        <div className={styles.body}>
          <button
            type="button"
            className={`${styles.row} ${styles.newChat}`}
            aria-label="New chat"
            title="New chat"
            disabled={newChatDisabled}
            onClick={onNewChat}
          >
            <PlusIcon />
            <span className={styles.railHide} hidden={rail}>New chat</span>
          </button>

          <nav className={styles.nav}>
            <Link
              href="/about"
              className={styles.row}
              aria-current={currentPage === "/about" ? "page" : undefined}
              aria-label={about}
              title={about}
              onClick={phone ? onClose : undefined}
            >
              <PersonIcon />
              <span className={styles.railHide} hidden={rail}>{about}</span>
            </Link>
            <Link
              href="/how-it-works"
              className={styles.row}
              aria-current={currentPage === "/how-it-works" ? "page" : undefined}
              aria-label="How AI-CV works"
              title="How AI-CV works"
              onClick={phone ? onClose : undefined}
            >
              <BookIcon />
              <span className={styles.railHide} hidden={rail}>How AI-CV works</span>
            </Link>
          </nav>

          {(starterQuestions.length > 0 || breakItQuestions.length > 0) && (
            <div className={`${styles.sections} ${styles.railHide}`} hidden={rail}>
              <ExampleQuestions label="Try asking" id="try-asking-questions" questions={starterQuestions} defaultOpen={!phone} disabled={pickDisabled} onPick={onPick} />
              <ExampleQuestions label="Try to break it" id="break-it-questions" questions={breakItQuestions} defaultOpen={!phone} disabled={pickDisabled} onPick={onPick} />
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          <Link
            href="/about"
            className={`${styles.row} ${styles.profile}`}
            aria-label={candidateName}
            title={candidateName}
            onClick={phone ? onClose : undefined}
          >
            <SidebarAvatar key={photoUrl} photoUrl={photoUrl} name={candidateName} />
            <span className={`${styles.profileName} ${styles.railHide}`} hidden={rail}>{candidateName}</span>
          </Link>
          <div className={styles.railHide} hidden={rail}><SkinToggle /></div>
        </footer>
      </aside>
    </>
  );
}

function SidebarAvatar({ photoUrl, name }: { photoUrl?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return photoUrl && !failed ? (
    // The URL is already versioned and shared by the other candidate photos.
    // eslint-disable-next-line @next/next/no-img-element
    <img className={styles.avatar} src={photoUrl} alt="" decoding="async" onError={() => setFailed(true)} />
  ) : (
    <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
  );
}
