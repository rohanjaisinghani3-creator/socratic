export type Subject =
  | "Constitutional Law"
  | "Civil Procedure"
  | "Contracts"
  | "Criminal Law"
  | "Property"
  | "Torts"
  | "Legal Method"
  | "Evidence"
  | "Criminal Procedure"
  | "Administrative Law"
  | "Federal Courts"
  | "Corporations"
  | "Tax"
  | "Intellectual Property"
  | "Family Law"
  | "Employment"
  | "Remedies"
  | "Professional Responsibility";

export type LibraryStatus = "curated" | "external";

export type CaseOpinion = {
  type: "majority" | "concurrence" | "dissent" | "plurality";
  author: string;
  text: string;
  perCuriam?: boolean;
};

export type CaseRecord = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  citations: string[];
  court: string;
  jurisdiction: string;
  date: string;
  citationCount: number;
  precedentialStatus: string;
  libraryStatus: LibraryStatus;
  subjects: Subject[];
  tags: string[];
  rank: {
    hybridScore: number;
    citationScore: number;
    courtWeight: number;
    curriculumScore: number;
    diversityBoost: number;
  };
  sourceSections: {
    facts: string;
    issue: string;
    ruling: string;
    reasoning: string;
    rule: string;
    syllabus?: string;
    headnotes?: string[];
    disposition?: string;
    history?: string;
  };
  opinions: CaseOpinion[];
};

export type SearchResult = {
  case: CaseRecord;
  score: number;
  reason: string;
  highlight: string;
};

export type ColdCallDifficulty = "gentle" | "standard" | "brutal";

export type ColdCallMessage = {
  id: string;
  role: "professor" | "student";
  content: string;
};
