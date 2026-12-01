import { describe, it, expect } from 'vitest';
import { makeCallRecord } from '../packages/tooltrace-core/src/schema';
import { isApprovedPath, approvedPath, approvedRecords } from '../packages/tooltrace-core/src/approval';

const rec = (id: string, parentId: string | null, approval: any) =>
  makeCallRecord({ id, parentId, traceId: 't', prompt: 'p', tool: 'tool', args: {}, approval });

describe('approval gates', () => {
  it('approved root is on an approved path', () => {
    const a = rec('a', null, 'approved');
    expect(isApprovedPath(a, [a])).toBe(true);
  });

  it('child of denied root is not approved', () => {
    const a = rec('a', null, 'denied');
    const b = rec('b', 'a', 'approved');
    expect(isApprovedPath(b, [a, b])).toBe(false);
  });

  it('child of pending root is not approved', () => {
    const a = rec('a', null, 'pending');
    const b = rec('b', 'a', 'approved');
    expect(isApprovedPath(b, [a, b])).toBe(false);
  });

  it('full approved chain is approved', () => {
    const a = rec('a', null, 'approved');
    const b = rec('b', 'a', 'approved');
    const c = rec('c', 'b', 'approved');
    expect(isApprovedPath(c, [a, b, c])).toBe(true);
    expect(approvedPath(c, [a, b, c]).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });

  it('approvedRecords filters to approved paths only', () => {
    const a = rec('a', null, 'approved');
    const b = rec('b', 'a', 'approved');
    const c = rec('c', 'b', 'pending');
    const d = rec('d', null, 'denied');
    expect(approvedRecords([a, b, c, d]).map((r) => r.id)).toEqual(['a', 'b']);
  });
});
