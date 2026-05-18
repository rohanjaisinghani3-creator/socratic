# Search And Study Roadmap

## Student-Useful Search

The search system should optimize for what a law student actually does:

- Find assigned cases by name or citation, even with typos.
- Jump to the canonical/most useful version first.
- Filter by course subject, court, year, and source collection.
- Separate the core study library from the larger external corpus.
- Open a case quickly, then progressively load long opinions.

## Typesense Role

Typesense should index compact documents only:

- `id`, `slug`, case names, citations
- court, jurisdiction, date, citation count
- subjects/tags and `is_core`
- short snippet / source summary

Full opinion text should stay in the case store and load only when a student
opens a case. This keeps search fast and avoids forcing the frontend to move
huge documents around.

## Ranking Defaults

Rank exact citation matches first, then exact case-name matches, then core
library matches, then citation-count strength. This prevents obscure full-text
matches from outranking the assigned case a student is trying to find.

## Study Layer

For v1, distinguish source material from generated study content:

- Source material: opinion text, syllabus, headnotes, disposition, history.
- Generated study brief: facts, issue, holding, rule, reasoning, exam trap,
  cold-call questions.

Generated briefs should be grounded in the case text and cached per case. The UI
should not pretend raw opinion text is a polished brief.

## Next Infrastructure Step

1. Run Typesense with `docker compose up -d typesense`.
2. Index `data/generated/search-top5000.jsonl` with `pnpm index:typesense`.
3. Add a Typesense-backed `/api/search` adapter with JSON fallback.
4. Add core-case matching when the curated CSV is ready.
5. Later, index the full 8.36M corpus as compact docs and fetch full cases from
   object storage/database on open.
