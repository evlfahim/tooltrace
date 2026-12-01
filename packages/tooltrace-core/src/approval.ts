import { CallRecord } from './schema';

/**
 * A call is on an "approved path" when it and every ancestor in its chain
 * are approved. Pending/denied anywhere in the chain blocks replay.
 */
export function isApprovedPath(record: CallRecord, all: CallRecord[]): boolean {
  const byId = new Map(all.map((r) => [r.id, r]));
  let cur: CallRecord | undefined = record;
  const seen = new Set<string>();
  while (cur) {
    if (cur.approval !== 'approved') return false;
    if (seen.has(cur.id)) return false;
    seen.add(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return true;
}

/** All records on the approved path for `record` (record first, then ancestors). */
export function approvedPath(record: CallRecord, all: CallRecord[]): CallRecord[] {
  const byId = new Map(all.map((r) => [r.id, r]));
  const out: CallRecord[] = [];
  let cur: CallRecord | undefined = record;
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    out.push(cur);
    seen.add(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return out;
}

/** Records that are eligible for replay (approved path). */
export function approvedRecords(all: CallRecord[]): CallRecord[] {
  return all.filter((r) => isApprovedPath(r, all));
}
