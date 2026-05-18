import { NextResponse } from "next/server";
import { searchStore } from "@/lib/case-store";
import { Subject } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const subject = (searchParams.get("subject") ?? "All") as Subject | "All";
  const results = searchStore(query, subject).map((result) => ({
    ...result,
    case: {
      ...result.case,
      opinions: [],
      sourceSections: {
        ...result.case.sourceSections,
        facts: result.case.sourceSections.facts.slice(0, 900),
        reasoning: result.case.sourceSections.reasoning.slice(0, 900)
      }
    }
  }));
  return NextResponse.json({ results });
}
