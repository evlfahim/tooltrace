import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TraceStore } from '../packages/tooltrace-core/src/store';
import { Recorder } from '../packages/tooltrace-core/src/recorder';

let dir: string;
let store: TraceStore;
let recorder: Recorder;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tooltrace-rec-'));
  store = new TraceStore(join(dir, 'trace.jsonl'));
  recorder = new Recorder(store);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('Recorder', () => {
  it('records a successful call with result and timestamps', async () => {
    const rec = await recorder.run(
      { traceId: 't1', prompt: 'fix bug', tool: 'edit_file', args: { path: 'a.ts' }, files: ['a.ts'], tokens: 120, cost: 0.01 },
      async () => ({ ok: true })
    );
    expect(rec.id).toBeTruthy();
    expect(rec.result).toEqual({ ok: true });
    expect(rec.error).toBeUndefined();
    expect(rec.endedAt).toBeTruthy();
    expect(rec.files).toEqual(['a.ts']);
    const all = await recorder.readAll();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(rec.id);
  });

  it('records a failed call with error and no result', async () => {
    const rec = await recorder.run(
      { traceId: 't1', prompt: 'run tests', tool: 'run_tests', args: {} },
      async () => { throw new Error('boom'); }
    );
    expect(rec.error).toBe('boom');
    expect(rec.result).toBeUndefined();
    expect(rec.endedAt).toBeTruthy();
  });

  it('queries by traceId and tool', async () => {
    await recorder.run({ traceId: 't1', prompt: 'p', tool: 'a', args: {} }, () => 1);
    await recorder.run({ traceId: 't1', prompt: 'p', tool: 'b', args: {} }, () => 2);
    await recorder.run({ traceId: 't2', prompt: 'p', tool: 'a', args: {} }, () => 3);
    const t1 = await recorder.query({ traceId: 't1' });
    expect(t1).toHaveLength(2);
    const a = await recorder.query({ tool: 'a' });
    expect(a).toHaveLength(2);
  });

  it('links parent/child via parentId', async () => {
    const parent = await recorder.run({ traceId: 't1', prompt: 'p', tool: 'a', args: {} }, () => 1);
    const child = await recorder.run({ traceId: 't1', prompt: 'p', tool: 'b', args: {}, parentId: parent.id }, () => 2);
    expect(child.parentId).toBe(parent.id);
  });
});
