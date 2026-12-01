# ToolTrace

A local-first, replayable timeline of AI tool calls. ToolTrace links **prompt → tool → args → files → approval → cost** into one causal chain you can step through and re-run with one click.

## Features

- Append-only local trace store (JSONL) recording prompt, tool name, args, files touched, approval state, tokens and cost per call
- Causal timeline view: parent/child links between calls so you see why a tool ran
- One-click replay: re-run a single call (or the whole trace) against the recorded args and diff old vs new
- Approval gates: pending / approved / denied states; replay only approved paths
- Cost and token rollup per trace, per tool, and per file
- Search and filter traces by tool, file, approval status or cost range
- Export trace as Markdown / HTML for sharing or audit
- VS Code extension wrapping the same core as a sidebar panel

## Repository layout

```
packages/tooltrace-core/      Framework-agnostic TypeScript core (record, query, replay, export)
packages/vscode-extension/    VS Code extension (sidebar webview + commands)
src/                          Web UI (Vite + vanilla TS)
test/                         Vitest test suite
```

## Requirements

- Node.js 20+
- npm 10+

## Install

```sh
npm install
npm --prefix packages/tooltrace-core install
npm --prefix packages/vscode-extension install
```

## Run the web app locally

```sh
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`). The web UI uses a browser-safe shim (`src/browser-store.ts`, `BrowserTraceStore`) backed by `localStorage` so records, approvals and filters persist across reloads; the Node `TraceStore` (JSONL) is used by the core library and VS Code extension. The app renders the timeline, rollup, filters and export buttons.

## Run tests

```sh
npm test            # Vitest suite (test/**/*.test.ts)
npm run typecheck   # tsc --noEmit
```

## Build

```sh
npm run build       # builds tooltrace-core, the VS Code extension, then the web UI
```

Outputs:

- `packages/tooltrace-core/dist/` — compiled core library (`.js` + `.d.ts`)
- `packages/vscode-extension/out/` — compiled extension
- `dist/` — built web UI

## VS Code plugin

The extension lives in `packages/vscode-extension` and wraps `tooltrace-core`.

### Build

```sh
npm run build:core
npm run build:ext
```

### Install (local development)

1. Open the `packages/vscode-extension` folder in VS Code.
2. Press `F5` to launch an Extension Development Host, or
3. Package it: `cd packages/vscode-extension && npx @vscode/vsce package` (requires `@vscode/vsce`) and install the resulting `.vsix` via *Extensions → Install from VSIX…*.

### Commands

- `ToolTrace: Record a call` — prompts for trace ID / tool / prompt and records a call
- `ToolTrace: Replay last call` — re-runs the most recent call and reports identical/changed
- `ToolTrace: Export trace (Markdown)` — renders the trace as Markdown and saves it

The sidebar (Explorer → **ToolTrace**) shows totals and the causal timeline.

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
