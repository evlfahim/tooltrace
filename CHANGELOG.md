# Changelog

## 0.1.0

Initial release.

- Append-only JSONL trace store (`TraceStore`) with structural validation of records
- `Recorder` API wrapping tool execution (args, files, tokens, cost, result)
- Causal timeline (parent/child graph) with list/tree rendering
- One-click replay with real diffing (result, error, files, tokens, cost)
- Approval gates: pending / approved / denied; replay only approved paths
- Cost & token rollup per trace, per tool, per file
- Search/filter by tool, file, approval status and cost range (NaN-safe)
- Markdown/HTML export
- Web UI (Vite + vanilla TS) with localStorage-backed browser shim
- VS Code extension (sidebar webview + record/replay/export commands)
