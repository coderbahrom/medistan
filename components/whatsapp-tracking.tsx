"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/**
 * Reports every click on a WhatsApp link as a `generate_lead` event.
 *
 * WhatsApp is how the site converts, and before this nothing recorded it: a
 * visit that ended in a conversation looked the same as one that bounced. One
 * listener on the document covers every quote button on every page, including
 * ones added later.
 */
export function WhatsAppTracking() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href^="https://wa.me/"]');
      if (!link) return;
      const path = window.location.pathname;
      // /en/products/renew-oss → "renew-oss"; category and home pages have no product.
      const product = path.match(/^\/[a-z]{2}\/products\/([a-z0-9-]+)$/)?.[1];
      track("generate_lead", {
        method: "whatsapp",
        page_path: path,
        product: product && !["bone-graft-material", "membrane"].includes(product) ? product : undefined,
        link_text: (link.textContent ?? "").trim().slice(0, 60) || (link.getAttribute("aria-label") ?? undefined),
      });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
