// Thin wrapper over Google Analytics (gtag is loaded in app/[lang]/layout.tsx).
// Safe to call anywhere in the browser: it does nothing until gtag exists, and
// nothing at all when the script was blocked.

type Params = Record<string, string | number | undefined>;

export function track(event: string, params: Params = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("event", event, params);
}
