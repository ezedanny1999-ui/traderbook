import Link from "next/link";
import { Sun } from "lucide-react";
import { markPricesChecked } from "@/app/actions";
import type { CostMap } from "@/lib/costs";
import { formatNaira } from "@/lib/money";

/** Morning check: are yesterday's cost prices still right? Never blocks recording. */
function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hour12: false }).format(new Date()),
  );
  return hour < 12 ? "Good morning!" : hour < 17 ? "Good afternoon!" : "Good evening!";
}

export default function PriceCheckCard({ costs }: { costs: CostMap }) {
  const items = Object.entries(costs).slice(0, 5);
  const more = Object.keys(costs).length - items.length;
  return (
    <section className="mt-6 rounded-3xl bg-amber-50 p-5 ring-1 ring-amber-200">
      <h2 className="flex items-center gap-2 text-lg font-bold text-amber-950">
        <Sun size={20} className="text-amber-500" /> {greeting()} Have your prices changed today?
      </h2>
      <ul className="mt-3 space-y-1 text-amber-950">
        {items.map(([item, c]) => (
          <li key={item} className="flex justify-between">
            <span className="capitalize">{item}</span>
            <span className="font-semibold">
              {formatNaira(c.unit_cost_kobo)}
              {c.unit ? <span className="font-normal text-amber-900/70"> / {c.unit}</span> : null}
            </span>
          </li>
        ))}
        {more > 0 && <li className="text-sm text-amber-900/70">+ {more} more</li>}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <form action={markPricesChecked}>
          <button type="submit" className="h-12 w-full rounded-xl bg-brand font-semibold text-white">
            Same as before
          </button>
        </form>
        <Link
          href="/prices"
          className="flex h-12 items-center justify-center rounded-xl bg-white font-semibold text-brand ring-1 ring-brand/30"
        >
          Update prices
        </Link>
      </div>
      <p className="mt-2 text-xs text-amber-900/70">Or just say it: “chicken don go 7,500 per carton”.</p>
    </section>
  );
}
