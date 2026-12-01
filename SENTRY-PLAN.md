# ToolTrace

> A local-first, replayable timeline of AI tool calls that links prompt, tool, args, files, approval and cost into one causal chain you can step through and re-run with one click.

Task: ToolTrace: local-first AI tool-call trace that links prompt, tool, args, files, approval and cost into one replayable timeline; better than chat logs by showing causal order and one-click replay, later a VS Code plugin #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Chat logs that flatten everything into an undifferentiated message stream
- DevTools panels (e.g. ngx-ai-devtools) that show one call at a time without causal order or replay
- Agent frameworks (Tools4AI, Atmosphere) that expose tool calls but don't persist a local, inspectable trace
- Rules files (10x-Tool-Calls) that optimize usage but don't record what actually happened

## Features
- Append-only local trace store (JSONL) recording prompt, tool name, args, files touched, approval state, tokens and cost per call
- Causal timeline view: parent/child links between calls so you see why a tool ran
- One-click replay: re-run a single call (or the whole trace) against the recorded args and diff the result
- Approval gates: mark calls as pending/approved/denied and replay only approved paths
- Cost and token rollup per trace, per tool, and per file
- Search and filter traces by tool, file, approval status or cost
- Export trace as HTML/Markdown for sharing or audit
- VS Code extension wrapping the same core as a sidebar panel

## Stack
TypeScript/Node (core library) + plain web UI (Vite + vanilla TS), local JSONL storage, no paid services

## Becoming a plugin
VS Code extension: the core is a framework-agnostic TypeScript package (tooltrace-core) with a clean API (record, query, replay, export); the extension is a thin shell that registers a sidebar webview and commands calling into the core, so the same core can later be embedded in other editors or CLIs

## Steps
- [x] 1. Scaffold the project: npm init, TypeScript, Vite, Vitest; add a failing test and run it to confirm the harness works
- [x] 2. Define the trace schema (CallRecord type: id, parentId, prompt, tool, args, files, approval, tokens, cost, timestamps) and a JSONL append/read/query module with tests
- [x] 3. Build the recorder: a small API that wraps tool execution, captures args/files/cost and writes to the local trace store; add tests for recording and querying
- [x] 4. Build the causal timeline renderer: group calls into a parent/child graph and render it as a list/tree in the web UI
- [x] 5. Implement one-click replay: re-run a recorded call with its recorded args, capture the new result, and diff old vs new; add tests
- [x] 6. Add approval gates: pending/approved/denied states, replay only approved paths, and a UI toggle to approve/deny
- [x] 7. Add cost/token rollup: per-trace, per-tool and per-file totals with a summary panel
- [x] 8. Add search/filter: filter traces by tool, file, approval status and cost range
- [x] 9. Add export: render a trace as Markdown/HTML and download it
- [x] 10. Write the VS Code extension shell: package tooltrace-core, register a sidebar webview and commands (record, replay, export) that call the core
- [x] 11. Write the README with how to run the app locally, how to run tests, and how to build/install the VS Code plugin
- [ ] 12. Wire the web UI to TraceStore/Recorder (or a browser-safe shim) so records, approvals and filters persist across reloads
- [ ] 13. Make replayCall diff real: compare files, tokens and cost, and report changed when any differ
- [ ] 14. Make the VS Code extension replay/record use the recorded args and real result instead of stubs
- [ ] 15. Harden store.readAll against malformed JSONL lines and guard cost filter inputs against NaN
