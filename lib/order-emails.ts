import "server-only";
import { eq } from "drizzle-orm";
import { getDictionary, hasLocale } from "@/app/[lang]/dictionaries";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { fill } from "@/lib/catalog";
import { countryName } from "@/lib/countries";
import { renderEmail, sendEmail, siteOrigin } from "@/lib/email";
import { CONTACT } from "@/lib/contact";
import { adminUrl } from "@/lib/hosts";
import { carrierName, formatDay, formatOrderNumber, formatUsd, trackingUrl } from "@/lib/order-shared";
import { getOrder } from "@/lib/orders";
import { paypalEnabled } from "@/lib/paypal";
import { getPaymentInstructions } from "@/lib/settings";

async function load(orderId: string) {
  const found = await getOrder(orderId);
  if (!found) return null;
  const [buyer] = await getDb()
    .select({ name: users.name, email: users.email, test: users.test })
    .from(users)
    .where(eq(users.id, found.order.userId));
  if (!buyer) return null;
  const locale = hasLocale(found.order.locale) ? found.order.locale : "en";
  return { ...found, buyer, locale, dict: await getDictionary(locale) };
}

/** Who hears about new orders: ORDER_NOTIFY_EMAIL if set, otherwise every admin. */
async function orderRecipients(): Promise<string[]> {
  const configured = (process.env.ORDER_NOTIFY_EMAIL ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured;
  const admins = await getDb().select({ email: users.email }).from(users).where(eq(users.role, "admin"));
  return admins.map((a) => a.email);
}

/** Confirmation to the buyer, in the language they ordered in, and a notice to Medistan. */
export async function notifyOrderPlaced(orderId: string): Promise<void> {
  const data = await load(orderId);
  if (!data) return;
  const { order, items, buyer, locale, dict } = data;
  const number = formatOrderNumber(order.number);

  const lines: [string, string][] = items.map((item) => [
    `${item.productName} · ${item.label} × ${item.quantity}`,
    formatUsd(item.lineTotalCents),
  ]);

  await sendEmail({
    to: buyer.email,
    subject: fill(dict.emails.orderPlacedSubject, { number }),
    ...renderEmail({
      dir: locale === "ar" ? "rtl" : "ltr",
      greeting: fill(dict.emails.greeting, { name: buyer.name }),
      paragraphs: [
        dict.emails.orderPlacedIntro,
        ...(order.dealer ? [fill(dict.emails.dealerPlaced, { phone: CONTACT.phone })] : []),
      ],
      rows: [
        ...lines,
        [dict.store.subtotal, formatUsd(order.subtotalCents)],
        [dict.orders.shipping, dict.orders.shippingTbc],
      ],
      button: { label: dict.emails.viewOrder, url: `${siteOrigin()}/${locale}/account/orders/${order.id}` },
      footer: dict.emails.footer,
    }),
  });

  await sendEmail({
    to: await orderRecipients(),
    // Replying to the notice writes straight to the buyer.
    replyTo: buyer.email,
    subject: `${buyer.test ? "[TEST] " : ""}New ${order.dealer ? "dealer " : ""}order ${number} — ${order.clinicName}, ${countryName(order.country, "en")}`,
    ...renderEmail({
      dir: "ltr",
      paragraphs: [
        `${buyer.name} (${buyer.email}) placed order ${number}.`,
        ...(buyer.test ? ["This is a test order: it was placed from one of your own test accounts."] : []),
        `Deliver to: ${order.recipientName}, ${order.clinicName}, ${order.addressLine1}, ${order.city}, ${countryName(order.country, "en")}. Phone ${order.phone}.`,
        ...(order.dealer
          ? [
              "Placed as a dealer: they want a special price and were asked to contact you. Once it is agreed, set it under “Agreed prices” on the order, then confirm.",
            ]
          : []),
        ...(order.note ? [`Note from buyer: ${order.note}`] : []),
      ],
      rows: [...lines, ["Subtotal", formatUsd(order.subtotalCents)]],
      button: { label: "Open in admin", url: adminUrl(`/admin/orders/${order.id}`) },
      footer: "Medistan admin",
    }),
  });
}

/**
 * Tells the buyer their order moved on. A confirmed order carries the total and
 * how to pay it; a shipped order carries its tracking link.
 */
export async function notifyOrderStatus(orderId: string): Promise<void> {
  const data = await load(orderId);
  if (!data) return;
  const { order, items, buyer, locale, dict } = data;
  if (order.status === "pending") return;

  const t = dict.orders;
  const number = formatOrderNumber(order.number);
  const viewOrder = { label: dict.emails.viewOrder, url: `${siteOrigin()}/${locale}/account/orders/${order.id}` };

  if (order.status === "confirmed") {
    const instructions = await getPaymentInstructions();
    // With PayPal on, the order page is where the buyer pays.
    const online = paypalEnabled();
    await sendEmail({
      to: buyer.email,
      subject: fill(dict.emails.confirmedSubject, { number }),
      ...renderEmail({
        dir: locale === "ar" ? "rtl" : "ltr",
        greeting: fill(dict.emails.greeting, { name: buyer.name }),
        paragraphs: [
          dict.emails.confirmedIntro,
          ...(items.some((item) => item.listUnitPriceCents !== null) ? [dict.emails.confirmedAgreed] : []),
          ...(online ? [dict.emails.payOnline] : []),
        ],
        rows: [
          ...items.map((item): [string, string] => [
            `${item.productName} · ${item.label} × ${item.quantity}`,
            formatUsd(item.lineTotalCents),
          ]),
          [dict.store.subtotal, formatUsd(order.subtotalCents)],
          [t.shipping, order.shippingCents === null ? t.shippingTbc : formatUsd(order.shippingCents)],
          [dict.store.total, formatUsd(order.subtotalCents + (order.shippingCents ?? 0))],
        ],
        note: instructions
          ? {
              title: online ? t.payOtherWays : t.paymentTitle,
              verbatim: instructions,
              body: fill(t.paymentReference, { number }),
            }
          : online
            ? undefined
            : { title: t.paymentTitle, body: t.paymentPending },
        button: online ? { ...viewOrder, label: dict.emails.payNow } : viewOrder,
        footer: dict.emails.footer,
      }),
    });
    return;
  }

  const status = {
    paid: t.statusPaid,
    shipped: t.statusShipped,
    delivered: t.statusDelivered,
    cancelled: t.statusCancelled,
  }[order.status];
  const track = order.status === "shipped" ? trackingUrl(order.carrier, order.trackingNumber) : null;

  const rows: [string, string][] = [[t.status, status]];
  if (order.status !== "cancelled") {
    rows.push([dict.store.total, formatUsd(order.subtotalCents + (order.shippingCents ?? 0))]);
  }
  if (order.status === "shipped" && order.trackingNumber) {
    rows.push([t.tracking, `${carrierName(order.carrier) ?? ""} ${order.trackingNumber}`.trim()]);
  }

  await sendEmail({
    to: buyer.email,
    subject: fill(dict.emails.statusSubject, { number, status }),
    ...renderEmail({
      dir: locale === "ar" ? "rtl" : "ltr",
      greeting: fill(dict.emails.greeting, { name: buyer.name }),
      paragraphs: [order.status === "shipped" ? dict.emails.shippedIntro : dict.emails.statusIntro],
      rows,
      button: track
        ? { label: t.trackShipment, url: track }
        : viewOrder,
      footer: dict.emails.footer,
    }),
  });
}

/**
 * Tells the buyer their order is waiting for stock ("delayed"), that the
 * expected date moved ("updated"), or that the stock is in ("resolved").
 * Replying to the message reaches Medistan, which is how a buyer who would
 * rather not wait asks to cancel.
 */
export async function notifyOrderDelay(orderId: string, kind: "delayed" | "updated" | "resolved"): Promise<void> {
  const data = await load(orderId);
  if (!data) return;
  const { order, items, buyer, locale, dict } = data;
  const t = dict.orders;
  const e = dict.emails;
  const number = formatOrderNumber(order.number);
  const layout = {
    dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const),
    greeting: fill(e.greeting, { name: buyer.name }),
    button: { label: e.viewOrder, url: `${siteOrigin()}/${locale}/account/orders/${order.id}` },
    footer: e.footer,
  };

  if (kind === "resolved") {
    await sendEmail({
      to: buyer.email,
      subject: fill(e.delayResolvedSubject, { number }),
      ...renderEmail({
        ...layout,
        paragraphs: [
          e.delayResolvedIntro,
          // What happens next depends on where the order stood while it waited.
          order.status === "pending"
            ? e.delayResolvedConfirm
            : order.status === "confirmed"
              ? e.delayResolvedPay
              : e.delayResolvedNext,
        ],
      }),
    });
    return;
  }

  // The notice may have been removed again before this ran.
  if (!order.delayUntil) return;
  const date = formatDay(order.delayUntil, locale);
  await sendEmail({
    to: buyer.email,
    subject: fill(kind === "updated" ? e.delayUpdatedSubject : e.delaySubject, { number, date }),
    ...renderEmail({
      ...layout,
      paragraphs: [
        kind === "updated" ? e.delayUpdatedIntro : e.delayIntro,
        fill(e.delayWait, { date }),
        // Confirmed and not yet paid: the earlier email asked for payment, so this one takes that back.
        ...(order.status === "confirmed" ? [t.delayPayLater] : []),
        e.delayCancel,
      ],
      rows: [
        ...items
          .filter((item) => item.outOfStock)
          .map((item): [string, string] => [`${item.productName} · ${item.label} × ${item.quantity}`, t.outOfStock]),
        [t.expectedBy, date],
      ],
      note: order.delayNote ? { title: t.delayNoteTitle, verbatim: order.delayNote } : undefined,
    }),
  });
}

/**
 * Tells Medistan what PayPal did with a payment: taken and the order marked
 * paid, held by PayPal, or taken in a way that needs a person to look.
 */
export async function notifyPaypalPayment(orderId: string): Promise<void> {
  const data = await load(orderId);
  if (!data) return;
  const { order, buyer } = data;
  const number = formatOrderNumber(order.number);
  const amount = formatUsd(order.paypalAmountCents ?? order.subtotalCents + (order.shippingCents ?? 0));

  const paid = order.status === "paid" && order.paypalCaptureStatus === "COMPLETED";
  const held = order.paypalCaptureStatus === "PENDING";
  const subject = paid
    ? `Payment received for ${number} — ${amount} by PayPal`
    : held
      ? `PayPal is holding the payment for ${number}`
      : `Check the PayPal payment for ${number}`;
  const explanation = paid
    ? `${buyer.name} (${buyer.email}) paid ${amount} for order ${number} by PayPal. The order is marked paid and the buyer has been told. It is ready to ship.`
    : held
      ? `${buyer.name} (${buyer.email}) paid for order ${number} by PayPal, but PayPal has not released the money yet (a review or a bank payment that takes time). The order stays “Awaiting payment”. When PayPal shows the payment as completed, open the order and use “Check with PayPal”, or mark it paid.`
      : `PayPal took a payment for order ${number} that the shop could not match to it — the amount differs from the order total, or the order was changed while the buyer was paying. Compare the payment in PayPal with the order, then mark the order paid or refund the buyer.`;

  await sendEmail({
    to: await orderRecipients(),
    replyTo: buyer.email,
    subject,
    ...renderEmail({
      dir: "ltr",
      paragraphs: [explanation],
      rows: [
        ["Order", number],
        ["Amount", amount],
        ["PayPal transaction", order.paypalCaptureId ?? "—"],
      ],
      button: { label: "Open in admin", url: adminUrl(`/admin/orders/${order.id}`) },
      footer: "Medistan admin",
    }),
  });
}
