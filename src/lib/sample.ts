import { startOfLagosDay } from "@/lib/money";

/**
 * A realistic six weeks for a frozen-food seller, for demos.
 * Today is left empty so a live demo shows today's numbers changing.
 */
const COSTS = {
  chicken: { unit: "carton", cost: 20000, price: 23500 },
  turkey: { unit: "carton", cost: 25000, price: 29000 },
  titus: { unit: "carton", cost: 30000, price: 34000 },
  gizzard: { unit: "kilo", cost: 2800, price: 3500 },
} as const;

type Item = keyof typeof COSTS;

// [daysAgo, hour, kind, item/category, quantity, amount override]
type Row =
  | [number, number, "buy", Item, number]
  | [number, number, "sell", Item, number]
  | [number, number, "spend", string, number];

const WEEK: Row[] = [
  [6, 7, "buy", "chicken", 10],
  [6, 7, "buy", "turkey", 6],
  [6, 8, "spend", "transport", 3000],
  [6, 11, "sell", "chicken", 3],
  [6, 15, "sell", "turkey", 2],
  [6, 18, "spend", "fuel", 5000],
  [5, 10, "sell", "chicken", 4],
  [5, 13, "sell", "gizzard", 6],
  [5, 16, "sell", "turkey", 1],
  [5, 17, "spend", "transport", 1500],
  [4, 7, "buy", "titus", 5],
  [4, 7, "buy", "gizzard", 20],
  [4, 8, "spend", "transport", 2500],
  [4, 12, "sell", "titus", 2],
  [4, 14, "sell", "chicken", 2],
  [4, 17, "sell", "gizzard", 5],
  [4, 19, "spend", "electricity", 4000],
  [3, 9, "spend", "staff", 3000],
  [3, 11, "sell", "turkey", 2],
  [3, 15, "sell", "titus", 1],
  [3, 18, "spend", "fuel", 5000],
  [2, 7, "buy", "chicken", 8],
  [2, 8, "spend", "transport", 3000],
  [2, 10, "sell", "chicken", 5],
  [2, 13, "sell", "gizzard", 4],
  [2, 16, "sell", "titus", 2],
  [2, 18, "spend", "personal", 1500],
  [1, 9, "sell", "chicken", 3],
  [1, 12, "sell", "turkey", 1],
  [1, 14, "sell", "gizzard", 3],
  [1, 16, "spend", "transport", 2000],
  [1, 19, "spend", "fuel", 5000],
];

export function sampleWeek(now = new Date()) {
  const costs = (Object.entries(COSTS) as [Item, (typeof COSTS)[Item]][]).map(([item, c]) => ({
    item,
    unit: c.unit,
    unit_cost_kobo: c.cost * 100,
    source: "manual",
    created_at: new Date(startOfLagosDay(43, now).getTime() + 7 * 3600 * 1000).toISOString(),
  }));

  // Six weeks of trading: this week's pattern repeated back in time, a little different each week.
  const rows = [0, 1, 2, 3, 4, 5].flatMap((w) =>
    WEEK.filter((row, i) => !(w > 0 && row[2] === "sell" && (i + w) % 5 === 0)).map(
      ([daysAgo, hour, kind, what, n]) => [daysAgo + 7 * w, hour, kind, what, n] as Row,
    ),
  );

  const entries = rows.map(([daysAgo, hour, kind, what, n], i) => {
    const occurred_at = new Date(
      startOfLagosDay(daysAgo, now).getTime() + hour * 3600 * 1000 + ((i * 7) % 50) * 60 * 1000,
    ).toISOString();
    if (kind === "spend") {
      return {
        type: "expense",
        amount_kobo: n * 100,
        cost_kobo: null,
        item: null,
        quantity: null,
        unit: null,
        category: what,
        occurred_at,
        source: "manual",
        raw_input: "sample data",
      };
    }
    const c = COSTS[what as Item];
    return kind === "buy"
      ? {
          type: "expense",
          amount_kobo: n * c.cost * 100,
          cost_kobo: null,
          item: what,
          quantity: n,
          unit: c.unit,
          category: "stock",
          occurred_at,
          source: "manual",
          raw_input: "sample data",
        }
      : {
          type: "sale",
          amount_kobo: n * c.price * 100,
          cost_kobo: n * c.cost * 100,
          item: what,
          quantity: n,
          unit: c.unit,
          category: null,
          occurred_at,
          source: "manual",
          raw_input: "sample data",
        };
  });

  return { costs, entries };
}
