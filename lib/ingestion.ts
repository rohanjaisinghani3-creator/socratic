import { Subject } from "./types";

export type ColdCaseRawRecord = {
  id: string;
  name: string;
  citations?: string[];
  court?: string;
  jurisdiction?: string;
  dateFiled?: string;
  citationCount?: number;
  precedentialStatus?: string;
  text?: string;
  syllabus?: string;
  headnotes?: string[];
};

export type NormalizedColdCase = {
  id: string;
  slug: string;
  name: string;
  citations: string[];
  court: string;
  jurisdiction: string;
  date: string;
  citationCount: number;
  subjects: Subject[];
  hybridScore: number;
};

const courtWeights = new Map([
  ["Supreme Court of the United States", 100],
  ["United States Court of Appeals", 86],
  ["New York Court of Appeals", 82],
  ["California Supreme Court", 82]
]);

export function slugifyCaseName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function inferSubjects(record: ColdCaseRawRecord): Subject[] {
  const text = `${record.name} ${record.text ?? ""} ${record.headnotes?.join(" ") ?? ""}`.toLowerCase();
  const subjects = new Set<Subject>();
  if (/constitution|amendment|due process|equal protection|takings/.test(text)) subjects.add("Constitutional Law");
  if (/jurisdiction|pleading|summary judgment|class action|erie/.test(text)) subjects.add("Civil Procedure");
  if (/contract|consideration|damages|breach|promise/.test(text)) subjects.add("Contracts");
  if (/negligence|duty|tort|proximate|liability/.test(text)) subjects.add("Torts");
  if (/property|land|estate|easement|taking/.test(text)) subjects.add("Property");
  if (/criminal|counsel|search|seizure|miranda/.test(text)) subjects.add("Criminal Procedure");
  if (/agency|administrative|deference|regulation/.test(text)) subjects.add("Administrative Law");
  return subjects.size ? [...subjects] : ["Legal Method"];
}

export function computeHybridScore(record: ColdCaseRawRecord, subjects: Subject[]) {
  const citationScore = Math.min(100, Math.log10((record.citationCount ?? 0) + 1) * 20);
  const courtWeight = [...courtWeights.entries()].find(([court]) => record.court?.includes(court))?.[1] ?? 55;
  const curriculumScore = subjects.includes("Legal Method") ? 52 : 88;
  const diversityBoost = subjects.length > 1 ? 4 : 0;
  return Math.round((citationScore * 0.36 + courtWeight * 0.24 + curriculumScore * 0.34 + diversityBoost) * 10) / 10;
}

export function normalizeColdCase(record: ColdCaseRawRecord): NormalizedColdCase {
  const subjects = inferSubjects(record);
  return {
    id: record.id,
    slug: slugifyCaseName(record.name),
    name: record.name,
    citations: record.citations ?? [],
    court: record.court ?? "Unknown court",
    jurisdiction: record.jurisdiction ?? "Unknown",
    date: record.dateFiled ?? "Unknown",
    citationCount: record.citationCount ?? 0,
    subjects,
    hybridScore: computeHybridScore(record, subjects)
  };
}
