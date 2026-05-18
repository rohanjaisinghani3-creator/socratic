import "server-only";

import fs from "node:fs";
import path from "node:path";
import { CaseRecord, SearchResult, Subject } from "./types";

type GeneratedOpinion = {
  author: string;
  type: string;
  per_curiam: boolean;
  text: string;
};

type GeneratedCase = {
  id: string;
  slug: string;
  case_name: string;
  case_name_short: string;
  case_name_full: string;
  citations: string[];
  court_short_name: string;
  court_full_name: string;
  court_jurisdiction: string;
  date_filed: string;
  citation_count: number;
  precedential_status: string;
  subjects: string[];
  is_core: boolean;
  summary: string;
  syllabus: string;
  headnotes: string;
  disposition: string;
  history: string;
  posture: string;
  nature_of_suit: string;
  opinions: GeneratedOpinion[];
  opinion_text: string;
};

type SearchDocument = {
  id: string;
  slug: string;
  case_name: string;
  case_name_short: string;
  citations: string[];
  court: string;
  court_jurisdiction: string;
  date_filed: string;
  citation_count: number;
  subjects: string[];
  is_core: boolean;
  snippet: string;
  search_text: string;
};

let cachedSearchDocs: SearchDocument[] | null = null;
const caseCache = new Map<string, CaseRecord>();

function generatedPath(fileName: string) {
  return path.join(process.cwd(), "data/generated", fileName);
}

function caseFilePath(id: string) {
  return path.join(process.cwd(), process.env.SOCRATIC_CASE_DIR ?? "data/generated/cases", `${id}.json`);
}

function searchStorePath() {
  return path.join(process.cwd(), process.env.SOCRATIC_SEARCH_STORE ?? "data/generated/search-top5000.jsonl");
}

function normalizeSubject(value: string): Subject {
  const allowed: Subject[] = [
    "Constitutional Law",
    "Civil Procedure",
    "Contracts",
    "Criminal Law",
    "Property",
    "Torts",
    "Legal Method",
    "Evidence",
    "Criminal Procedure",
    "Administrative Law",
    "Federal Courts",
    "Corporations",
    "Tax",
    "Intellectual Property",
    "Family Law",
    "Employment",
    "Remedies",
    "Professional Responsibility"
  ];
  return allowed.includes(value as Subject) ? value as Subject : "Legal Method";
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function readSearchDocs() {
  const filePath = searchStorePath();
  if (!fs.existsSync(filePath)) return null;
  return fs
    .readFileSync(filePath, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as SearchDocument);
}

function searchDocs() {
  if (cachedSearchDocs) return cachedSearchDocs;
  cachedSearchDocs = readSearchDocs();
  return cachedSearchDocs;
}

function compactCase(row: SearchDocument): CaseRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.case_name,
    shortName: row.case_name_short || row.case_name,
    citations: row.citations ?? [],
    court: row.court || "Unknown court",
    jurisdiction: row.court_jurisdiction || "Unknown",
    date: row.date_filed || "",
    citationCount: row.citation_count ?? 0,
    precedentialStatus: "",
    libraryStatus: row.is_core ? "curated" : "external",
    subjects: (row.subjects?.length ? row.subjects : ["Legal Method"]).map(normalizeSubject),
    tags: (row.subjects ?? ["Legal Method"]).slice(0, 4),
    rank: {
      hybridScore: Math.min(100, Math.log10((row.citation_count ?? 0) + 1) * 20),
      citationScore: Math.min(100, Math.log10((row.citation_count ?? 0) + 1) * 20),
      courtWeight: row.court?.includes("Supreme Court") ? 100 : 70,
      curriculumScore: row.is_core ? 90 : 60,
      diversityBoost: 0
    },
    sourceSections: {
      facts: row.snippet || "Open the full record to load source text.",
      issue: "Open the full record to load source details.",
      ruling: "Open the full record to load source details.",
      reasoning: row.snippet || "Open the full record to load source text.",
      rule: row.snippet || "Open the full record to load source text."
    },
    opinions: []
  };
}

function fullCase(row: GeneratedCase): CaseRecord {
  const opinionText = row.opinion_text || row.summary || "Opinion text is not available in this COLD record.";
  const issue = row.nature_of_suit || row.posture || row.summary || "Issue not separately provided by the source record.";
  const ruling = row.disposition || "Disposition not separately provided by the source record.";
  const reasoning = row.summary || row.syllabus || opinionText.slice(0, 1600);

  return {
    ...compactCase({
      id: row.id,
      slug: row.slug,
      case_name: row.case_name,
      case_name_short: row.case_name_short,
      citations: row.citations,
      court: row.court_full_name || row.court_short_name,
      court_jurisdiction: row.court_jurisdiction,
      date_filed: row.date_filed,
      citation_count: row.citation_count,
      subjects: row.subjects,
      is_core: row.is_core,
      snippet: row.summary || row.syllabus || opinionText.slice(0, 900),
      search_text: ""
    }),
    precedentialStatus: row.precedential_status || "",
    sourceSections: {
      facts: row.summary || row.syllabus || opinionText.slice(0, 900),
      issue,
      ruling,
      reasoning,
      rule: row.headnotes || row.summary || "Rule not separately provided by the source record.",
      syllabus: row.syllabus || undefined,
      headnotes: row.headnotes ? [row.headnotes] : undefined,
      disposition: row.disposition || undefined,
      history: row.history || undefined
    },
    opinions: row.opinions?.length
      ? row.opinions.slice(0, 4).map((opinion) => ({
          type: opinion.type?.includes("dissent") ? "dissent" : opinion.type?.includes("concur") ? "concurrence" : "majority",
          author: opinion.author || "Unknown",
          perCuriam: opinion.per_curiam,
          text: opinion.text
        }))
      : [
          {
            type: "majority",
            author: "Unknown",
            text: opinionText
          }
        ]
  };
}

export function searchStore(query: string, subject: Subject | "All" = "All"): SearchResult[] {
  const docs = searchDocs();
  if (!docs) return [];

  const normalizedQuery = normalize(query);
  return docs
    .filter((doc) => subject === "All" || doc.subjects?.includes(subject))
    .map((doc) => {
      const haystack = normalize([doc.case_name, doc.case_name_short, doc.citations?.join(" "), doc.court, doc.subjects?.join(" "), doc.search_text].join(" "));
      if (normalizedQuery && !haystack.includes(normalizedQuery)) return null;

      const exactCitation = doc.citations?.some((citation) => normalize(citation) === normalizedQuery);
      const exactName = normalize(doc.case_name) === normalizedQuery || normalize(doc.case_name_short) === normalizedQuery;
      const nameMatch = normalizedQuery && normalize(doc.case_name).includes(normalizedQuery);
      const score = doc.citation_count + (exactCitation ? 100000 : exactName ? 80000 : nameMatch ? 50000 : normalizedQuery ? 0 : 1000);

      return {
        case: compactCase(doc),
        score,
        reason: exactCitation ? "Exact citation match" : exactName ? "Exact case match" : nameMatch ? "Case name match" : "Full record match",
        highlight: doc.snippet || "Open the full record to load source text."
      };
    })
    .filter((result): result is SearchResult => Boolean(result))
    .sort((a, b) => b.score - a.score)
    .slice(0, 25);
}

export function getStoreCase(slugOrId: string) {
  if (caseCache.has(slugOrId)) return caseCache.get(slugOrId);

  const docs = searchDocs();
  if (!docs) return undefined;

  const doc = docs.find((item) => item.id === slugOrId || item.slug === slugOrId);
  if (!doc) return undefined;

  const filePath = caseFilePath(doc.id);
  if (!fs.existsSync(filePath)) return compactCase(doc);

  const record = fullCase(JSON.parse(fs.readFileSync(filePath, "utf-8")) as GeneratedCase);
  caseCache.set(record.id, record);
  caseCache.set(record.slug, record);
  return record;
}

export function relatedStoreCases(activeCase: CaseRecord) {
  const docs = searchDocs();
  if (!docs) return [];

  const records = docs.map(compactCase);

  return records
    .filter((caseRecord) => caseRecord.id !== activeCase.id)
    .map((caseRecord) => ({
      caseRecord,
      overlap: caseRecord.subjects.filter((subject) => activeCase.subjects.includes(subject)).length
    }))
    .filter(({ overlap }) => overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.caseRecord.citationCount - a.caseRecord.citationCount)
    .slice(0, 3)
    .map(({ caseRecord }) => caseRecord);
}

export function generatedDataStats() {
  const reportPath = generatedPath("ingest-report.json");
  if (!fs.existsSync(reportPath)) return null;
  return JSON.parse(fs.readFileSync(reportPath, "utf-8")) as {
    total_seen: number;
    selected: number;
    selected_with_opinion_text: number;
    max_citation_count: number;
    min_selected_citation_count: number;
  };
}
