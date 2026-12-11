// Calendar periods in Lagos time (UTC+1 all year, no daylight saving).
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export type PeriodKey = "this-month" | "last-month" | "this-year" | "last-year";

export const PERIOD_KEYS: { key: PeriodKey; label: string }[] = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "this-year", label: "This year" },
  { key: "last-year", label: "Last year" },
];

export type Period = {
  key: PeriodKey;
  label: string; // e.g. "December 2026"
  start: Date;
  end: Date; // exclusive
  prevStart: Date;
  prevEnd: Date;
  prevLabel: string;
  granularity: "day" | "month";
  isCurrent: boolean; // still running (this month / this year)
};

const monthName = new Intl.DateTimeFormat("en-NG", { month: "long", timeZone: "UTC" });

/** Midnight Lagos time on the 1st of a month, as a UTC Date. Month may overflow (12 → next year). */
export function lagosMonthStart(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 1) - LAGOS_OFFSET_MS);
}

function lagosYearMonth(now: Date) {
  const d = new Date(now.getTime() + LAGOS_OFFSET_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
}

function monthLabel(y: number, m: number) {
  const d = new Date(Date.UTC(y, m, 15));
  return `${monthName.format(d)} ${d.getUTCFullYear()}`;
}

/** For a period still running, compare like-for-like: the same stretch of the previous period. */
function likeForLike(p: Period, now: Date, prevWord: string): Period {
  if (!p.isCurrent) return p;
  const elapsed = Math.max(0, now.getTime() - p.start.getTime());
  const cut = new Date(Math.min(p.prevStart.getTime() + elapsed, p.prevEnd.getTime()));
  return { ...p, prevEnd: cut, prevLabel: `the same days of ${prevWord}` };
}

export function resolvePeriod(raw: unknown, now = new Date()): Period {
  const p = resolvePeriodFull(raw, now);
  return likeForLike(p, now, p.prevLabel);
}

function resolvePeriodFull(raw: unknown, now: Date): Period {
  const key: PeriodKey = PERIOD_KEYS.some((p) => p.key === raw) ? (raw as PeriodKey) : "this-month";
  const { y, m } = lagosYearMonth(now);

  if (key === "this-month" || key === "last-month") {
    const mm = key === "this-month" ? m : m - 1;
    const yy = y + Math.floor(mm / 12);
    const mo = ((mm % 12) + 12) % 12;
    return {
      key,
      label: monthLabel(yy, mo),
      start: lagosMonthStart(yy, mo),
      end: lagosMonthStart(yy, mo + 1),
      prevStart: lagosMonthStart(yy, mo - 1),
      prevEnd: lagosMonthStart(yy, mo),
      prevLabel: monthLabel(mo === 0 ? yy - 1 : yy, (mo + 11) % 12),
      granularity: "day",
      isCurrent: key === "this-month",
    };
  }

  const yy = key === "this-year" ? y : y - 1;
  return {
    key,
    label: String(yy),
    start: lagosMonthStart(yy, 0),
    end: lagosMonthStart(yy + 1, 0),
    prevStart: lagosMonthStart(yy - 1, 0),
    prevEnd: lagosMonthStart(yy, 0),
    prevLabel: String(yy - 1),
    granularity: "month",
    isCurrent: key === "this-year",
  };
}

/** Buckets for the chart: each day of the month, or each month of the year. */
export function buckets(p: Period): { label: string; start: Date; end: Date }[] {
  const out: { label: string; start: Date; end: Date }[] = [];
  if (p.granularity === "day") {
    for (let t = p.start.getTime(), i = 1; t < p.end.getTime(); t += 86400000, i++) {
      out.push({ label: String(i), start: new Date(t), end: new Date(t + 86400000) });
    }
  } else {
    const year = new Date(p.start.getTime() + LAGOS_OFFSET_MS).getUTCFullYear();
    const short = new Intl.DateTimeFormat("en-NG", { month: "short", timeZone: "UTC" });
    for (let mo = 0; mo < 12; mo++) {
      out.push({
        label: short.format(new Date(Date.UTC(year, mo, 15))),
        start: lagosMonthStart(year, mo),
        end: lagosMonthStart(year, mo + 1),
      });
    }
  }
  return out;
}
