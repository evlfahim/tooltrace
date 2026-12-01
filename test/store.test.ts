import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TraceStore } from '../packages/tooltrace-core/src/store';
import { makeCallRecord, matchesFilter } from '../packages/tooltrace-core/src/schema';

let dir: string;
let store: TraceStore;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tooltrace-'));
  store = new TraceStore(join(dir, 'trace.jsonl'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('schema', () => {
  it('fills defaults', () => {
    const rec = makeCallRecord({ traceId: 't1', prompt: 'p', tool: 'search', args: { q: 1 } });
    expect(rec.approval).toBe('pending');
    expect(rec.files).toEqual([]);
    expect(rec.tokens).toBe(0);
    expect(rec.cost).toBe(0);
    expect(rec.parentId).toBeNull();
    expect(rec.id).toBeTruthy();
  });

  it('matchesFilter filters by tool/file/approval/cost', () => {
    const rec = makeCallRecord({ traceId: 't1', prompt: 'p', tool: 'search', args: {}, files: ['a.ts'], approval: 'approved', cost: 0.5 });
    expect(matchesFilter(rec, { tool: 'search' })).toBe(true);
    expect(matchesFilter(rec, { tool: 'other' })).toBe(false);
    expect(matchesFilter(rec, { file: 'a.ts' })).toBe(true);
    expect(matchesFilter(rec, { approval: 'approved' })).toBe(true);
    expect(matchesFilter(rec, { minCost: 1 })).toBe(false);
    expect(matchesFilter(rec, { maxCost: 1 })).toBe(true);
  });
});

describe('TraceStore', () => {
  it('appends and reads back records', async () => {
    await store.append({ traceId: 't1', prompt: 'p1', tool: 'search', args: { q: 'a' } });
    await store.append({ traceId: 't1', prompt: 'p2', tool: 'edit', args: { f: 'a.ts' }, parentId: 'x' });
    const all = await store.readAll();
    expect(all).toHaveLength(2);
    expect(all[0].tool).toBe('search');
    expect(all[1].parentId).toBe('x');
  });

  it('returns empty array when file missing', async () => {
    expect(await store.readAll()).toEqual([]);
  });

  it('queries with filter', async () => {
    await store.append({ traceId: 't1', prompt: 'p', tool: 'search', args: {}, cost: 0.1 });
    await store.append({ traceId: 't1', prompt: 'p', tool: 'edit', args: {}, cost: 2 });
    const res = await store.query({ tool: 'edit' });
    expect(res).toHaveLength(1);
    expect(res[0].tool).toBe('edit');
  });

  it('updates approval and persists', async () => {
    const rec = await store.append({ traceId: 't1', prompt: 'p', tool: 'search', args: {} });
    const updated = await store.updateApproval(rec.id, 'approved');
    expect(updated?.approval).toBe('approved');
    const all = await store.readAll();
    expect(all[0].approval).toBe('approved');
  });

  it('returns null when updating unknown id', async () => {
    expect(await store.updateApproval('nope', 'approved')).toBeNull();
  });
});

describe('malformed JSONL tolerance', () => {
  it('skips bad lines and non-record objects', async () => {
    const { writeFile, mkdir } = await import('node:fs/promises');
    const { dirname } = await import('node:path');
    await mkdir(dirname(store.path), { recursive: true });
    await writeFile(store.path, 'not json\n{"id":"x"}\n' + JSON.stringify(makeCallRecord({ traceId: 't', prompt: 'p', tool: 'search', args: {} })) + '\n', 'utf8');
    const all = await store.readAll();
    expect(all).toHaveLength(1);
    expect(all[0].tool).toBe('search');
  });
});

describe('cost filter NaN guard', () => {
  it('ignores NaN min/max cost', () => {
    const rec = makeCallRecord({ traceId: 't', prompt: 'p', tool: 'search', args: {}, cost: 0.5 });
    expect(matchesFilter(rec, { minCost: NaN })).toBe(true);
    expect(matchesFilter(rec, { maxCost: NaN })).toBe(true);
    expect(matchesFilter(rec, { minCost: 0.4, maxCost: 0.6 })).toBe(true);
  });
});
