import { buildTimeline, flattenTimeline } from '../packages/tooltrace-core/src/timeline';
import { makeCallRecord } from '../packages/tooltrace-core/src/schema';
import type { CallRecord, ApprovalState } from '../packages/tooltrace-core/src/schema';
import { isApprovedPath, approvedRecords } from '../packages/tooltrace-core/src/approval';
import { rollup, sortedEntries } from '../packages/tooltrace-core/src/rollup';
import { filterRecords, distinctTools, distinctFiles } from '../packages/tooltrace-core/src/filter';
import type { FilterOptions } from '../packages/tooltrace-core/src/filter';
import { renderMarkdown, renderHtml } from '../packages/tooltrace-core/src/export';
import { BrowserTraceStore } from './browser-store';

const app = document.getElementById('app')!;
const store = new BrowserTraceStore();

const seed: Array<Parameters<typeof makeCallRecord>[0]> = [
  { id: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'read_file', args: { path: 'README.md' }, files: ['README.md'], tokens: 120, cost: 0.002, startedAt: '2026-12-02T10:00:00Z', endedAt: '2026-12-02T10:00:01Z', result: 'ok', approval: 'approved' },
  { id: 'b', parentId: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'search', args: { q: 'timeline' }, files: ['src/core/timeline.ts'], tokens: 80, cost: 0.001, startedAt: '2026-12-02T10:00:01Z', endedAt: '2026-12-02T10:00:02Z', result: 'found', approval: 'approved' },
  { id: 'c', parentId: 'b', traceId: 'demo', prompt: 'Summarize the repo', tool: 'write_file', args: { path: 'out.md' }, files: ['out.md'], tokens: 200, cost: 0.004, startedAt: '2026-12-02T10:00:02Z', endedAt: '2026-12-02T10:00:03Z', result: 'written', approval: 'pending' },
  { id: 'd', traceId: 'demo', prompt: 'Run tests', tool: 'shell', args: { cmd: 'npm test' }, files: [], tokens: 0, cost: 0, startedAt: '2026-12-02T10:01:00Z', endedAt: '2026-12-02T10:01:05Z', result: '16 passed', approval: 'denied' },
];

let records: CallRecord[] = [];
let filter: FilterOptions = (() => { try { return JSON.parse(localStorage.getItem('tooltrace.filter.v1') ?? '{}'); } catch { return {}; } })();
const saveFilter = () => localStorage.setItem('tooltrace.filter.v1', JSON.stringify(filter));

function setFilter(patch: Partial<FilterOptions>) {
  filter = { ...filter, ...patch };
  if (filter.text === '') delete filter.text;
  if (filter.tool === '') delete filter.tool;
  if (filter.file === '') delete filter.file;
  if (!filter.approval) delete filter.approval;
  if (filter.minCost === undefined || !Number.isFinite(filter.minCost)) delete filter.minCost;
  if (filter.maxCost === undefined || !Number.isFinite(filter.maxCost)) delete filter.maxCost;
  saveFilter();
  render();
}

async function setApproval(id: string, approval: ApprovalState) {
  await store.updateApproval(id, approval);
  records = await store.readAll();
  render();
}

function render() {
  const filtered = filterRecords(records, filter);
  const roots = buildTimeline(filtered);
  const flat = flattenTimeline(roots);
  const approved = approvedRecords(filtered);
  const r = rollup(filtered);
  const toolRows = sortedEntries(r.byTool).map(([k, t]) => `<tr><td>${escapeHtml(k)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>$${t.cost.toFixed(3)}</td></tr>`).join('');
  const fileRows = sortedEntries(r.byFile).map(([k, t]) => `<tr><td>${escapeHtml(k)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>$${t.cost.toFixed(3)}</td></tr>`).join('');

  const rows = flat.map(({ node, depth }) => {
    const rec = node.record;
    const files = rec.files.map((f) => `<span class="file">${escapeHtml(f)}</span>`).join(' ');
    const err = rec.error ? `<span class="err">${escapeHtml(rec.error)}</span>` : '';
    const onPath = isApprovedPath(rec, records);
    return `
    <li class="row ${onPath ? '' : 'blocked'}" style="--depth:${depth}">
      <div class="head">
        <span class="tool">${escapeHtml(rec.tool)}</span>
        <span class="${approvalClass(rec.approval)}">${rec.approval}</span>
        <span class="cost">$${rec.cost.toFixed(3)}</span>
        <span class="tokens">${rec.tokens} tok</span>
        ${onPath ? '<span class="path-ok">✓ approved path</span>' : '<span class="path-blocked">blocked</span>'}
      </div>
      <div class="prompt">${escapeHtml(rec.prompt)}</div>
      <div class="meta">${files}${err}</div>
      <div class="actions">
        <button data-id="${rec.id}" data-a="approved" ${rec.approval === 'approved' ? 'disabled' : ''}>Approve</button>
        <button data-id="${rec.id}" data-a="denied" ${rec.approval === 'denied' ? 'disabled' : ''}>Deny</button>
        <button data-id="${rec.id}" data-a="pending" ${rec.approval === 'pending' ? 'disabled' : ''}>Pending</button>
      </div>
    </li>`;
  }).join('');

  app.innerHTML = `
    <header>
      <h1>ToolTrace</h1>
      <p class="sub">Causal timeline · ${filtered.length}/${records.length} calls · ${roots.length} root(s) · ${approved.length} on approved path</p>
      <div class="export-actions">
        <button id="export-md">Export Markdown</button>
        <button id="export-html">Export HTML</button>
      </div>
    </header>
    <section class="filters">
      <input id="f-text" type="search" placeholder="Search prompt / tool / file…" value="${escapeHtml(filter.text ?? '')}">
      <select id="f-tool"><option value="">All tools</option>${distinctTools(records).map((t) => `<option value="${escapeHtml(t)}" ${filter.tool === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}</select>
      <select id="f-file"><option value="">All files</option>${distinctFiles(records).map((f) => `<option value="${escapeHtml(f)}" ${filter.file === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}</select>
      <select id="f-approval"><option value="">Any approval</option><option value="approved" ${filter.approval === 'approved' ? 'selected' : ''}>approved</option><option value="pending" ${filter.approval === 'pending' ? 'selected' : ''}>pending</option><option value="denied" ${filter.approval === 'denied' ? 'selected' : ''}>denied</option></select>
      <input id="f-min" type="number" step="0.001" placeholder="min $" value="${filter.minCost ?? ''}">
      <input id="f-max" type="number" step="0.001" placeholder="max $" value="${filter.maxCost ?? ''}">
      <button id="f-clear">Clear</button>
    </section>
    <section class="summary">
      <h2>Cost / token rollup</h2>
      <p class="totals">Total: ${r.total.calls} calls · ${r.total.tokens} tokens · $${r.total.cost.toFixed(3)}</p>
      <div class="cols">
        <div><h3>By tool</h3><table><thead><tr><th>Tool</th><th>Calls</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>${toolRows}</tbody></table></div>
        <div><h3>By file</h3><table><thead><tr><th>File</th><th>Calls</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>${fileRows}</tbody></table></div>
      </div>
    </section>
    <ul class="timeline">${rows}</ul>
  `;

  const bind = (id: string, fn: (v: string) => void) => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (!el) return;
    el.addEventListener('input', () => {
      const pos = (el as HTMLInputElement).selectionStart;
      fn(el.value);
      const again = document.getElementById(id) as HTMLInputElement | null;
      if (again && pos !== null) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    });
    el.addEventListener('change', () => fn(el.value));
  };
  bind('f-text', (v) => setFilter({ text: v }));
  bind('f-tool', (v) => setFilter({ tool: v }));
  bind('f-file', (v) => setFilter({ file: v }));
  bind('f-approval', (v) => setFilter({ approval: (v || undefined) as ApprovalState | undefined }));
  bind('f-min', (v) => setFilter({ minCost: v === '' ? undefined : (Number.isFinite(Number(v)) ? Number(v) : undefined) }));
  bind('f-max', (v) => setFilter({ maxCost: v === '' ? undefined : (Number.isFinite(Number(v)) ? Number(v) : undefined) }));
  document.getElementById('f-clear')?.addEventListener('click', () => { filter = {}; saveFilter(); render(); });

  document.getElementById('export-md')?.addEventListener('click', () => download('tooltrace.md', renderMarkdown(filtered, 'ToolTrace'), 'text/markdown'));
  document.getElementById('export-html')?.addEventListener('click', () => download('tooltrace.html', renderHtml(filtered, 'ToolTrace'), 'text/html'));

  app.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((btn) => {
    btn.addEventListener('click', () => setApproval(btn.dataset.id!, btn.dataset.a as ApprovalState));
  });
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const approvalClass = (s: string) => `badge badge-${s}`;

async function init() {
  await store.seedIfEmpty(seed);
  records = await store.readAll();
  render();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

init();
