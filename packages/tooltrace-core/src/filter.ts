import type { CallRecord, QueryFilter } from './schema';
import { matchesFilter } from './schema';

export interface FilterOptions extends QueryFilter {
  /** Free-text search across prompt, tool and file names (case-insensitive). */
  text?: string;
}

export function matchesFilterExt(rec: CallRecord, f: FilterOptions): boolean {
  if (!matchesFilter(rec, f)) return false;
  if (f.text) {
    const q = f.text.toLowerCase();
    const hay = [rec.prompt, rec.tool, rec.traceId, ...rec.files].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function filterRecords(records: CallRecord[], f: FilterOptions = {}): CallRecord[] {
  return records.filter((r) => matchesFilterExt(r, f));
}

/** Distinct tool names present in the records (sorted). */
export function distinctTools(records: CallRecord[]): string[] {
  return [...new Set(records.map((r) => r.tool))].sort();
}

/** Distinct file paths present in the records (sorted). */
export function distinctFiles(records: CallRecord[]): string[] {
  return [...new Set(records.flatMap((r) => r.files))].sort();
}
