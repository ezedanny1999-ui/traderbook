// Runs the parse test cases against the real AI model.
// Usage: ANTHROPIC_API_KEY=sk-ant-... node scripts/test-parse.ts
import { readFileSync } from "node:fs";
import { parseEntries } from "../src/lib/parse.ts";

type Expect = { type: string; amount_naira: number; [k: string]: unknown };
type Case = { input: string; expect: Expect[]; clarify?: boolean; price_updates?: { item: string; unit_cost_naira: number }[] };

const cases: Case[] = JSON.parse(readFileSync(new URL("../tests/parse.cases.json", import.meta.url), "utf8"));
let passed = 0;

for (const c of cases) {
  const result = await parseEntries(c.input);
  const problems: string[] = [];
  if (result.entries.length !== c.expect.length) {
    problems.push(`expected ${c.expect.length} entries, got ${result.entries.length}`);
  } else {
    c.expect.forEach((exp, i) => {
      const got = result.entries[i] as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(exp)) {
        if (got[k] !== v) problems.push(`entry ${i} ${k}: expected ${v}, got ${got[k]}`);
      }
    });
  }
  for (const pu of c.price_updates ?? []) {
    const got = result.price_updates.find((p) => p.item === pu.item);
    if (!got || got.unit_cost_naira !== pu.unit_cost_naira) problems.push(`price update ${pu.item}: expected ${pu.unit_cost_naira}, got ${got?.unit_cost_naira}`);
  }
  if (c.clarify !== undefined && Boolean(result.needs_clarification) !== c.clarify) {
    problems.push(`clarification expected ${c.clarify}, got ${JSON.stringify(result.needs_clarification)}`);
  }
  if (problems.length === 0) passed++;
  console.log(`${problems.length ? "✗" : "✓"} ${c.input}${problems.length ? "\n    " + problems.join("\n    ") : ""}`);
}

console.log(`\n${passed}/${cases.length} passed`);
process.exit(passed === cases.length ? 0 : 1);
