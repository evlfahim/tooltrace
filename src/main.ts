import { buildTimeline, flattenTimeline, makeCallRecord, isApprovedPath, approvedRecords, rollup, sortedEntries } from './core';
import type { CallRecord, ApprovalState } from './core';

const app = document.getElementById('app')!;

let sample: CallRecord[] = [
  makeCallRecord({ id: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'read_file', args: { path: 'README.md' }, files: ['README.md'], tokens: 120, cost: 0.002, startedAt: '2026-12-02T10:00:00Z', endedAt: '2026-12-02T10:00:01Z', result: 'ok', approval: 'approved' }),
  makeCallRecord({ id: 'b', parentId: 'a', traceId: 'demo', prompt: 'Summarize the repo', tool: 'search', args: { q: 'timeline' }, files: ['src/core/timeline.ts'], tokens: 80, cost: 0.001, startedAt: '2026-12-02T10:00:01Z', endedAt: '2026-12-02T10:00:02Z', result: 'found', approval: 'approved' }),
  makeCallRecord({ id: 'c', parentId: 'b', traceId: 'demo', prompt: 'Summarize the repo', tool: 'write_file', args: { path: 'out.md' }, files: ['out.md'], tokens: 200, cost: 0.004, startedAt: '2026-12-02T10:00:02Z', endedAt: '2026-12-02T10:00:03Z', result: 'written', approval: 'pending' }),
  makeCallRecord({ id: 'd', traceId: 'demo', prompt: 'Run tests', tool: 'shell', args: { cmd: 'npm test' }, files: [], tokens: 0, cost: 0, startedAt: '2026-12-02T10:01:00Z', endedAt: '2026-12-02T10:01:05Z', result: '16 passed', approval: 'denied' }),
];

function setApproval(id: string, approval: ApprovalState) {
  sample = sample.map((r) => (r.id === id ? { ...r, approval } : r));
  render();
}

function render() {
  const roots = buildTimeline(sample);
  const flat = flattenTimeline(roots);
  const approved = approvedRecords(sample);
  const r = rollup(sample);
  const toolRows = sortedEntries(r.byTool).map(([k, t]) => `<tr><td>${escapeHtml(k)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>$${t.cost.toFixed(3)}</td></tr>`).join('');
  const fileRows = sortedEntries(r.byFile).map(([k, t]) => `<tr><td>${escapeHtml(k)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>$${t.cost.toFixed(3)}</td></tr>`).join('');

  const rows = flat.map(({ node, depth }) => {
    const r = node.record;
    const files = r.files.map((f) => `<span class="file">${escapeHtml(f)}</span>`).join(' ');
    const err = r.error ? `<span class="err">${escapeHtml(r.error)}</span>` : '';
    const onPath = isApprovedPath(r, sample);
    return `
    <li class="row ${onPath ? '' : 'blocked'}" style="--depth:${depth}">
      <div class="head">
        <span class="tool">${escapeHtml(r.tool)}</span>
        <span class="${approvalClass(r.approval)}">${r.approval}</span>
        <span class="cost">$${r.cost.toFixed(3)}</span>
        <span class="tokens">${r.tokens} tok</span>
        ${onPath ? '<span class="path-ok">✓ approved path</span>' : '<span class="path-blocked">blocked</span>'}
      </div>
      <div class="prompt">${escapeHtml(r.prompt)}</div>
      <div class="meta">${files}${err}</div>
      <div class="actions">
        <button data-id="${r.id}" data-a="approved" ${r.approval === 'approved' ? 'disabled' : ''}>Approve</button>
        <button data-id="${r.id}" data-a="denied" ${r.approval === 'denied' ? 'disabled' : ''}>Deny</button>
        <button data-id="${r.id}" data-a="pending" ${r.approval === 'pending' ? 'disabled' : ''}>Pending</button>
      </div>
    </li>`;
  }).join('');

  app.innerHTML = `
    <header>
      <h1>ToolTrace</h1>
      <p class="sub">Causal timeline · ${sample.length} calls · ${roots.length} root(s) · ${approved.length} on approved path</p>
    </header>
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

  app.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((btn) => {
    btn.addEventListener('click', () => setApproval(btn.dataset.id!, btn.dataset.a as ApprovalState));
  });
}

const approvalClass = (s: string) => `badge badge-${s}`;

render();

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
