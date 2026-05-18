import { CaseRecord, ColdCallDifficulty, ColdCallMessage } from "./types";

const openings: Record<ColdCallDifficulty, string> = {
  gentle: "Let's warm up carefully.",
  standard: "Counsel, let's begin.",
  brutal: "No notes. Precision matters."
};

export function initialColdCall(caseRecord: CaseRecord, difficulty: ColdCallDifficulty): ColdCallMessage[] {
  return [
    {
      id: "professor-opening",
      role: "professor",
      content: `${openings[difficulty]} In ${caseRecord.name}, give me the operative facts in two sentences. Then tell me which fact you think the court could not ignore.`
    }
  ];
}

export function nextColdCallQuestion(
  caseRecord: CaseRecord,
  difficulty: ColdCallDifficulty,
  transcript: ColdCallMessage[]
): ColdCallMessage {
  const studentTurns = transcript.filter((message) => message.role === "student").length;
  const factExcerpt = excerpt(caseRecord.sourceSections.facts, 260);
  const ruleExcerpt = excerpt(caseRecord.sourceSections.rule, 240);
  const pressure = {
    gentle: "Good. Stay grounded in the record.",
    standard: "Fine, but sharpen it.",
    brutal: "That is not enough unless you can connect it to doctrine."
  }[difficulty];

  const questions = [
    `${pressure} What is the precise legal issue in ${caseRecord.shortName}? Anchor your answer in this source signal: ${factExcerpt}`,
    `${pressure} State the holding as a rule a lower court could apply tomorrow. Do not summarize the outcome; give me the rule.`,
    `${pressure} Here is the rule signal Socratic has from the source: "${ruleExcerpt}" What is the strongest argument against applying it broadly?`,
    `${pressure} Walk me through the reasoning. Which step is doing the most work: facts, precedent, policy, or institutional role?`,
    `${pressure} Now compare implications. How would this case matter in ${caseRecord.subjects[0]} if the plaintiff or government had one cleaner fact?`,
    `${pressure} Last round. Give me the exam answer: issue, rule, application, conclusion, and one policy sentence.`
  ];

  return {
    id: `professor-${Date.now()}`,
    role: "professor",
    content: questions[Math.min(studentTurns - 1, questions.length - 1)]
  };
}

function excerpt(value: string, maxLength: number) {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return "the source record does not provide a clean separate excerpt.";
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trim()}...` : cleaned;
}

export function scoreColdCall(caseRecord: CaseRecord, transcript: ColdCallMessage[]) {
  const studentText = transcript
    .filter((message) => message.role === "student")
    .map((message) => message.content.toLowerCase())
    .join(" ");

  const concepts = [
    caseRecord.sourceSections.issue,
    caseRecord.sourceSections.ruling,
    caseRecord.sourceSections.rule,
    ...caseRecord.tags
  ];

  const covered = concepts.filter((concept) =>
    concept
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 5)
      .some((word) => studentText.includes(word))
  );

  const score = Math.min(96, Math.round(48 + covered.length * 7 + transcript.length * 2));
  const missed = concepts.filter((concept) => !covered.includes(concept)).slice(0, 3);

  return {
    score,
    missed: missed.length ? missed : ["Add more explicit rule-to-fact application."],
    nextReview: `Review ${caseRecord.sourceSections.reasoning}`
  };
}
