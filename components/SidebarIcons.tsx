import type { ReactNode } from "react";
import styles from "./SideMenu.module.css";

export function SidebarIcon({ children, small }: { children: ReactNode; small?: boolean }) {
  return (
    <svg
      className={small ? styles.chevron : styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function PanelIcon() {
  return (
    <SidebarIcon>
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <path d="M9 4.5v15" />
    </SidebarIcon>
  );
}

export function PlusIcon() {
  return <SidebarIcon><path d="M12 5v14M5 12h14" /></SidebarIcon>;
}

export function PersonIcon() {
  return (
    <SidebarIcon>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20v-1.5a7 7 0 0 1 14 0V20" />
    </SidebarIcon>
  );
}

export function BookIcon() {
  return (
    <SidebarIcon>
      <path d="M12 6.5C9.5 4.5 6 4 3 5v14c3-1 6.5-.5 9 1.5 2.5-2 6-2.5 9-1.5V5c-3-1-6.5-.5-9 1.5Zm0 0v14" />
    </SidebarIcon>
  );
}

export function SunIcon() {
  return (
    <SidebarIcon>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </SidebarIcon>
  );
}

export function MoonIcon() {
  return <SidebarIcon><path d="M20.8 15A9 9 0 0 1 9 3.2 9 9 0 1 0 20.8 15Z" /></SidebarIcon>;
}
