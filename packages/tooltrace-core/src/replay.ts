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

export interface ReplayOptions {
  /** Files touched by the re-run (compared against record.files). */
  files?: string[];
  /** Tokens consumed by the re-run (compared against record.tokens). */
  tokens?: number;
  /** Cost of the re-run (compared against record.cost). */
  cost?: number;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function filesEqual(a: string[] | undefined, b: string[] | undefined): boolean {
  const x = [...(a ?? [])].sort();
  const y = [...(b ?? [])].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/**
 * Re-run a recorded call with its recorded args and diff old vs new.
 * `fn` receives the recorded args and returns the new result (or throws).
 * Pass `opts.files/tokens/cost` to compare those dimensions too.
 */
export async function replayCall(
  record: CallRecord,
  fn: (args: unknown) => Promise<unknown> | unknown,
  opts: ReplayOptions = {},
): Promise<ReplayResult> {
  let newResult: unknown;
  let newError: string | undefined;
  try {
    newResult = await fn(record.args);
  } catch (err: any) {
    newError = err?.message ?? String(err);
  }
  const newFiles = opts.files ?? record.files;
  const newTokens = opts.tokens ?? record.tokens;
  const newCost = opts.cost ?? record.cost;
  const diff: ReplayDiff = {
    resultChanged: !jsonEqual(record.result, newResult),
    errorChanged: (record.error ?? null) !== (newError ?? null),
    filesChanged: !filesEqual(record.files, newFiles),
    tokensDelta: newTokens - record.tokens,
    costDelta: newCost - record.cost,
    identical: false,
  };
  diff.identical =
    !diff.resultChanged &&
    !diff.errorChanged &&
    !diff.filesChanged &&
    diff.tokensDelta === 0 &&
    Math.abs(diff.costDelta) < 1e-12;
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
