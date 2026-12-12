import "server-only";

/**
 * PayPal Checkout through the Orders API, redirect style: the buyer is sent to
 * PayPal to approve a payment and comes back, and the money is taken ("captured")
 * here on the server. Nothing from PayPal runs in the browser.
 *
 * Off unless PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET are set. PAYPAL_ENV is
 * "sandbox" (test money, the default) or "live".
 */

const HOSTS = {
  sandbox: "https://api-m.sandbox.paypal.com",
  live: "https://api-m.paypal.com",
} as const;

export interface PaypalConfig {
  clientId: string;
  clientSecret: string;
  env: keyof typeof HOSTS;
  base: string;
}

export function paypalConfig(): PaypalConfig | null {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const env = process.env.PAYPAL_ENV?.trim() === "live" ? "live" : "sandbox";
  // A stand-in PayPal for local testing. Never honoured in production: the
  // credentials must not be sent anywhere but PayPal.
  const standIn = process.env.NODE_ENV === "production" ? undefined : process.env.PAYPAL_API_BASE?.trim();
  return { clientId, clientSecret, env, base: (standIn || HOSTS[env]).replace(/\/$/, "") };
}

export const paypalEnabled = (): boolean => paypalConfig() !== null;

/** PayPal answered, but not with what the call needed. */
export class PaypalError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issue: string | null
  ) {
    super(message);
    this.name = "PaypalError";
  }
}

const TIMEOUT_MS = 20_000;

let cachedToken: { for: string; token: string; expiresAt: number } | null = null;

async function accessToken(config: PaypalConfig): Promise<string> {
  const key = `${config.base}|${config.clientId}`;
  if (cachedToken && cachedToken.for === key && cachedToken.expiresAt > Date.now()) return cachedToken.token;

  const response = await fetch(`${config.base}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => null)) as { access_token?: unknown; expires_in?: unknown } | null;
  if (!response.ok || typeof data?.access_token !== "string") {
    throw new PaypalError("PayPal refused the API credentials", response.status, null);
  }
  const lifetime = typeof data.expires_in === "number" ? data.expires_in : 300;
  // Renewed a minute early, so a token never expires mid-request.
  cachedToken = { for: key, token: data.access_token, expiresAt: Date.now() + Math.max(lifetime - 60, 30) * 1000 };
  return data.access_token;
}

interface CallOptions {
  body?: unknown;
  /** Makes a repeated request return the first answer instead of acting twice. */
  requestId?: string;
}

async function call(method: "GET" | "POST", path: string, options: CallOptions = {}) {
  const config = paypalConfig();
  if (!config) throw new PaypalError("PayPal is not configured", 0, null);

  const send = async () =>
    fetch(`${config.base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await accessToken(config)}`,
        "Content-Type": "application/json",
        // The full order, with what was captured, not just its id.
        Prefer: "return=representation",
        ...(options.requestId ? { "PayPal-Request-Id": options.requestId } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });

  let response = await send();
  if (response.status === 401) {
    // The cached token was revoked or expired early: fetch a new one, once.
    cachedToken = null;
    response = await send();
  }
  const data: unknown = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : undefined);

/** The first problem PayPal names in an error answer, e.g. "INSTRUMENT_DECLINED". */
function issueOf(data: unknown): string | null {
  const body = record(data);
  return text(record(first(body?.details))?.issue) ?? text(body?.name);
}

/** "41.00" → 4100. Null for anything that is not a plain amount. */
export function amountToCents(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function centsToAmount(cents: number): string {
  return (cents / 100).toFixed(2);
}

export interface PaypalCapture {
  id: string;
  /** COMPLETED, PENDING, DECLINED, FAILED… as PayPal names it. */
  status: string;
  amountCents: number | null;
  currency: string | null;
  /** Our order id, as sent when the checkout was created. */
  customId: string | null;
}

export interface PaypalOrderState {
  /** CREATED, PAYER_ACTION_REQUIRED, APPROVED, COMPLETED, VOIDED… */
  status: string | null;
  capture: PaypalCapture | null;
}

function readOrder(data: unknown): PaypalOrderState {
  const body = record(data);
  const unit = record(first(body?.purchase_units));
  const capture = record(first(record(unit?.payments)?.captures));
  const captureId = text(capture?.id);
  const amount = record(capture?.amount);
  return {
    status: text(body?.status),
    capture:
      capture && captureId
        ? {
            id: captureId,
            status: text(capture.status) ?? "UNKNOWN",
            amountCents: amountToCents(amount?.value),
            currency: text(amount?.currency_code),
            customId: text(capture.custom_id) ?? text(unit?.custom_id),
          }
        : null,
  };
}

export interface NewCheckout {
  /** Our order id; comes back on the capture. */
  orderId: string;
  /** Shown to the buyer and in Medistan's PayPal activity, e.g. "MD-1001". */
  orderNumber: string;
  totalCents: number;
  returnUrl: string;
  cancelUrl: string;
}

/** Starts a checkout. Returns PayPal's id for it and the page to send the buyer to. */
export async function createPaypalCheckout(input: NewCheckout): Promise<{ id: string; approveUrl: string }> {
  const config = paypalConfig();
  if (!config) throw new PaypalError("PayPal is not configured", 0, null);

  const { ok, status, data } = await call("POST", "/v2/checkout/orders", {
    // PayPal asks for a request id whenever the payment source is named. Each
    // start is a checkout of its own: an abandoned one is simply left to expire.
    requestId: `checkout-${input.orderId}-${Date.now().toString(36)}`,
    body: {
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: input.orderId,
          // PayPal takes one payment per invoice number, which also stops an order
          // being paid twice. Sandbox accounts outlive test databases that restart
          // the numbering, so test invoices carry part of the order id as well.
          invoice_id: config.env === "live" ? input.orderNumber : `${input.orderNumber}-${input.orderId.slice(0, 8)}`,
          description: `Medistan order ${input.orderNumber}`,
          amount: { currency_code: "USD", value: centsToAmount(input.totalCents) },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Medistan",
            user_action: "PAY_NOW",
            // The delivery address is already on the order.
            shipping_preference: "NO_SHIPPING",
            return_url: input.returnUrl,
            cancel_url: input.cancelUrl,
          },
        },
      },
    },
  });

  const body = record(data);
  const id = text(body?.id);
  const links = Array.isArray(body?.links) ? body.links.map(record) : [];
  const approveUrl = text(
    (links.find((l) => l?.rel === "payer-action") ?? links.find((l) => l?.rel === "approve"))?.href
  );
  if (!ok || !id || !approveUrl || !/^https?:\/\//.test(approveUrl)) {
    throw new PaypalError("PayPal did not start the checkout", status, issueOf(data));
  }
  return { id, approveUrl };
}

/** Where a checkout stands, and what has been captured for it so far. */
export async function getPaypalCheckout(id: string): Promise<PaypalOrderState> {
  const { ok, status, data } = await call("GET", `/v2/checkout/orders/${encodeURIComponent(id)}`);
  if (!ok) throw new PaypalError("PayPal did not return the checkout", status, issueOf(data));
  return readOrder(data);
}

export type CaptureResult =
  | { kind: "captured"; capture: PaypalCapture }
  /** The buyer's card or balance was refused; nothing was taken. */
  | { kind: "declined" }
  /** The buyer never approved the payment. */
  | { kind: "not-approved" };

/** Takes the money for a checkout the buyer has approved. Safe to repeat. */
export async function capturePaypalCheckout(id: string): Promise<CaptureResult> {
  const { ok, status, data } = await call("POST", `/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {
    requestId: `capture-${id}`,
  });
  if (ok) {
    const { capture } = readOrder(data);
    if (!capture) throw new PaypalError("PayPal captured nothing", status, null);
    return { kind: "captured", capture };
  }

  const issue = issueOf(data);
  if (issue === "ORDER_ALREADY_CAPTURED") {
    const { capture } = await getPaypalCheckout(id);
    if (capture) return { kind: "captured", capture };
  }
  if (issue === "INSTRUMENT_DECLINED" || issue === "PAYER_ACTION_REQUIRED") return { kind: "declined" };
  if (issue === "ORDER_NOT_APPROVED") return { kind: "not-approved" };
  throw new PaypalError("PayPal did not capture the payment", status, issue);
}
