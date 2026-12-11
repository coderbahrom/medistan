// Analytics consent. Shared by the layout (which tells Google Analytics where
// consent is required) and the banner (which asks for it).

/** localStorage key holding the visitor's choice: "granted" or "denied". */
export const CONSENT_KEY = "medistan:analytics-consent";
/** Fired on window whenever the choice changes or the banner is reopened. */
export const CONSENT_EVENT = "medistan:consent-changed";

export type ConsentChoice = "granted" | "denied";

/**
 * Where the law requires consent before analytics cookies are set: the EEA,
 * the United Kingdom and Switzerland. Google Analytics starts with cookies
 * off for visitors it locates here.
 */
export const CONSENT_REQUIRED_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO", "GB", "CH",
];

// The same countries by browser time zone. The pages are static, so the
// visitor's country is not known when they are built; the time zone is the
// closest thing the browser offers without another request. A visitor it
// misses is simply not asked and stays on cookieless measurement.
const CONSENT_REQUIRED_TIME_ZONES = new Set([
  "Europe/Vienna", "Europe/Brussels", "Europe/Sofia", "Europe/Zagreb",
  "Asia/Nicosia", "Asia/Famagusta", "Europe/Nicosia", "Europe/Prague",
  "Europe/Copenhagen", "Europe/Tallinn", "Europe/Helsinki", "Europe/Mariehamn",
  "Europe/Paris", "Europe/Berlin", "Europe/Busingen", "Europe/Athens",
  "Europe/Budapest", "Europe/Dublin", "Europe/Rome", "Europe/Riga",
  "Europe/Vilnius", "Europe/Luxembourg", "Europe/Malta", "Europe/Amsterdam",
  "Europe/Warsaw", "Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Azores",
  "Europe/Bucharest", "Europe/Bratislava", "Europe/Ljubljana", "Europe/Madrid",
  "Atlantic/Canary", "Africa/Ceuta", "Europe/Stockholm", "Atlantic/Reykjavik",
  "Europe/Vaduz", "Europe/Oslo", "Europe/London", "Europe/Belfast",
  "Europe/Zurich",
]);

export function consentRequiredHere(): boolean {
  try {
    return CONSENT_REQUIRED_TIME_ZONES.has(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return false;
  }
}

export function readChoice(): ConsentChoice | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

/** Stores the choice and applies it to Google Analytics straight away. */
export function saveChoice(choice: ConsentChoice): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Private mode or storage disabled: the choice still applies to this page.
  }
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("consent", "update", { analytics_storage: choice });
}
