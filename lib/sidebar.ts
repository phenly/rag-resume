export const SIDEBAR_STORAGE_KEY = "cvai-sidebar";

export const SIDEBAR_BOOT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_STORAGE_KEY)})==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

export function isSidebarCollapsed() {
  return document.documentElement.dataset.sidebar === "collapsed";
}

export function subscribeToSidebar(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sidebar"] });
  return () => observer.disconnect();
}

export function toggleSidebar() {
  const next = isSidebarCollapsed() ? "expanded" : "collapsed";
  document.documentElement.dataset.sidebar = next;
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
  } catch {
    // The current layout still works when storage is unavailable.
  }
}
