import { describe, it, expect } from 'vitest';
import { replayCall, replayRecord } from '../packages/tooltrace-core/src/replay';
import { makeCallRecord } from '../packages/tooltrace-core/src/schema';

const base = () =>
  makeCallRecord({
    id: 'r1', traceId: 't1', prompt: 'p', tool: 'tool', args: { q: 'x' },
    result: { answer: 42 }, tokens: 10, cost: 0.01, startedAt: '2026-01-01T00:00:00Z',
  });

describe('replayCall', () => {
  it('reports identical when result matches', async () => {
    const r = await replayCall(base(), async () => ({ answer: 42 }));
    expect(r.diff.identical).toBe(true);
    expect(r.diff.resultChanged).toBe(false);
  });

  it('detects changed result', async () => {
    const r = await replayCall(base(), async () => ({ answer: 43 }));
    expect(r.diff.resultChanged).toBe(true);
    expect(r.diff.identical).toBe(false);
  });

  it('captures error from fn', async () => {
    const r = await replayCall(base(), async () => { throw new Error('boom'); });
    expect(r.newError).toBe('boom');
    expect(r.diff.errorChanged).toBe(true);
  });

  it('passes recorded args to fn', async () => {
    let seen: unknown;
    await replayCall(base(), async (args) => { seen = args; return null; });
    expect(seen).toEqual({ q: 'x' });
  });
});

describe('replayRecord', () => {
  it('creates a new record with replay id and pending approval', async () => {
    const rec = base();
    const r = await replayCall(rec, async () => ({ answer: 42 }));
    const nr = replayRecord(rec, r, { tokens: 5, cost: 0.02 });
    expect(nr.id).toMatch(/^r1-replay-/);
    expect(nr.approval).toBe('pending');
    expect(nr.tokens).toBe(5);
    expect(nr.cost).toBe(0.02);
    expect(nr.result).toEqual({ answer: 42 });
  });
});

describe('replayCall diff dimensions', () => {
  it('detects file changes', async () => {
    const r = await replayCall(base(), async () => ({ answer: 42 }), { files: ['a.ts'] });
    expect(r.diff.filesChanged).toBe(true);
    expect(r.diff.identical).toBe(false);
  });

  it('detects token and cost deltas', async () => {
    const r = await replayCall(base(), async () => ({ answer: 42 }), { tokens: 15, cost: 0.02 });
    expect(r.diff.tokensDelta).toBe(5);
    expect(r.diff.costDelta).toBeCloseTo(0.01);
    expect(r.diff.identical).toBe(false);
  });

  it('reports identical when files/tokens/cost match', async () => {
    const r = await replayCall(base(), async () => ({ answer: 42 }), { files: [], tokens: 10, cost: 0.01 });
    expect(r.diff.identical).toBe(true);
  });

  it('is not identical when only cost differs', async () => {
    const r = await replayCall(base(), async () => ({ answer: 42 }), { cost: 0.02 });
    expect(r.diff.identical).toBe(false);
  });
});
