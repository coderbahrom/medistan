// Thin wrapper over Google Analytics (gtag is loaded in app/[lang]/layout.tsx).
// Safe to call anywhere in the browser: it does nothing until gtag exists, and
// nothing at all when the script was blocked.

export const GA_ID = "G-X6C3F0TZ91";

type Params = Record<string, string | number | undefined>;

export function track(event: string, params: Params = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("event", event, params);
}

/**
 * The shop's own people are kept out of the figures.
 *
 * A browser that has opened the admin section, or signed in to the shop as an
 * admin or with a test account, gets this cookie. While it is there the layout
 * switches Google Analytics off before anything is sent, so trying the shop
 * out does not look like visitors. It is a cookie, not localStorage, because
 * the admin section can live on a host of its own.
 */
export const OWN_VISITS_COOKIE = "md_own";

/** Marks this browser as one of the shop's own and stops Analytics on the page that is open. */
export function markOwnBrowser(cookieDomain?: string | null): void {
  if (typeof document === "undefined") return;
  const parts = [`${OWN_VISITS_COOKIE}=1`, "Path=/", `Max-Age=${60 * 60 * 24 * 400}`, "SameSite=Lax"];
  if (cookieDomain) parts.push(`Domain=${cookieDomain}`);
  if (window.location.protocol === "https:") parts.push("Secure");
  document.cookie = parts.join("; ");
  (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = true;
}
