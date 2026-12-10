import { ArrowDownLeft, ArrowUpRight, Trash2 } from "lucide-react";
import { deleteEntry } from "@/app/actions";
import { entryLabel, formatNaira, type EntryRow } from "@/lib/money";

const timeFmt = new Intl.DateTimeFormat("en-NG", {
  timeZone: "Africa/Lagos",
  hour: "numeric",
  minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("en-NG", {
  timeZone: "Africa/Lagos",
  weekday: "short",
  day: "numeric",
  month: "short",
});

export default function EntryList({
  entries,
  back,
  showDay = false,
}: {
  entries: EntryRow[];
  back: string;
  showDay?: boolean;
}) {
  if (entries.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-foreground/60 ring-1 ring-black/5">
        Nothing recorded yet. Your sales and expenses will show here.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl bg-white ring-1 ring-black/5">
      {entries.map((e) => {
        const isSale = e.type === "sale";
        const when = new Date(e.occurred_at);
        return (
          <li key={e.id} className="flex items-center gap-3 p-4">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isSale ? "bg-green-50 text-money-in" : "bg-red-50 text-money-out"
              }`}
            >
              {isSale ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{entryLabel(e)}</p>
              <p className="text-sm text-foreground/55">
                {isSale ? "Sale" : `Expense${e.category ? ` · ${e.category}` : ""}`} ·{" "}
                {isSale && e.cost_kobo != null && (
                  <span
                    className={`font-semibold ${e.amount_kobo - e.cost_kobo >= 0 ? "text-money-in" : "text-money-out"}`}
                  >
                    {e.amount_kobo - e.cost_kobo >= 0 ? "profit " : "loss "}
                    {formatNaira(Math.abs(e.amount_kobo - e.cost_kobo))} ·{" "}
                  </span>
                )}
                {showDay ? `${dayFmt.format(when)}, ` : ""}
                {timeFmt.format(when)}
              </p>
            </div>
            <p className={`font-bold ${isSale ? "text-money-in" : "text-money-out"}`}>
              {isSale ? "+" : "−"}
              {formatNaira(e.amount_kobo)}
            </p>
            <form action={deleteEntry}>
              <input type="hidden" name="id" value={e.id} />
              <input type="hidden" name="back" value={back} />
              <button
                type="submit"
                aria-label="Delete entry"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-foreground/35 hover:text-money-out"
              >
                <Trash2 size={17} />
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
