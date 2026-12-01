import { describe, it, expect } from 'vitest';
import { renderMarkdown, renderHtml, makeCallRecord } from '../packages/tooltrace-core/src';

const rec = (over: Partial<Parameters<typeof makeCallRecord>[0]>) =>
  makeCallRecord({ traceId: 't', prompt: 'p', tool: 'tool', args: { a: 1 }, ...over });

describe('export', () => {
  it('renders markdown with totals and timeline', () => {
    const md = renderMarkdown([rec({ id: 'a', cost: 0.1, tokens: 5 }), rec({ id: 'b', parentId: 'a', cost: 0.2, tokens: 7 })]);
    expect(md).toContain('# ToolTrace');
    expect(md).toContain('Calls: 2');
    expect(md).toContain('Tokens: 12');
    expect(md).toContain('| tool | 2 | 12 | $0.300 |');
    expect(md).toContain('**tool** [pending]');
  });

  it('renders html with totals, tables and timeline', () => {
    const html = renderHtml([rec({ id: 'a', cost: 0.1, tokens: 5, files: ['f1'] })]);
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<strong>1</strong> calls');
    expect(html).toContain('<td>tool</td>');
    expect(html).toContain('<td>f1</td>');
    expect(html).toContain('files: f1');
  });

  it('escapes html in prompts and args', () => {
    const html = renderHtml([rec({ prompt: '<script>alert(1)</script>', args: { x: '<b>' } })]);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('handles empty records', () => {
    const md = renderMarkdown([]);
    expect(md).toContain('Calls: 0');
    const html = renderHtml([]);
    expect(html).toContain('<strong>0</strong> calls');
  });
});
