export const NAV_START_EVENT = 'app:navigation-start';

export function emitNavigationStart() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(NAV_START_EVENT));
}
