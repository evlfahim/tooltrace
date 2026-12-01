import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { TraceStore, Recorder, replayCall, renderMarkdown, buildTimeline, flattenTimeline, rollup, sortedEntries } from 'tooltrace-core';

let sidebarView: vscode.WebviewView | undefined;

function tracePath(context: vscode.ExtensionContext): string {
  const dir = context.globalStorageUri.fsPath;
  return path.join(dir, 'trace.jsonl');
}

async function ensureDir(p: string) {
  await fs.mkdir(path.dirname(p), { recursive: true });
}

async function loadRecords(context: vscode.ExtensionContext) {
  const store = new TraceStore(tracePath(context));
  return store.readAll();
}

function renderHtml(records: any[]): string {
  const r = rollup(records);
  const flat = flattenTimeline(buildTimeline(records));
  const rows = flat.map(({ node, depth }) => {
    const rec = node.record;
    return `<li style="margin-left:${depth * 16}px"><strong>${escapeHtml(rec.tool)}</strong> <span class="badge">${rec.approval}</span> <span class="cost">$${rec.cost.toFixed(3)}</span> · ${rec.tokens} tok<br/><span class="prompt">${escapeHtml(rec.prompt)}</span></li>`;
  }).join('');
  const byTool = sortedEntries(r.byTool).map(([t, s]) => `<tr><td>${escapeHtml(t)}</td><td>${s.calls}</td><td>${s.tokens}</td><td>$${s.cost.toFixed(3)}</td></tr>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 12px; }
    h1 { font-size: 1.1em; } h2 { font-size: 0.95em; border-bottom: 1px solid var(--vscode-panel-border); padding-bottom: 4px; }
    ul { list-style: none; padding-left: 0; } li { margin: 6px 0; padding: 6px; border-left: 2px solid var(--vscode-panel-border); }
    .badge { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); padding: 1px 6px; border-radius: 8px; font-size: 0.75em; }
    .cost { color: var(--vscode-charts-green, #4ec9b0); } .prompt { color: var(--vscode-descriptionForeground); font-size: 0.85em; }
    table { width: 100%; border-collapse: collapse; font-size: 0.85em; } td, th { text-align: left; padding: 3px 4px; border-bottom: 1px solid var(--vscode-panel-border); }
    .totals { display: flex; gap: 12px; margin: 8px 0; } .totals div { background: var(--vscode-editor-inactiveSelectionBackground); padding: 8px 12px; border-radius: 6px; }
  </style></head><body>
    <h1>ToolTrace</h1>
    <div class="totals"><div><strong>${r.total.calls}</strong><br/>calls</div><div><strong>${r.total.tokens}</strong><br/>tokens</div><div><strong>$${r.total.cost.toFixed(3)}</strong><br/>cost</div></div>
    <h2>Timeline</h2><ul>${rows || '<li><em>No calls recorded yet.</em></li>'}</ul>
    <h2>By tool</h2><table><thead><tr><th>Tool</th><th>Calls</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>${byTool}</tbody></table>
  </body></html>`;
}

function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function parseJson(input: string, fallback: unknown): unknown {
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  try { return JSON.parse(trimmed); } catch { return trimmed; }
}

function parseNumber(input: string | undefined, fallback: number): number {
  if (input === undefined || input.trim() === '') return fallback;
  const n = Number(input);
  return Number.isFinite(n) ? n : fallback;
}

async function refresh(context: vscode.ExtensionContext) {
  if (sidebarView) sidebarView.webview.html = renderHtml(await loadRecords(context));
}

export async function activate(context: vscode.ExtensionContext) {
  await ensureDir(tracePath(context));

  context.subscriptions.push(
    vscode.commands.registerCommand('tooltrace.record', async () => {
      const traceId = await vscode.window.showInputBox({ prompt: 'Trace ID', value: 'default' });
      if (!traceId) return;
      const tool = await vscode.window.showInputBox({ prompt: 'Tool name' });
      if (!tool) return;
      const prompt = await vscode.window.showInputBox({ prompt: 'Prompt / description' });
      if (!prompt) return;
      const argsRaw = await vscode.window.showInputBox({ prompt: 'Args (JSON)', value: '{}' });
      if (argsRaw === undefined) return;
      const args = parseJson(argsRaw, {});
      const filesRaw = await vscode.window.showInputBox({ prompt: 'Files touched (comma-separated, optional)' });
      const files = filesRaw ? filesRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const tokensRaw = await vscode.window.showInputBox({ prompt: 'Tokens (number)', value: '0' });
      const tokens = parseNumber(tokensRaw, 0);
      const costRaw = await vscode.window.showInputBox({ prompt: 'Cost in USD (number)', value: '0' });
      const cost = parseNumber(costRaw, 0);
      const resultRaw = await vscode.window.showInputBox({ prompt: 'Result (JSON, optional)' });
      const result = resultRaw === undefined || resultRaw.trim() === '' ? undefined : parseJson(resultRaw, resultRaw);

      const store = new TraceStore(tracePath(context));
      const recorder = new Recorder(store);
      const rec = await recorder.run(
        { traceId, prompt, tool, args, files, tokens, cost },
        async () => result,
      );
      vscode.window.showInformationMessage(`ToolTrace: recorded ${tool} (${rec.id})`);
      await refresh(context);
    }),
    vscode.commands.registerCommand('tooltrace.replay', async () => {
      const store = new TraceStore(tracePath(context));
      const all = await store.readAll();
      const last = all[all.length - 1];
      if (!last) { vscode.window.showWarningMessage('ToolTrace: no calls to replay'); return; }

      const resultRaw = await vscode.window.showInputBox({
        prompt: `Re-run ${last.tool} with recorded args — new result (JSON, blank = recorded result)`,
        value: '',
      });
      if (resultRaw === undefined) return;
      const newResult = resultRaw.trim() === '' ? last.result : parseJson(resultRaw, resultRaw);
      const tokensRaw = await vscode.window.showInputBox({ prompt: 'New tokens (blank = recorded)', value: String(last.tokens) });
      if (tokensRaw === undefined) return;
      const newTokens = parseNumber(tokensRaw, last.tokens);
      const costRaw = await vscode.window.showInputBox({ prompt: 'New cost (blank = recorded)', value: String(last.cost) });
      if (costRaw === undefined) return;
      const newCost = parseNumber(costRaw, last.cost);
      const filesRaw = await vscode.window.showInputBox({ prompt: 'New files (comma-separated, blank = recorded)', value: last.files.join(', ') });
      if (filesRaw === undefined) return;
      const newFiles = filesRaw.trim() === '' ? last.files : filesRaw.split(',').map((s) => s.trim()).filter(Boolean);

      const result = await replayCall(
        last,
        async (args) => {
          // Re-run with the recorded args; the user supplies the re-run output.
          void args;
          return newResult;
        },
        { files: newFiles, tokens: newTokens, cost: newCost },
      );
      const d = result.diff;
      const parts = [
        d.resultChanged ? 'result changed' : 'result same',
        d.errorChanged ? 'error changed' : 'error same',
        d.filesChanged ? 'files changed' : 'files same',
        `tokens Δ${d.tokensDelta}`,
        `cost Δ${d.costDelta.toFixed(4)}`,
      ];
      vscode.window.showInformationMessage(`ToolTrace: replay ${d.identical ? 'identical' : 'changed'} — ${parts.join(', ')}`);
      await refresh(context);
    }),
    vscode.commands.registerCommand('tooltrace.export', async () => {
      const store = new TraceStore(tracePath(context));
      const all = await store.readAll();
      const md = renderMarkdown(all, 'ToolTrace export');
      const uri = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file('tooltrace-export.md'), filters: { 'Markdown': ['md'] } });
      if (!uri) return;
      await fs.writeFile(uri.fsPath, md, 'utf8');
      vscode.window.showInformationMessage(`ToolTrace: exported to ${uri.fsPath}`);
    }),
    vscode.window.registerWebviewViewProvider('tooltrace.sidebar', {
      async resolveWebviewView(view) {
        sidebarView = view;
        view.webview.html = renderHtml(await loadRecords(context));
        view.webview.onDidReceiveMessage(async (msg) => {
          if (msg?.type === 'refresh') view.webview.html = renderHtml(await loadRecords(context));
        });
      },
    }),
  );
}

export function deactivate() {}
