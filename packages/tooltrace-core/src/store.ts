import { appendFile, readFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { CallRecord, NewCallRecord, QueryFilter, makeCallRecord, matchesFilter, isCallRecord } from './schema';

export class TraceStore {
  constructor(public readonly path: string) {}

  async append(input: NewCallRecord): Promise<CallRecord> {
    const rec = makeCallRecord(input);
    await mkdir(dirname(this.path), { recursive: true });
    await appendFile(this.path, JSON.stringify(rec) + '\n', 'utf8');
    return rec;
  }

  async readAll(): Promise<CallRecord[]> {
    let raw: string;
    try {
      raw = await readFile(this.path, 'utf8');
    } catch (err: any) {
      if (err?.code === 'ENOENT') return [];
      throw err;
    }
    const out: CallRecord[] = [];
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        if (isCallRecord(parsed)) out.push(parsed);
      } catch {
        // skip malformed line
      }
    }
    return out;
  }

  async query(filter: QueryFilter = {}): Promise<CallRecord[]> {
    const all = await this.readAll();
    return all.filter((r) => matchesFilter(r, filter));
  }

  async updateApproval(id: string, approval: CallRecord['approval']): Promise<CallRecord | null> {
    const all = await this.readAll();
    let found: CallRecord | null = null;
    const next = all.map((r) => {
      if (r.id === id) {
        found = { ...r, approval };
        return found;
      }
      return r;
    });
    if (!found) return null;
    const { writeFile, mkdir: mk } = await import('node:fs/promises');
    await mk(dirname(this.path), { recursive: true });
    await writeFile(this.path, next.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
    return found;
  }
}
