import { after } from "next/server";
import { hasLocale } from "@/app/[lang]/dictionaries";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { isCountryCode } from "@/lib/countries";
import { isSameOrigin, json } from "@/lib/http";
import { notifyOrderPlaced } from "@/lib/order-emails";
import { createOrderFromCart } from "@/lib/orders";
import { getMinimumOrderCents } from "@/lib/settings";
import { getBuyer, isTestAccount } from "@/lib/store";

export const dynamic = "force-dynamic";

function field(form: FormData, name: string, max: number): string | null {
  const value = form.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

/** Place an order from the signed-in buyer's cart. The body carries only the delivery address. */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ error: buyer.state }, buyer.state === "signed-out" ? 401 : 403);

  const form = await request.formData();
  const recipientName = field(form, "recipientName", 120);
  const clinicName = field(form, "clinicName", 200);
  const phone = field(form, "phone", 40);
  const country = field(form, "country", 2);
  const addressLine1 = field(form, "addressLine1", 200);
  const city = field(form, "city", 100);
  const postalCode = field(form, "postalCode", 20);
  if (!recipientName || !clinicName || !phone || !country || !isCountryCode(country) || !addressLine1 || !city || !postalCode) {
    return json({ error: "address" }, 400);
  }

  const locale = field(form, "locale", 5);
  const minimumCents = await getMinimumOrderCents();
  const order = await createOrderFromCart(
    buyer.userId,
    {
      locale: locale && hasLocale(locale) ? locale : "en",
      recipientName,
      clinicName,
      phone,
      country,
      addressLine1,
      addressLine2: field(form, "addressLine2", 200),
      city,
      region: field(form, "region", 100),
      postalCode,
      note: field(form, "note", 1000),
    },
    // A dealer orders like anyone else and says so; the price is agreed afterwards.
    { dealer: form.get("dealer") === "on", minimumCents }
  );
  if (order === "empty") return json({ error: "empty-cart" }, 409);
  if (order === "below-minimum") return json({ error: "below-minimum", minimumCents }, 409);

  // After the response: a slow or failing mail provider must not hold up the order.
  after(() => notifyOrderPlaced(order.id));

  // `test` keeps the shop's own trial orders out of the analytics events.
  return json({ id: order.id, number: order.number, test: await isTestAccount(buyer.userId) }, 201);
}
