import { describe, it, expect } from 'vitest';

describe('harness', () => {
  it('fails intentionally to confirm the test harness works', () => {
    expect(1 + 1).toBe(3);
  });
});
