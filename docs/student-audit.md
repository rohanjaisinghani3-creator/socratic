# Socratic Student Audit

## Current State

Socratic is now a real-data prototype over the top 5,000 COLD cases by citation
count. Search and case opening use generated COLD data, not the old demo cases.
The old preloaded rails were removed from the live UI; saved/recent now start
empty and fill from actual user actions.

## What Works

- Search loads 25 real high-citation COLD results and opens full case records.
- Case opening fetches one split case file instead of the 861MB JSONL corpus.
- The desktop workspace now has independent scrolling columns.
- Cold Call is a top-right floating button that opens a slide-over panel.
- Case pages are more honest about source data: source materials are separated
  from future generated study briefs.
- Opinion text is previewed instead of dumping massive full opinions into the
  DOM, which keeps the interface usable.

## Student Friction Remaining

- Search snippets are still source-heavy; they need cleaner result summaries.
- Subject tags are heuristic and often too broad or wrong.
- Empty search defaults to citation-count leaders, which is useful legally but
  not always useful for law-school prep.
- The case reader still lacks a true law-school brief: facts, issue, holding,
  rule, reasoning, exam trap, and professor-style takeaways.
- Cold Call is deterministic and source-aware, but not yet a real retrieval-
  grounded AI professor.
- Saved/recent are session-local only; they do not persist.

## Highest-Impact Polish Next

- Add a generated/cached study brief layer per case.
- Add course-oriented filters and curated collections, not only subjects.
- Add true Typesense search for typo tolerance, facets, and scalable external
  corpus lookup.
- Add case-opening states: source preview first, full opinion lazy load second.
- Add persisted saved cases and course folders.

## Product Direction

The product should feel like a law-school study desk:

- Search finds the assigned case quickly.
- The first case page view answers, "what do I need to know for class?"
- Source text is available, but not the main cognitive burden.
- Cold Call should pressure-test facts, issue, rule, reasoning, hypotheticals,
  policy, and exam application.
