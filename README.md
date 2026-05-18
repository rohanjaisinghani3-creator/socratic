# Socratic

Socratic is a law school study-prep web app for searching legal cases, reading source-backed case materials, and practicing professor-style cold calls.

## Current Prototype

- Next.js app shell with search-first case reader.
- Local generated COLD-backed search/detail flow for the top 5,000 highest-cited cases.
- Case detail pages with metadata, source sections, readable opinion paragraphs, and a Cold Call pane.
- Offline ingestion scripts for Harvard LIL COLD Cases data.

## Development

```bash
pnpm install
pnpm dev
```

The large generated COLD data files are intentionally ignored by git.
