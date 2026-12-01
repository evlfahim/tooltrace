import type { CallRecord } from './schema';

export interface Totals {
  calls: number;
  tokens: number;
  cost: number;
}

export interface Rollup {
  total: Totals;
  byTrace: Record<string, Totals>;
  byTool: Record<string, Totals>;
  byFile: Record<string, Totals>;
}

function emptyTotals(): Totals {
  return { calls: 0, tokens: 0, cost: 0 };
}

function add(t: Totals, r: CallRecord) {
  t.calls += 1;
  t.tokens += r.tokens;
  t.cost += r.cost;
}

export function rollup(records: CallRecord[]): Rollup {
  const byTrace: Record<string, Totals> = {};
  const byTool: Record<string, Totals> = {};
  const byFile: Record<string, Totals> = {};
  const total = emptyTotals();

  for (const r of records) {
    add(total, r);
    (byTrace[r.traceId] ??= emptyTotals());
    add(byTrace[r.traceId], r);
    (byTool[r.tool] ??= emptyTotals());
    add(byTool[r.tool], r);
    for (const f of r.files) {
      (byFile[f] ??= emptyTotals());
      add(byFile[f], r);
    }
  }

  return { total, byTrace, byTool, byFile };
}

export function sortedEntries(map: Record<string, Totals>): Array<[string, Totals]> {
  return Object.entries(map).sort((a, b) => b[1].cost - a[1].cost || b[1].tokens - a[1].tokens);
}
