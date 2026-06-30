# Vedaz AI Engineer Dashboard

A full-stack web dashboard for the Vedaz AI Engineer Technical Assignment. It provides a professional cockpit UI to run, monitor, and review three Python evaluation scripts for AI-powered astrology conversations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/vedaz-dashboard run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Python Scripts

Located in `vedaz-project/scripts/`. Require Python 3.11+ with `python-dotenv` and `requests`.

- `python3 vedaz-project/scripts/chat_checker.py` — validate dataset, generate train/test split
- `python3 vedaz-project/scripts/chat_generator.py [topic]` — generate conversations via Together AI
- `python3 vedaz-project/scripts/quality_tester.py` — evaluate responses on 5 quality dimensions

Copy `vedaz-project/.env.example` → `vedaz-project/.env` and add `TOGETHER_API_KEY` for AI-powered features.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Frontend: React + Vite + Tailwind CSS + shadcn/ui
- Python: 3.11, python-dotenv, requests
- AI: Together AI API (optional — scripts have rule-based fallbacks)
- Validation: Zod (`zod/v4`)
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas
- `artifacts/api-server/src/routes/` — Express route handlers (dashboard, checker, generator, tester)
- `artifacts/vedaz-dashboard/src/` — React frontend
- `vedaz-project/` — Python project (scripts, data, outputs, generated)
- `vedaz-project/data/sample_conversations.jsonl` — input dataset
- `vedaz-project/outputs/` — checker report, quality report, train/test splits, CSV
- `vedaz-project/generated/generated_chats.jsonl` — AI-generated conversations

## Architecture decisions

- Python scripts run as child processes via `execFile` in Express routes — keeps Python isolated while exposing results via REST API
- Scripts have graceful degradation — all work without API keys using rule-based mocks
- Hybrid safety detection: regex patterns + keyword rules + optional LLM review
- OpenAPI-first contract: spec gates codegen which gates the frontend — single source of truth
- File-based output: Python scripts write to disk; Express reads those files for GET endpoints

## Product

A web dashboard with four sections:
- **Dashboard** — summary stats (total, valid, flagged conversations), quality score gauge, last-run timestamps, quick-launch buttons
- **Chat Checker** — run validation, view markdown report, browse conversations with safety flags, see train/test split
- **Chat Generator** — pick a topic, generate conversations via Together AI, browse results with message viewer
- **Quality Tester** — run evaluation, view 5-dimension score table (Safety, Warmth, Honesty, Astrology Respect, Overall), read quality report

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Python must be installed (Python 3.11 module). Run `python3 vedaz-project/scripts/chat_checker.py` to test.
- API server runs via `artifacts/api-server: API Server` workflow; frontend via `artifacts/vedaz-dashboard: web`
- Python scripts resolve paths relative to the script's parent (`vedaz-project/`), not the process cwd
- Do NOT run `pnpm dev` at workspace root — use workflow names or `--filter`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `vedaz-project/README.md` for Python project documentation
