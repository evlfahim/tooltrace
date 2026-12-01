# ToolTrace

A local-first, replayable timeline of AI tool calls — links **prompt → tool → args → files → approval → cost** into one causal chain you can step through and re-run with one click.

> No screenshots yet — drop images into `docs/screenshots/` and reference them here.

## Why ToolTrace?

| Alternative | What it does | What it misses |
| --- | --- | --- |
| Chat logs | Flatten everything into an undifferentiated message stream | No causal order, no replay, no cost/approval metadata |
| DevTools panels (e.g. ngx-ai-devtools) | Show one call at a time | No parent/child causality, no persistence, no replay |
| Agent frameworks (Tools4AI, Atmosphere) | Expose tool calls | Don't persist a local, inspectable trace |
| Rules files (10x-Tool-Calls) | Optimize usage | Don't record what actually happened |

ToolTrace records every call to a local, append-only JSONL store and renders it as a causal timeline with one-click replay, approval gates, cost rollups, filtering and Markdown/HTML export.

## Features

- Append-only local trace store (JSONL): prompt, tool, args, files, approval state, tokens, cost per call
- Causal timeline: parent/child links show why a tool ran
- One-click replay: re-run a call (or the whole trace) against recorded args and diff old vs new
- Approval gates: pending / approved / denied; replay only approved paths
- Cost & token rollup per trace, per tool, per file
- Search/filter by tool, file, approval status and cost range
- Export as Markdown or HTML for sharing/audit
- VS Code extension wrapping the same core as a sidebar panel

## Install

```sh
npm install
npm --prefix packages/tooltrace-core install
npm --prefix packages/vscode-extension install
```

Requires Node.js 20+ and npm 10+.

## Run the web app

```sh
npm run dev
```

Open the printed local URL (default `http://localhost:5173`). The UI uses a browser-safe shim (`src/browser-store.ts`, `BrowserTraceStore`) backed by `localStorage` so records, approvals and filters persist across reloads; the Node `TraceStore` (JSONL) backs the core library and VS Code extension.

## Tests

```sh
npm test            # Vitest suite
npm run typecheck   # tsc --noEmit
```

## Build

```sh
npm run build
```

Outputs: `packages/tooltrace-core/dist/`, `packages/vscode-extension/out/`, `dist/` (web UI).

## VS Code plugin

The extension in `packages/vscode-extension` wraps `tooltrace-core`.

```sh
npm run build:core && npm run build:ext
```

Then open `packages/vscode-extension` in VS Code and press `F5` (Extension Development Host), or package with `npx @vscode/vsce package` and install the `.vsix` via *Extensions → Install from VSIX…*.

Commands: `ToolTrace: Record a call`, `ToolTrace: Replay last call`, `ToolTrace: Export trace (Markdown)`. The sidebar shows totals and the causal timeline.

## Core API (tooltrace-core)

```ts
import { TraceStore, Recorder, replayCall, buildTimeline, flattenTimeline, rollup, filterRecords, renderMarkdown, renderHtml } from 'tooltrace-core';

const store = new TraceStore('trace.jsonl');
const recorder = new Recorder(store);
await recorder.run({ traceId, prompt, tool, args }, async () => result);
const records = await store.readAll();
```

See `packages/tooltrace-core/src/index.ts` for the full export surface.

## License

MIT
