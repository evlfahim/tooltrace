import { buildTimeline, flattenTimeline, makeCallRecord } from './core';
import type { CallRecord } from './core';

const app = document.getElementById('app')!;

const sample: CallRecord[] = [
  makeCallRecord({ id: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'read_file', args: { path: 'README.md' }, files: ['README.md'], tokens: 120, cost: 0.002, startedAt: '2026-12-02T10:00:00Z', endedAt: '2026-12-02T10:00:01Z', result: 'ok', approval: 'approved' }),
  makeCallRecord({ id: 'b', parentId: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'search', args: { q: 'timeline' }, files: ['src/core/timeline.ts'], tokens: 80, cost: 0.001, startedAt: '2026-12-02T10:00:01Z', endedAt: '2026-12-02T10:00:02Z', result: 'found', approval: 'approved' }),
  makeCallRecord({ id: 'c', parentId: 'b', traceId: 'demo', prompt: 'Summarize the repo', tool: 'write_file', args: { path: 'out.md' }, files: ['out.md'], tokens: 200, cost: 0.004, startedAt: '2026-12-02T10:00:02Z', endedAt: '2026-12-02T10:00:03Z', result: 'written', approval: 'pending' }),
  makeCallRecord({ id: 'd', traceId: 'demo', prompt: 'Run tests', tool: 'shell', args: { cmd: 'npm test' }, files: [], tokens: 0, cost: 0, startedAt: '2026-12-02T10:01:00Z', endedAt: '2026-12-02T10:01:05Z', result: '16 passed', approval: 'denied' }),
];

const roots = buildTimeline(sample);
const flat = flattenTimeline(roots);

const approvalClass = (s: string) => `badge badge-${s}`;

const rows = flat.map(({ node, depth }) => {
  const r = node.record;
  const files = r.files.map((f) => `<span class="file">${escapeHtml(f)}</span>`).join(' ');
  const err = r.error ? `<span class="err">${escapeHtml(r.error)}</span>` : '';
  return `
    <li class="row" style="--depth:${depth}">
      <div class="head">
        <span class="tool">${escapeHtml(r.tool)}</span>
        <span class="${approvalClass(r.approval)}">${r.approval}</span>
        <span class="cost">$${r.cost.toFixed(3)}</span>
        <span class="tokens">${r.tokens} tok</span>
      </div>
      <div class="prompt">${escapeHtml(r.prompt)}</div>
      <div class="meta">${files}${err}</div>
    </li>`;
}).join('');

app.innerHTML = `
  <header>
    <h1>ToolTrace</h1>
    <p class="sub">Causal timeline · ${sample.length} calls · ${roots.length} root(s)</p>
  </header>
  <ul class="timeline">${rows}</ul>
`;

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
