import { TraceStore } from './store';
import { CallRecord, NewCallRecord, QueryFilter } from './schema';

export interface RecordCallOptions {
  traceId: string;
  prompt: string;
  tool: string;
  args: unknown;
  files?: string[];
  parentId?: string | null;
  tokens?: number;
  cost?: number;
  approval?: CallRecord['approval'];
}

/**
 * Wraps a tool execution, captures args/files/cost/result and appends a
 * CallRecord to the local trace store.
 */
export class Recorder {
  constructor(private readonly store: TraceStore) {}

  async run<T>(opts: RecordCallOptions, fn: () => Promise<T> | T): Promise<CallRecord> {
    const startedAt = new Date().toISOString();
    let result: unknown;
    let error: string | undefined;
    try {
      result = await fn();
    } catch (err: any) {
      error = err?.message ?? String(err);
    }
    const endedAt = new Date().toISOString();
    const input: NewCallRecord = {
      traceId: opts.traceId,
      prompt: opts.prompt,
      tool: opts.tool,
      args: opts.args,
      files: opts.files ?? [],
      parentId: opts.parentId ?? null,
      tokens: opts.tokens ?? 0,
      cost: opts.cost ?? 0,
      approval: opts.approval ?? 'pending',
      startedAt,
      endedAt,
      result: error ? undefined : result,
      error,
    };
    return this.store.append(input);
  }

  query(filter: QueryFilter = {}): Promise<CallRecord[]> {
    return this.store.query(filter);
  }

  readAll(): Promise<CallRecord[]> {
    return this.store.readAll();
  }
}
