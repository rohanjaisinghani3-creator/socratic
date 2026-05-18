# Socratic Data Pipeline

This pipeline turns Harvard LIL COLD Cases into Socratic app data.

## Outputs

- `data/generated/cases-top5000.jsonl`
  Full case records for case detail pages, including opinion text when present.

- `data/generated/search-top5000.jsonl`
  Compact search documents for Typesense.

- `data/generated/ingest-report.json`
  Counts, citation range, and output paths.

Generated COLD data is intentionally ignored by git. Treat it as local/backend
data, not source code.

## Run The Top-Cited Sample

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/ingest_cold_sample.py --limit 5000
pnpm split:cases
```

The ingestion script streams the COLD dataset and keeps a bounded heap of the
highest `citation_count` cases. It does not require holding the full dataset in
memory, but a true full-corpus top-5,000 scan can take a while because every row
must be inspected.

## Start Typesense

Docker is not installed in this current workspace environment, but this is the
intended local/production-compatible command on a machine with Docker:

```bash
docker compose up -d typesense
```

The dev API key defaults to `socratic-dev-key`; override it with
`TYPESENSE_API_KEY`.

## Index Into Typesense

```bash
TYPESENSE_API_KEY=socratic-dev-key pnpm index:typesense
```

The app can run without Typesense because `/api/search` reads
`data/generated/cases-top5000.jsonl` directly when present. Typesense is the
production search layer; the local JSONL store keeps development unblocked.

## App Behavior

- If `data/generated/cases-top5000.jsonl` exists, search/detail APIs use it.
- `pnpm split:cases` creates one JSON file per case so opening a case does not
  require reading the full 861MB JSONL file.
- If it does not exist, the app falls back to the small fixture library.
- Search results return compact cards only.
- Opening a case calls `/api/cases/:slug` and returns full case text.

## Future Core Case Matching

When the manually curated 5-6k law-school list is ready, add it as:

```csv
case_name,case_name_short,primary_citation,alternate_citations,subject,course,importance_tier,priority_reason
```

The next script should match by citation first, then normalized case name, and
set `is_core=true` on matched COLD records.
