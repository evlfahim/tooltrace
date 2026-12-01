import { CallRecord } from './schema';

export interface ReplayDiff {
  resultChanged: boolean;
  errorChanged: boolean;
  filesChanged: boolean;
  tokensDelta: number;
  costDelta: number;
  identical: boolean;
}

export interface ReplayResult {
  record: CallRecord;
  newResult: unknown;
  newError: string | undefined;
  diff: ReplayDiff;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Re-run a recorded call with its recorded args and diff old vs new.
 * `fn` receives the recorded args and returns the new result (or throws).
 */
export async function replayCall(
  record: CallRecord,
  fn: (args: unknown) => Promise<unknown> | unknown,
): Promise<ReplayResult> {
  let newResult: unknown;
  let newError: string | undefined;
  try {
    newResult = await fn(record.args);
  } catch (err: any) {
    newError = err?.message ?? String(err);
  }
  const diff: ReplayDiff = {
    resultChanged: !jsonEqual(record.result, newResult),
    errorChanged: (record.error ?? null) !== (newError ?? null),
    filesChanged: false, // files are not re-captured by the replay fn; see note
    tokensDelta: 0,
    costDelta: 0,
    identical: false,
  };
  diff.identical = !diff.resultChanged && !diff.errorChanged;
  return { record, newResult, newError, diff };
}

/**
 * Build a fresh CallRecord from a replay outcome (for appending to the store).
 */
export function replayRecord(record: CallRecord, replay: ReplayResult, opts: { tokens?: number; cost?: number; files?: string[] } = {}): CallRecord {
  const now = new Date().toISOString();
  return {
    ...record,
    id: `${record.id}-replay-${Date.now().toString(36)}`,
    parentId: record.parentId,
    approval: 'pending',
    tokens: opts.tokens ?? 0,
    cost: opts.cost ?? 0,
    startedAt: now,
    endedAt: now,
    result: replay.newError ? undefined : replay.newResult,
    error: replay.newError,
    files: opts.files ?? record.files,
  };
}
