import { formatNaira } from "@/lib/money";

export default function RankCard({
  title,
  empty,
  rows,
  max,
  color,
}: {
  title: string;
  empty: string;
  rows: { name: string; kobo: number; count: number }[];
  max: number;
  color: string;
}) {
  return (
    <div className="break-inside-avoid rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-foreground/60">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between text-sm">
                <span className="font-semibold capitalize">{r.name}</span>
                <span className="font-semibold">{formatNaira(r.kobo)}</span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-background">
                <div
                  className={`h-2.5 rounded-full ${color}`}
                  style={{ width: `${Math.max(4, (r.kobo / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
