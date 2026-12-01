import type { CallRecord } from './schema';
import { buildTimeline, flattenTimeline } from './timeline';
import { rollup, sortedEntries } from './rollup';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function fmtCost(n: number): string {
  return `$${n.toFixed(3)}`;
}

function fmtArgs(args: unknown): string {
  try {
    return JSON.stringify(args);
  } catch {
    return String(args);
  }
}

function fmtResult(r: CallRecord): string {
  if (r.error) return `error: ${r.error}`;
  if (r.result === undefined) return '—';
  return typeof r.result === 'string' ? r.result : fmtArgs(r.result);
}

export function renderMarkdown(records: CallRecord[], title = 'ToolTrace'): string {
  const r = rollup(records);
  const lines: string[] = [];
  lines.push(`# ${title}`);
  lines.push('');
  lines.push(`- Calls: ${r.total.calls}`);
  lines.push(`- Tokens: ${r.total.tokens}`);
  lines.push(`- Cost: ${fmtCost(r.total.cost)}`);
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push('| Tool | Calls | Tokens | Cost |');
  lines.push('| --- | --- | --- | --- |');
  for (const [tool, t] of sortedEntries(r.byTool)) {
    lines.push(`| ${tool} | ${t.calls} | ${t.tokens} | ${fmtCost(t.cost)} |`);
  }
  lines.push('');
  lines.push('## Timeline');
  lines.push('');
  const flat = flattenTimeline(buildTimeline(records));
  for (const { node, depth } of flat) {
    const rec = node.record;
    const indent = '  '.repeat(depth);
    lines.push(`${indent}- **${rec.tool}** [${rec.approval}] ${fmtCost(rec.cost)} · ${rec.tokens} tok`);
    lines.push(`${indent}  - prompt: ${rec.prompt}`);
    lines.push(`${indent}  - args: \`${fmtArgs(rec.args)}\``);
    if (rec.files.length) lines.push(`${indent}  - files: ${rec.files.join(', ')}`);
    lines.push(`${indent}  - result: ${fmtResult(rec)}`);
    lines.push(`${indent}  - id: ${rec.id} · trace: ${rec.traceId} · started: ${rec.startedAt}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function renderHtml(records: CallRecord[], title = 'ToolTrace'): string {
  const r = rollup(records);
  const flat = flattenTimeline(buildTimeline(records));
  const toolRows = sortedEntries(r.byTool).map(([tool, t]) =>
    `<tr><td>${esc(tool)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>${fmtCost(t.cost)}</td></tr>`).join('');
  const fileRows = sortedEntries(r.byFile).map(([f, t]) =>
    `<tr><td>${esc(f)}</td><td>${t.calls}</td><td>${t.tokens}</td><td>${fmtCost(t.cost)}</td></tr>`).join('');
  const rows = flat.map(({ node, depth }) => {
    const rec = node.record;
    return `<li style="margin-left:${depth * 24}px">
      <strong>${esc(rec.tool)}</strong> <span class="badge badge-${esc(rec.approval)}">${esc(rec.approval)}</span>
      <span class="meta">${fmtCost(rec.cost)} · ${rec.tokens} tok · ${esc(rec.startedAt)}</span>
      <div class="prompt">${esc(rec.prompt)}</div>
      <div class="args"><code>${esc(fmtArgs(rec.args))}</code></div>
      ${rec.files.length ? `<div class="files">files: ${rec.files.map(esc).join(', ')}</div>` : ''}
      <div class="result">${esc(fmtResult(rec))}</div>
      <div class="meta">id: ${esc(rec.id)} · trace: ${esc(rec.traceId)}</div>
    </li>`;
  }).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 900px; margin: 2rem auto; padding: 0 1rem; color: #1a1a1a; background: #fafafa; }
  h1 { font-size: 1.6rem; }
  .totals { background: #fff; border: 1px solid #e5e5e5; border-radius: 8px; padding: 1rem; margin: 1rem 0; }
  table { border-collapse: collapse; width: 100%; background: #fff; }
  th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid #eee; font-size: 0.85rem; }
  ul.timeline { list-style: none; padding: 0; }
  ul.timeline li { background: #fff; border: 1px solid #e5e5e5; border-radius: 8px; padding: 0.6rem 0.8rem; margin: 0.5rem 0; }
  .badge { font-size: 0.7rem; padding: 0.1rem 0.4rem; border-radius: 4px; text-transform: uppercase; }
  .badge-approved { background: #dcfce7; color: #166534; }
  .badge-pending { background: #fef9c3; color: #854d0e; }
  .badge-denied { background: #fee2e2; color: #991b1b; }
  .meta { color: #666; font-size: 0.75rem; }
  .prompt { margin: 0.3rem 0; }
  .args code { background: #f1f1f1; padding: 0.1rem 0.3rem; border-radius: 4px; font-size: 0.75rem; word-break: break-all; }
  .files { color: #2563eb; font-size: 0.8rem; }
  .result { font-size: 0.85rem; margin-top: 0.2rem; }
</style>
</head>
<body>
<h1>${esc(title)}</h1>
<div class="totals">
  <strong>${r.total.calls}</strong> calls · <strong>${r.total.tokens}</strong> tokens · <strong>${fmtCost(r.total.cost)}</strong>
</div>
<h2>By tool</h2>
<table><thead><tr><th>Tool</th><th>Calls</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>${toolRows}</tbody></table>
<h2>By file</h2>
<table><thead><tr><th>File</th><th>Calls</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>${fileRows}</tbody></table>
<h2>Timeline</h2>
<ul class="timeline">${rows}</ul>
</body>
</html>`;
}
