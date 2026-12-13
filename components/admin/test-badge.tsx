import { cn } from "@/lib/utils";

/** Marks an order, cart or account that belongs to one of the shop's own test accounts. */
export function TestBadge({ className }: { className?: string }) {
  return (
    <span
      title="From a test account: not counted in the sales figures"
      className={cn(
        "inline-block rounded-full border border-dashed border-fuchsia-400 bg-fuchsia-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-800",
        className
      )}
    >
      Test
    </span>
  );
}
