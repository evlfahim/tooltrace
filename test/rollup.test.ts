import { describe, it, expect } from 'vitest';
import { rollup, sortedEntries, makeCallRecord } from '../packages/tooltrace-core/src';

const rec = (over: Partial<Parameters<typeof makeCallRecord>[0]>) =>
  makeCallRecord({ traceId: 't', prompt: 'p', tool: 'tool', args: {}, ...over });

describe('rollup', () => {
  it('totals calls, tokens, cost', () => {
    const r = rollup([
      rec({ tokens: 10, cost: 0.1 }),
      rec({ tokens: 20, cost: 0.2 }),
    ]);
    expect(r.total.calls).toBe(2);
    expect(r.total.tokens).toBe(30);
    expect(r.total.cost).toBeCloseTo(0.3);
  });

  it('groups by trace, tool, file', () => {
    const r = rollup([
      rec({ traceId: 't1', tool: 'a', files: ['f1', 'f2'], tokens: 5, cost: 0.1 }),
      rec({ traceId: 't1', tool: 'b', files: ['f2'], tokens: 7, cost: 0.2 }),
      rec({ traceId: 't2', tool: 'a', files: ['f1'], tokens: 1, cost: 0.05 }),
    ]);
    expect(r.byTrace.t1.calls).toBe(2);
    expect(r.byTrace.t2.tokens).toBe(1);
    expect(r.byTool.a.calls).toBe(2);
    expect(r.byTool.b.cost).toBeCloseTo(0.2);
    expect(r.byFile.f1.calls).toBe(2);
    expect(r.byFile.f2.tokens).toBe(12);
  });

  it('sortedEntries sorts by cost desc', () => {
    const r = rollup([
      rec({ tool: 'cheap', cost: 0.01 }),
      rec({ tool: 'pricey', cost: 0.5 }),
    ]);
    expect(sortedEntries(r.byTool).map(([k]) => k)).toEqual(['pricey', 'cheap']);
  });

  it('handles empty input', () => {
    const r = rollup([]);
    expect(r.total).toEqual({ calls: 0, tokens: 0, cost: 0 });
    expect(r.byTool).toEqual({});
  });
});
