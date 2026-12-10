"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayPoint } from "@/lib/insights";

const compact = new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export default function WeekChart({ data }: { data: DayPoint[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="#0000000f" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis
            tickLine={false}
            axisLine={false}
            fontSize={11}
            width={48}
            tickFormatter={(v: number) => `₦${compact.format(v)}`}
          />
          <Tooltip
            cursor={{ fill: "#0f513210" }}
            formatter={(value, name) => [full.format(Number(value)), name === "moneyIn" ? "Money in" : "Money out"]}
            contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 16px #0000001a" }}
          />
          <Bar dataKey="moneyIn" fill="#15803d" radius={[6, 6, 0, 0]} maxBarSize={18} />
          <Bar dataKey="moneyOut" fill="#b91c1c" radius={[6, 6, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
