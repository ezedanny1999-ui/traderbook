import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { removeItemCost, setItemCost } from "@/app/actions";
import BottomNav from "@/components/BottomNav";
import { loadCosts } from "@/lib/costs";
import { formatNaira } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const when = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });

export default async function PricesPage({ searchParams }: PageProps<"/prices">) {
  const { saved } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const costs = await loadCosts(supabase, user.id);
  const items = Object.entries(costs).sort(([a], [b]) => a.localeCompare(b));

  const input =
    "h-11 w-full rounded-xl border border-black/10 bg-white px-3 outline-none focus:border-brand";

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-8 pb-28">
        <header className="flex items-center gap-3">
          <Link
            href="/home"
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-black/5"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold">My cost prices</h1>
            <p className="text-sm text-foreground/60">What one unit costs you to buy.</p>
          </div>
        </header>

        {saved && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-light p-3 text-brand">
            <CheckCircle2 size={18} /> Price saved. New sales will use it.
          </p>
        )}

        <p className="mt-4 rounded-2xl bg-white p-4 text-sm text-foreground/70 ring-1 ring-black/5">
          💡 You rarely need this page. When you say <b>“I buy 10 carton chicken 70k”</b>, TraderBook
          learns that chicken costs ₦7,000 per carton. Change a price here, or just say{" "}
          <b>“chicken don go 7,500 per carton”</b>.
        </p>

        <ul className="mt-4 space-y-3">
          {items.length === 0 && (
            <li className="rounded-2xl bg-white p-6 text-center text-foreground/60 ring-1 ring-black/5">
              No cost prices yet. Record a stock purchase or add one below.
            </li>
          )}
          {items.map(([item, c]) => (
            <li key={item} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
              <div className="flex items-baseline justify-between">
                <p className="text-lg font-bold capitalize">{item}</p>
                <p className="text-xs text-foreground/50">since {when.format(new Date(c.updated_at))}</p>
              </div>
              <p className="text-foreground/70">
                {formatNaira(c.unit_cost_kobo)}
                {c.unit ? ` per ${c.unit}` : ""}
              </p>
              <form action={setItemCost} className="mt-3 flex gap-2">
                <input type="hidden" name="item" value={item} />
                <input type="hidden" name="unit" value={c.unit ?? ""} />
                <label className="flex flex-1 items-center rounded-xl border border-black/10 px-2 focus-within:border-brand">
                  <span className="font-bold text-foreground/50">₦</span>
                  <input
                    name="cost"
                    inputMode="decimal"
                    required
                    placeholder="New price"
                    className="h-11 w-full bg-transparent px-1 outline-none"
                  />
                </label>
                <button type="submit" className="h-11 rounded-xl bg-brand px-4 font-semibold text-white">
                  Update
                </button>
              </form>
              <form action={removeItemCost} className="mt-2 text-right">
                <input type="hidden" name="item" value={item} />
                <button type="submit" className="inline-flex items-center gap-1 text-sm text-foreground/50">
                  <Trash2 size={14} /> Remove
                </button>
              </form>
            </li>
          ))}
        </ul>

        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <h2 className="font-bold">Add an item</h2>
          <form action={setItemCost} className="mt-3 grid grid-cols-2 gap-2">
            <input name="item" required placeholder="Item, e.g. turkey" className={`${input} col-span-2`} />
            <input name="unit" placeholder="Unit, e.g. carton" className={input} />
            <input name="cost" required inputMode="decimal" placeholder="Cost ₦" className={input} />
            <button type="submit" className="col-span-2 h-11 rounded-xl bg-brand font-semibold text-white">
              Save price
            </button>
          </form>
        </section>
      </main>
      <BottomNav />
    </>
  );
}
