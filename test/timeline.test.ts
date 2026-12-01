import { describe, it, expect } from 'vitest';
import { buildTimeline, flattenTimeline } from '../packages/tooltrace-core/src/timeline';
import { makeCallRecord } from '../packages/tooltrace-core/src/schema';

const rec = (id: string, parentId: string | null, startedAt: string) =>
  makeCallRecord({ id, parentId, traceId: 't1', prompt: 'p', tool: 'tool', args: {}, startedAt });

describe('buildTimeline', () => {
  it('groups children under parents', () => {
    const nodes = buildTimeline([
      rec('a', null, '2026-01-01T00:00:00Z'),
      rec('b', 'a', '2026-01-01T00:00:01Z'),
      rec('c', 'a', '2026-01-01T00:00:02Z'),
    ]);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].record.id).toBe('a');
    expect(nodes[0].children.map((c) => c.record.id)).toEqual(['b', 'c']);
  });

  it('treats unknown parentId as root', () => {
    const nodes = buildTimeline([rec('x', 'missing', '2026-01-01T00:00:00Z')]);
    expect(nodes).toHaveLength(1);
  });

  it('breaks cycles', () => {
    const nodes = buildTimeline([
      rec('a', 'b', '2026-01-01T00:00:00Z'),
      rec('b', 'a', '2026-01-01T00:00:01Z'),
    ]);
    // cycle broken: no infinite loop, both nodes appear as roots
    expect(nodes).toHaveLength(2);
  });

  it('flattens in depth-first order', () => {
    const nodes = buildTimeline([
      rec('a', null, '2026-01-01T00:00:00Z'),
      rec('b', 'a', '2026-01-01T00:00:01Z'),
      rec('c', 'b', '2026-01-01T00:00:02Z'),
    ]);
    const flat = flattenTimeline(nodes);
    expect(flat.map((f) => f.node.record.id)).toEqual(['a', 'b', 'c']);
    expect(flat.map((f) => f.depth)).toEqual([0, 1, 2]);
  });
});
