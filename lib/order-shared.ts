// Order helpers that are safe to use in the browser as well as on the server.

/**
 * In the order they normally happen: placed (pending), confirmed by Medistan
 * with the shipping cost and awaiting payment, paid, shipped, delivered.
 */
export const ORDER_STATUSES = ["pending", "confirmed", "paid", "shipped", "delivered", "cancelled"] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: string): value is OrderStatusValue {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

/** How the admin section names each status. "New" is an order nobody has confirmed yet. */
export const ADMIN_STATUS_LABEL: Record<OrderStatusValue, string> = {
  pending: "New",
  confirmed: "Awaiting payment",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** 1001 → "MD-1001" */
export function formatOrderNumber(number: number): string {
  return `MD-${number}`;
}

/** Couriers Medistan ships with, and where a parcel can be followed. */
export const CARRIERS = {
  dhl: { name: "DHL Express", url: (n: string) => `https://www.dhl.com/global-en/home/tracking.html?tracking-id=${n}` },
  fedex: { name: "FedEx", url: (n: string) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  ups: { name: "UPS", url: (n: string) => `https://www.ups.com/track?tracknum=${n}` },
  // Korea Post's English tracking page; its usual tracking page is Korean only.
  ems: {
    name: "EMS (Korea Post)",
    url: (n: string) =>
      `https://trace.epost.go.kr/xtts/servlet/kpl.tts.common.svl.SttSVL?ems_gubun=E&POST_CODE=${n}&mgbn=trace&traceselect=2&target_command=kpl.tts.tt.epost.cmd.RetrieveEmsTraceEngCmd&JspURI=/xtts/tt/epost/ems/EmsSearchResultEng.jsp`,
  },
  other: { name: "Other", url: null },
} as const;
export type CarrierCode = keyof typeof CARRIERS;

export function isCarrier(value: string): value is CarrierCode {
  return value in CARRIERS;
}

export function carrierName(code: string | null): string | null {
  return code && isCarrier(code) ? CARRIERS[code].name : code;
}

/** Link to the courier's own tracking page, when it has one. */
export function trackingUrl(carrier: string | null, trackingNumber: string | null): string | null {
  if (!carrier || !trackingNumber || !isCarrier(carrier)) return null;
  const build = CARRIERS[carrier].url;
  return build ? build(encodeURIComponent(trackingNumber)) : null;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** Stages in which an order can still be waiting for stock. */
export function canBeDelayed(status: OrderStatusValue): boolean {
  return status === "pending" || status === "confirmed" || status === "paid";
}

/** How long until the stock is expected: the choices an admin is offered. */
export const DELAY_PRESETS = [
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 21, label: "3 weeks" },
  { days: 30, label: "1 month" },
  { days: 45, label: "6 weeks" },
  { days: 60, label: "2 months" },
] as const;

/** Today, or a day `offset` days from now, as "YYYY-MM-DD" (UTC). */
export function dayFromNow(offset = 0): string {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

/** A stored day ("YYYY-MM-DD") written out in a language, e.g. "5 January 2027". */
export function formatDay(day: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

/** True once the day stock was expected on is behind us. */
export function dayHasPassed(day: string): boolean {
  return day < dayFromNow();
}
