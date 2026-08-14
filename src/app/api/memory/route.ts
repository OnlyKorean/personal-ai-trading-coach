import { NextRequest, NextResponse } from "next/server";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { createMemory, listMemories, retrieveRelevantMemories, type MemoryType } from "@/memory/memoryService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const query = req.nextUrl.searchParams.get("q");
  const type = req.nextUrl.searchParams.get("type") as MemoryType | null;

  if (query) {
    const results = await retrieveRelevantMemories(user.id, query, 15);
    return NextResponse.json({ memories: results });
  }

  const memories = await listMemories(user.id, type ?? undefined);
  return NextResponse.json({ memories });
}

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json();
  const result = await createMemory({
    userId: user.id,
    type: body.type,
    content: body.content,
    importance: body.importance,
    confidence: body.confidence,
    source: body.source ?? "manual",
  });
  return NextResponse.json(result, { status: 201 });
}
