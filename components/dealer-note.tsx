import { MessageCircle } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { cn } from "@/lib/utils";

/**
 * "Dealer or distributor? Special prices are agreed individually — contact us:"
 * followed by the two ways to do it. Dealers do not buy at the shop's prices;
 * this is where they are sent instead.
 */
export function DealerNote({
  text,
  waHref,
  className,
}: {
  text: string;
  /** A prefilled WhatsApp link from `waMsg`. */
  waHref: string;
  className?: string;
}) {
  const link = "font-semibold text-slate-900 underline underline-offset-4";
  return (
    <p className={cn("flex items-start gap-2 text-xs leading-relaxed text-slate-600", className)}>
      <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        {text}{" "}
        <a href={waHref} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp</a>
        {" · "}
        <a href={`mailto:${CONTACT.email}`} dir="ltr" className={link}>{CONTACT.email}</a>
      </span>
    </p>
  );
}
