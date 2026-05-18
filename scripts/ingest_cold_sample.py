#!/usr/bin/env python3
"""Build a Socratic top-cited sample from Harvard LIL COLD Cases.

The script streams the dataset instead of loading it into memory, keeps a
bounded heap of the highest-cited cases, and writes two JSONL artifacts:

- data/generated/cases-top5000.jsonl: full case records for app detail pages
- data/generated/search-top5000.jsonl: compact documents for Typesense/search
"""

from __future__ import annotations

import argparse
import heapq
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from datasets import load_dataset
from tqdm import tqdm


SUBJECT_RULES = [
    ("Constitutional Law", r"constitution|amendment|due process|equal protection|takings|commerce clause"),
    ("Civil Procedure", r"jurisdiction|pleading|summary judgment|class action|erie|venue|removal"),
    ("Contracts", r"contract|consideration|damages|breach|promise|specific performance"),
    ("Criminal Law", r"murder|manslaughter|burglary|larceny|mens rea|homicide"),
    ("Criminal Procedure", r"search|seizure|miranda|counsel|sixth amendment|fourth amendment|confession"),
    ("Torts", r"negligence|duty|proximate|strict liability|tort|foreseeability"),
    ("Property", r"property|land|estate|easement|covenant|adverse possession|zoning"),
    ("Evidence", r"hearsay|relevance|privilege|evidence|impeachment|character evidence"),
    ("Administrative Law", r"agency|administrative|deference|regulation|rulemaking|arbitrary"),
    ("Federal Courts", r"standing|mootness|ripeness|federal jurisdiction|article iii|habeas"),
    ("Corporations", r"corporation|shareholder|fiduciary|merger|securities|director"),
    ("Intellectual Property", r"copyright|patent|trademark|trade secret|infringement"),
    ("Employment", r"employment|employee|labor|discrimination|title vii|wage"),
    ("Professional Responsibility", r"attorney|lawyer|conflict of interest|malpractice|disciplinary"),
]


@dataclass(order=True)
class HeapItem:
    citation_count: int
    id: int
    row: dict[str, Any] = field(compare=False)


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "unknown-case"


def clean_text(value: Any) -> str:
    if not value:
        return ""
    text = str(value)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def opinion_texts(opinions: Any) -> list[dict[str, Any]]:
    if not opinions:
        return []
    normalized = []
    for opinion in opinions:
        if not isinstance(opinion, dict):
            continue
        text = clean_text(opinion.get("opinion_text"))
        if not text:
            continue
        normalized.append(
            {
                "author": opinion.get("author_str") or "Unknown",
                "type": opinion.get("type") or "opinion",
                "per_curiam": bool(opinion.get("per_curiam")),
                "page_count": opinion.get("page_count"),
                "download_url": opinion.get("download_url"),
                "text": text,
            }
        )
    return normalized


def infer_subjects(row: dict[str, Any], opinions: list[dict[str, Any]]) -> list[str]:
    haystack = " ".join(
        [
            clean_text(row.get("case_name")),
            clean_text(row.get("case_name_full")),
            clean_text(row.get("summary")),
            clean_text(row.get("syllabus")),
            clean_text(row.get("headnotes")),
            " ".join(opinion["text"][:4000] for opinion in opinions[:2]),
        ]
    ).lower()
    subjects = [subject for subject, pattern in SUBJECT_RULES if re.search(pattern, haystack)]
    return subjects[:4] or ["Legal Method"]


def normalize_case(row: dict[str, Any], is_core: bool = False) -> dict[str, Any]:
    opinions = opinion_texts(row.get("opinions"))
    case_name = row.get("case_name") or row.get("case_name_full") or row.get("case_name_short") or f"Case {row.get('id')}"
    subjects = infer_subjects(row, opinions)
    citations = row.get("citations") or []
    if isinstance(citations, str):
        citations = [citations]
    full_text = "\n\n".join(opinion["text"] for opinion in opinions)
    summary = clean_text(row.get("summary")) or clean_text(row.get("syllabus")) or full_text[:1200]

    return {
        "id": str(row.get("id")),
        "slug": row.get("slug") or slugify(case_name),
        "case_name": case_name,
        "case_name_short": row.get("case_name_short") or case_name.split(" v. ")[0][:80],
        "case_name_full": row.get("case_name_full") or case_name,
        "citations": citations,
        "court_short_name": row.get("court_short_name") or "",
        "court_full_name": row.get("court_full_name") or "",
        "court_type": row.get("court_type") or "",
        "court_jurisdiction": row.get("court_jurisdiction") or "",
        "date_filed": str(row.get("date_filed") or ""),
        "citation_count": int(row.get("citation_count") or 0),
        "precedential_status": row.get("precedential_status") or "",
        "subjects": subjects,
        "is_core": is_core,
        "summary": summary,
        "syllabus": clean_text(row.get("syllabus")),
        "headnotes": clean_text(row.get("headnotes")),
        "disposition": clean_text(row.get("disposition")),
        "history": clean_text(row.get("history")),
        "posture": clean_text(row.get("posture")),
        "nature_of_suit": clean_text(row.get("nature_of_suit")),
        "opinions": opinions,
        "opinion_text": full_text,
    }


def search_document(case: dict[str, Any]) -> dict[str, Any]:
    snippet_source = case["summary"] or case["opinion_text"]
    return {
        "id": case["id"],
        "slug": case["slug"],
        "case_name": case["case_name"],
        "case_name_short": case["case_name_short"],
        "citations": case["citations"],
        "court": case["court_full_name"] or case["court_short_name"],
        "court_jurisdiction": case["court_jurisdiction"],
        "date_filed": case["date_filed"],
        "citation_count": case["citation_count"],
        "subjects": case["subjects"],
        "is_core": case["is_core"],
        "snippet": snippet_source[:900],
        "search_text": " ".join(
            [
                case["case_name"],
                case["case_name_full"],
                " ".join(case["citations"]),
                case["summary"],
                case["opinion_text"][:4000],
            ]
        ),
    }


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=5000)
    parser.add_argument("--dataset", default="harvard-lil/cold-cases")
    parser.add_argument("--split", default="train")
    parser.add_argument("--output-cases", default="data/generated/cases-top5000.jsonl")
    parser.add_argument("--output-search", default="data/generated/search-top5000.jsonl")
    parser.add_argument("--report", default="data/generated/ingest-report.json")
    args = parser.parse_args()

    heap: list[HeapItem] = []
    total_seen = 0
    with_text = 0

    dataset = load_dataset(args.dataset, split=args.split, streaming=True)
    for row in tqdm(dataset, desc="Scanning COLD cases"):
        total_seen += 1
        citation_count = int(row.get("citation_count") or 0)
        row_id = int(row.get("id") or total_seen)

        if len(heap) < args.limit:
            heapq.heappush(heap, HeapItem(citation_count, row_id, row))
        elif citation_count > heap[0].citation_count:
            heapq.heapreplace(heap, HeapItem(citation_count, row_id, row))

    top_rows = [item.row for item in sorted(heap, key=lambda item: (-item.citation_count, item.id))]
    cases = [normalize_case(row, is_core=True) for row in top_rows]
    search_docs = [search_document(case) for case in cases]
    with_text = sum(1 for case in cases if case["opinion_text"])

    write_jsonl(Path(args.output_cases), cases)
    write_jsonl(Path(args.output_search), search_docs)

    report = {
        "dataset": args.dataset,
        "split": args.split,
        "total_seen": total_seen,
        "selected": len(cases),
        "selected_with_opinion_text": with_text,
        "max_citation_count": cases[0]["citation_count"] if cases else 0,
        "min_selected_citation_count": cases[-1]["citation_count"] if cases else 0,
        "outputs": {
            "cases": args.output_cases,
            "search": args.output_search,
        },
    }
    Path(args.report).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
