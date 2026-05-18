"use client";

import {
  BookMarked,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  FileSearch,
  Gavel,
  GraduationCap,
  Library,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  X
} from "lucide-react";
import type React from "react";
import { FormEvent, useEffect, useState } from "react";
import { initialColdCall, nextColdCallQuestion, scoreColdCall } from "@/lib/cold-call";
import { subjects } from "@/lib/subjects";
import { CaseRecord, ColdCallDifficulty, ColdCallMessage, SearchResult, Subject } from "@/lib/types";

const difficultyLabels: ColdCallDifficulty[] = ["gentle", "standard", "brutal"];

const emptyCase: CaseRecord = {
  id: "loading",
  slug: "loading",
  name: "Loading library",
  shortName: "Loading",
  citations: [],
  court: "Socratic case library",
  jurisdiction: "",
  date: "",
  citationCount: 0,
  precedentialStatus: "",
  libraryStatus: "curated",
  subjects: ["Legal Method"],
  tags: [],
  rank: {
    hybridScore: 0,
    citationScore: 0,
    courtWeight: 0,
    curriculumScore: 0,
    diversityBoost: 0
  },
  sourceSections: {
    facts: "Preparing the real COLD case library.",
    issue: "Preparing the real COLD case library.",
    ruling: "Preparing the real COLD case library.",
    reasoning: "Preparing the real COLD case library.",
    rule: "Preparing the real COLD case library."
  },
  opinions: []
};

export default function Home() {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState<Subject | "All">("All");
  const [selectedId, setSelectedId] = useState("loading");
  const [selectedCase, setSelectedCase] = useState<CaseRecord>(emptyCase);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [hasBootstrappedData, setHasBootstrappedData] = useState(false);
  const [saved, setSaved] = useState<CaseRecord[]>([]);
  const [recent, setRecent] = useState<CaseRecord[]>([]);
  const [isExternalLoading, setIsExternalLoading] = useState(false);
  const [coldOpen, setColdOpen] = useState(false);
  const [difficulty, setDifficulty] = useState<ColdCallDifficulty>("standard");
  const [messages, setMessages] = useState<ColdCallMessage[]>([]);
  const [answer, setAnswer] = useState("");

  const curatedResults = results.filter((result) => result.case.libraryStatus === "curated");
  const externalResults = results.filter((result) => result.case.libraryStatus === "external");
  const scorecard = messages.filter((message) => message.role === "student").length >= 3
    ? scoreColdCall(selectedCase, messages)
    : null;

  useEffect(() => {
    setMessages(initialColdCall(selectedCase, difficulty));
  }, [selectedCase.id, difficulty]);

  useEffect(() => {
    const controller = new AbortController();
    if (!query.trim() && subject === "All") {
      setResults([]);
      setSearchLoading(false);
      return () => controller.abort();
    }

    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}&subject=${encodeURIComponent(subject)}`, {
        signal: controller.signal
      })
        .then((response) => response.json())
        .then((payload: { results: SearchResult[] }) => {
          setResults(payload.results);
          if (!hasBootstrappedData && payload.results[0]) {
            const firstCase = payload.results[0].case;
            setSelectedId(firstCase.id);
            setSelectedCase(firstCase);
            setHasBootstrappedData(true);
            fetch(`/api/cases/${encodeURIComponent(firstCase.id)}`)
              .then((response) => response.ok ? response.json() : undefined)
              .then((casePayload: { case: CaseRecord } | undefined) => {
                if (casePayload?.case) setSelectedCase(casePayload.case);
              })
              .catch(() => undefined);
          }
        })
        .catch((error) => {
          if (error.name !== "AbortError") {
            setResults([]);
          }
        })
        .finally(() => setSearchLoading(false));
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, subject]);

  async function openCase(caseRecord: CaseRecord) {
    setSelectedId(caseRecord.id);
    setRecent((current) => [caseRecord, ...current.filter((item) => item.id !== caseRecord.id)].slice(0, 4));
    setSelectedCase(caseRecord);
    const shouldShowLoader = caseRecord.libraryStatus === "external" || caseRecord.opinions.length === 0;
    if (shouldShowLoader) {
      setIsExternalLoading(true);
    }
    try {
      const response = await fetch(`/api/cases/${encodeURIComponent(caseRecord.id)}`);
      if (response.ok) {
        const payload: { case: CaseRecord } = await response.json();
        setSelectedCase(payload.case);
      }
    } finally {
      if (shouldShowLoader) setIsExternalLoading(false);
    }
  }

  function toggleSaved(id: string) {
    setSaved((current) => current.some((item) => item.id === id)
      ? current.filter((item) => item.id !== id)
      : [selectedCase, ...current]
    );
  }

  function submitAnswer(event: FormEvent) {
    event.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed) return;

    const nextTranscript: ColdCallMessage[] = [
      ...messages,
      { id: `student-${Date.now()}`, role: "student", content: trimmed }
    ];
    setMessages([...nextTranscript, nextColdCallQuestion(selectedCase, difficulty, nextTranscript)]);
    setAnswer("");
  }

  return (
    <main className={coldOpen ? "app-shell cold-open" : "app-shell"}>
      <aside className="sidebar" aria-label="Case search and filters">
        <div className="brand-lockup">
          <div className="brand-mark"><Gavel size={20} /></div>
          <div>
            <p className="eyebrow">Socratic</p>
            <h1>Case command center</h1>
          </div>
        </div>

        <label className="search-box">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search case, citation, doctrine..."
            autoComplete="off"
          />
          {query && (
            <button aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={16} />
            </button>
          )}
        </label>

        <div className="filter-block">
          <div className="filter-title">
            <Library size={16} />
            <span>Subject</span>
          </div>
          <div className="subject-grid">
            <button className={subject === "All" ? "active" : ""} onClick={() => setSubject("All")}>All</button>
            {subjects.map((item) => (
              <button
                key={item}
                className={subject === item ? "active" : ""}
                onClick={() => setSubject(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <RailList
          title="Saved"
          icon={<BookMarked size={16} />}
          records={saved}
          onOpen={openCase}
        />
        <RailList
          title="Recent"
          icon={<Clock3 size={16} />}
          records={recent}
          onOpen={openCase}
        />
      </aside>

      <section className="results-column" aria-label="Search results">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Hosted index</p>
            <h2>{searchLoading ? "Searching" : `${results.length} matches`}</h2>
          </div>
          <span className="latency-pill"><ShieldCheck size={14} /> Cached library first</span>
        </div>

        <ResultGroup title="Instant library" results={curatedResults} selectedId={selectedId} onOpen={openCase} />
        <ResultGroup title="More from COLD corpus" results={externalResults} selectedId={selectedId} onOpen={openCase} external />
      </section>

      <section className="case-column" aria-label="Case detail">
        <button className="cold-fab" onClick={() => setColdOpen(true)} aria-label="Open Cold Call" title="Cold Call">
          <GraduationCap size={21} />
        </button>
        {isExternalLoading && (
          <div className="external-loader">
            <Loader2 size={18} className="spin" />
            Fetching external case and warming cache
          </div>
        )}

        <article className="case-reader">
          <div className="case-hero">
            <div>
              <div className="case-status-row">
                <span className={selectedCase.libraryStatus === "curated" ? "status curated" : "status external"}>
                  {selectedCase.libraryStatus === "curated" ? "Instant library" : "External corpus"}
                </span>
                <span>{selectedCase.court}</span>
              </div>
              <h2>{selectedCase.name}</h2>
              <p>{selectedCase.citations.join(" | ") || "No reporter citation"} · {formatYear(selectedCase.date)} · {selectedCase.citationCount.toLocaleString()} citations</p>
            </div>
            <button
              className={saved.some((item) => item.id === selectedCase.id) ? "icon-button saved" : "icon-button"}
              onClick={() => toggleSaved(selectedCase.id)}
              aria-label="Toggle saved case"
              title="Save case"
            >
              <Bookmark size={18} />
            </button>
          </div>

          <div className="tag-row">
            {casePills(selectedCase).map((item) => <span key={item}>{item}</span>)}
          </div>

          <section className="at-glance" aria-label="Case at a glance">
            <InfoMetric label="Court" value={selectedCase.court} />
            <InfoMetric label="Year" value={formatYear(selectedCase.date)} />
            <InfoMetric label="Citations" value={selectedCase.citations.slice(0, 2).join(" | ") || "No reporter citation"} />
            <InfoMetric label="Citation Count" value={selectedCase.citationCount.toLocaleString()} />
          </section>

          <section className="study-brief-placeholder">
            <Sparkles size={18} />
            <div>
              <h3>Study brief coming next</h3>
              <p>Facts, issue, holding, rule, and exam-ready analysis should be generated from the source text, not guessed from messy metadata. For now, Socratic shows the source materials cleanly.</p>
            </div>
          </section>

          <div className="source-grid">
            <StudyCard title="Source Summary" content={readableSource(selectedCase.sourceSections.facts)} full />
            <StudyCard title="Procedural Posture" content={readableSource(selectedCase.sourceSections.issue)} />
            <StudyCard title="Disposition" content={readableSource(selectedCase.sourceSections.ruling)} />
            <StudyCard title="Headnotes / Rule Signals" content={readableSource(selectedCase.sourceSections.rule)} prominent />
          </div>

          <section className="reader-section">
            <h3>Source context</h3>
            <ReadableText text={selectedCase.sourceSections.reasoning} maxParagraphs={3} />
          </section>

          <section className="reader-section">
            <h3>Source-backed sections</h3>
            <div className="source-list">
              <p><strong>Syllabus:</strong> {readableSource(selectedCase.sourceSections.syllabus)}</p>
              <p><strong>Disposition:</strong> {readableSource(selectedCase.sourceSections.disposition)}</p>
              <p><strong>History:</strong> {readableSource(selectedCase.sourceSections.history)}</p>
            </div>
          </section>

          <section className="reader-section">
            <h3>Opinion text</h3>
            {selectedCase.opinions.map((opinion) => (
              <details className="opinion" key={`${opinion.type}-${opinion.author}`} open={selectedCase.opinions.length === 1}>
                <summary>
                  <span>{opinion.type}</span>
                  <strong>{opinion.author}</strong>
                  <small>{opinion.text.length.toLocaleString()} chars</small>
                </summary>
                <ReadableText text={opinion.text} maxParagraphs={24} />
              </details>
            ))}
            {selectedCase.opinions.length === 0 && <p>Open the full record to load opinion text.</p>}
          </section>

          <section className="ai-placeholder">
            <Sparkles size={18} />
            <div>
              <h3>AI analysis</h3>
              <p>Reserved for the later source-grounded analysis layer. V1 keeps this page strictly tied to case data.</p>
            </div>
          </section>
        </article>
      </section>

      <aside className={coldOpen ? "cold-call open" : "cold-call"} aria-label="Cold Call">
        <div className="cold-body">
          <div className="cold-header">
            <div>
              <p className="eyebrow">Cold Call</p>
              <h2>{selectedCase.shortName}</h2>
            </div>
            <button className="icon-button dark" onClick={() => setColdOpen(false)} aria-label="Close Cold Call" title="Close">
              <X size={18} />
            </button>
          </div>

          <div className="difficulty-control" aria-label="Difficulty">
            {difficultyLabels.map((item) => (
              <button key={item} className={difficulty === item ? "active" : ""} onClick={() => setDifficulty(item)}>
                {item}
              </button>
            ))}
          </div>

          <div className="chat-log">
            {messages.map((message) => (
              <div key={message.id} className={`chat-message ${message.role}`}>
                <span>{message.role === "professor" ? "Professor" : "You"}</span>
                <p>{message.content}</p>
              </div>
            ))}
          </div>

          {scorecard && (
            <div className="scorecard">
              <div><CheckCircle2 size={18} /> <strong>{scorecard.score}</strong>/100</div>
              <p>Review: {scorecard.missed.join("; ")}</p>
            </div>
          )}

          <form className="answer-box" onSubmit={submitAnswer}>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Answer like you're on call..."
              rows={3}
            />
            <button type="submit" aria-label="Send answer"><Send size={17} /></button>
          </form>
        </div>
      </aside>
    </main>
  );
}

function formatYear(value: string) {
  const year = value ? new Date(value).getFullYear() : NaN;
  return Number.isFinite(year) ? String(year) : "Date unknown";
}

function readableSource(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.startsWith("Open the full record") || trimmed.includes("not separately provided")) {
    return "Not separately available in the source record.";
  }
  return trimmed;
}

function casePills(caseRecord: CaseRecord) {
  return [...new Set([...caseRecord.subjects, ...caseRecord.tags])];
}

function InfoMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ReadableText({ text, maxParagraphs }: { text: string; maxParagraphs?: number }) {
  const paragraphs = formatParagraphs(text);
  const visible = maxParagraphs ? paragraphs.slice(0, maxParagraphs) : paragraphs;
  return (
    <div className="readable-text">
      {visible.map((paragraph, index) => (
        <p key={`${paragraph.slice(0, 24)}-${index}`}>{paragraph}</p>
      ))}
      {maxParagraphs && paragraphs.length > maxParagraphs && <p className="muted-note">{paragraphs.length - maxParagraphs} more paragraphs in this source record.</p>}
    </div>
  );
}

function formatParagraphs(text: string) {
  const source = readableSource(text);
  const cleaned = source
    .replace(/\r/g, "")
    .replace(/\s*¶\s*(\d+)/g, "\n¶ $1 ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/(Syllabus|OPINION|Opinion|Dissent|Concurrence|Held:)/g, "\n$1")
    .trim();

  const chunks = cleaned
    .split(/\n+|(?<=\.)\s+(?=[A-Z][a-z]+,?\s+(?:J\.|Justice|Chief Justice|Judge))|(?<=\.)\s+(?=Held:)/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (chunks.length > 1) return chunks;
  const sentences = cleaned.match(/[^.!?]+[.!?]+["']?/g) ?? [cleaned];
  const paragraphs: string[] = [];
  for (let index = 0; index < sentences.length; index += 4) {
    paragraphs.push(sentences.slice(index, index + 4).join(" ").trim());
  }
  return paragraphs.filter(Boolean);
}

function RailList({
  title,
  icon,
  records,
  onOpen
}: {
  title: string;
  icon: React.ReactNode;
  records: CaseRecord[];
  onOpen: (caseRecord: CaseRecord) => void;
}) {
  return (
    <div className="rail-list">
      <div className="filter-title">{icon}<span>{title}</span></div>
      {records.length === 0 && <p className="rail-empty">No cases yet.</p>}
      {records.map((caseRecord) => (
        <button key={caseRecord.id} onClick={() => onOpen(caseRecord)}>
          <span>{caseRecord.shortName}</span>
          <ChevronRight size={14} />
        </button>
      ))}
    </div>
  );
}

function ResultGroup({
  title,
  results,
  selectedId,
  onOpen,
  external = false
}: {
  title: string;
  results: SearchResult[];
  selectedId: string;
  onOpen: (caseRecord: CaseRecord) => void;
  external?: boolean;
}) {
  return (
    <div className="result-group">
      <div className="result-title">
        {external ? <Database size={16} /> : <Star size={16} />}
        <span>{title}</span>
      </div>
      {results.length === 0 && <p className="empty-state">No matching cases yet.</p>}
      {results.map((result) => (
        <button
          key={result.case.id}
          className={selectedId === result.case.id ? "result-card active" : "result-card"}
          onMouseEnter={() => result.case.libraryStatus === "curated" && void result.case.slug}
          onClick={() => onOpen(result.case)}
        >
          <div>
            <strong>{result.case.name}</strong>
            <span>{result.case.citations[0]} · {result.case.subjects[0]}</span>
          </div>
          <p>{shortSnippet(result.highlight)}</p>
          <footer>
            <span>{result.reason}</span>
            <span>{result.case.citationCount.toLocaleString()} cites</span>
          </footer>
        </button>
      ))}
    </div>
  );
}

function StudyCard({
  title,
  content,
  prominent = false,
  full = false
}: {
  title: string;
  content: string;
  prominent?: boolean;
  full?: boolean;
}) {
  const classes = ["study-card", prominent ? "prominent" : "", full ? "full" : ""].filter(Boolean).join(" ");
  return (
    <section className={classes}>
      <div className="study-card-header"><FileSearch size={16} /><h3>{title}</h3></div>
      <ReadableText text={content} maxParagraphs={full ? undefined : 2} />
    </section>
  );
}

function shortSnippet(value: string, maxLength = 240) {
  const text = readableSource(value).replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength).trim()}...` : text;
}
