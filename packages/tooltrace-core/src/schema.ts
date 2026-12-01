export type ApprovalState = 'pending' | 'approved' | 'denied';

export interface CallRecord {
  id: string;
  parentId: string | null;
  traceId: string;
  prompt: string;
  tool: string;
  args: unknown;
  files: string[];
  approval: ApprovalState;
  tokens: number;
  cost: number;
  startedAt: string;
  endedAt: string | null;
  result?: unknown;
  error?: string;
}

export interface NewCallRecord {
  id?: string;
  parentId?: string | null;
  traceId: string;
  prompt: string;
  tool: string;
  args: unknown;
  files?: string[];
  approval?: ApprovalState;
  tokens?: number;
  cost?: number;
  startedAt?: string;
  endedAt?: string | null;
  result?: unknown;
  error?: string;
}

export function makeCallRecord(input: NewCallRecord, idGen: () => string = defaultId): CallRecord {
  const now = new Date().toISOString();
  return {
    id: input.id ?? idGen(),
    parentId: input.parentId ?? null,
    traceId: input.traceId,
    prompt: input.prompt,
    tool: input.tool,
    args: input.args,
    files: input.files ?? [],
    approval: input.approval ?? 'pending',
    tokens: input.tokens ?? 0,
    cost: input.cost ?? 0,
    startedAt: input.startedAt ?? now,
    endedAt: input.endedAt ?? null,
    result: input.result,
    error: input.error,
  };
}

function defaultId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export interface QueryFilter {
  traceId?: string;
  tool?: string;
  file?: string;
  approval?: ApprovalState;
  minCost?: number;
  maxCost?: number;
}

export function matchesFilter(rec: CallRecord, f: QueryFilter): boolean {
  if (f.traceId && rec.traceId !== f.traceId) return false;
  if (f.tool && rec.tool !== f.tool) return false;
  if (f.file && !rec.files.includes(f.file)) return false;
  if (f.approval && rec.approval !== f.approval) return false;
  if (f.minCost !== undefined && rec.cost < f.minCost) return false;
  if (f.maxCost !== undefined && rec.cost > f.maxCost) return false;
  return true;
}
