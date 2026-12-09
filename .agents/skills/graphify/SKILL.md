---
name: graphify
description: "Query, inspect, or update a Graphify knowledge graph and trace relationships in the BeautyHub codebase."
---

# Graphify

When `graphify-out/graph.json` and Graphify CLI are available, start codebase questions with `graphify query "<question>"`. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for one entity. Search the repository directly when the graph is absent or insufficient. Verify important conclusions in source and cite file locations.

Use `graphify update .` after code changes. It updates the local structural graph without an LLM. For broad navigation use `graphify-out/wiki/index.md` when present. Read `graphify-out/GRAPH_REPORT.md` when a broad architecture review calls for it.

Read [the advanced workflow](references/workflow.md) for full extraction, document and image batches, semantic cache, exports, MCP, or update and watch modes. Keep inferred and extracted relationships distinct. Confirm the command against `graphify --help` and report gaps or skipped inputs.
