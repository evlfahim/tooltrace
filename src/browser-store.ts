import type { CallRecord, NewCallRecord, QueryFilter } from '../packages/tooltrace-core/src/schema';
import { makeCallRecord, matchesFilter, isCallRecord } from '../packages/tooltrace-core/src/schema';

const KEY = 'tooltrace.records.v1';

/** Browser-safe shim for TraceStore backed by localStorage. */
export class BrowserTraceStore {
  constructor(private readonly key: string = KEY) {}

  private read(): CallRecord[] {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isCallRecord) : [];
    } catch {
      return [];
    }
  }

  private write(records: CallRecord[]) {
    localStorage.setItem(this.key, JSON.stringify(records));
  }

  async append(input: NewCallRecord): Promise<CallRecord> {
    const rec = makeCallRecord(input);
    const all = this.read();
    all.push(rec);
    this.write(all);
    return rec;
  }

  async readAll(): Promise<CallRecord[]> {
    return this.read();
  }

  async query(filter: QueryFilter = {}): Promise<CallRecord[]> {
    return this.read().filter((r) => matchesFilter(r, filter));
  }

  async updateApproval(id: string, approval: CallRecord['approval']): Promise<CallRecord | null> {
    const all = this.read();
    let found: CallRecord | null = null;
    const next = all.map((r) => {
      if (r.id === id) { found = { ...r, approval }; return found; }
      return r;
    });
    if (!found) return null;
    this.write(next);
    return found;
  }

  async seedIfEmpty(records: NewCallRecord[]): Promise<void> {
    if (this.read().length > 0) return;
    for (const r of records) await this.append(r);
  }
}
