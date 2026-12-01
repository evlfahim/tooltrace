import { describe, it, expect } from 'vitest';
import { makeCallRecord } from '../packages/tooltrace-core/src/schema';
import { filterRecords, distinctTools, distinctFiles } from '../packages/tooltrace-core/src/filter';

const recs = [
  makeCallRecord({ id: '1', traceId: 't', prompt: 'Summarize repo', tool: 'read_file', args: {}, files: ['README.md'], cost: 0.002, approval: 'approved' }),
  makeCallRecord({ id: '2', traceId: 't', prompt: 'Run tests', tool: 'shell', args: {}, files: [], cost: 0.01, approval: 'pending' }),
  makeCallRecord({ id: '3', traceId: 't', prompt: 'Write docs', tool: 'write_file', args: {}, files: ['README.md', 'docs/a.md'], cost: 0.005, approval: 'denied' }),
];

describe('filterRecords', () => {
  it('filters by tool', () => {
    expect(filterRecords(recs, { tool: 'shell' }).map((r) => r.id)).toEqual(['2']);
  });
  it('filters by file', () => {
    expect(filterRecords(recs, { file: 'README.md' }).map((r) => r.id)).toEqual(['1', '3']);
  });
  it('filters by approval', () => {
    expect(filterRecords(recs, { approval: 'denied' }).map((r) => r.id)).toEqual(['3']);
  });
  it('filters by cost range', () => {
    expect(filterRecords(recs, { minCost: 0.004, maxCost: 0.006 }).map((r) => r.id)).toEqual(['3']);
  });
  it('filters by free text across prompt/tool/files', () => {
    expect(filterRecords(recs, { text: 'summarize' }).map((r) => r.id)).toEqual(['1']);
    expect(filterRecords(recs, { text: 'docs/a' }).map((r) => r.id)).toEqual(['3']);
    expect(filterRecords(recs, { text: 'shell' }).map((r) => r.id)).toEqual(['2']);
  });
  it('combines filters', () => {
    expect(filterRecords(recs, { file: 'README.md', approval: 'approved' }).map((r) => r.id)).toEqual(['1']);
  });
});

describe('distinct helpers', () => {
  it('lists distinct tools and files', () => {
    expect(distinctTools(recs)).toEqual(['read_file', 'shell', 'write_file']);
    expect(distinctFiles(recs)).toEqual(['README.md', 'docs/a.md']);
  });
});
