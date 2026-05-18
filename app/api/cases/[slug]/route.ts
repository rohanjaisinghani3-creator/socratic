import { NextResponse } from "next/server";
import { getStoreCase, relatedStoreCases } from "@/lib/case-store";

export async function GET(_: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const caseRecord = getStoreCase(slug);

  if (!caseRecord) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  return NextResponse.json({
    case: caseRecord,
    related: relatedStoreCases(caseRecord)
  });
}
