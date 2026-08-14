// ============================================================================
// LONG-TERM MEMORY SERVICE
// PostgreSQL-backed semantic memory. pgvector is not available in this
// sandbox, so embeddings are stored as JSON float arrays and similarity is
// computed in application code (cosine similarity). This is a drop-in
// upgrade path: swap `embedding: jsonb` for a native `vector` column + ANN
// index without changing the service's public API.
// ============================================================================

import { db } from "@/db";
import { memories } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getAIProvider } from "@/ai/openaiProvider";

export type MemoryType =
  | "USER_PROFILE"
  | "TRADING_RULE"
  | "PREFERENCE"
  | "TRADE_LESSON"
  | "MISTAKE_PATTERN"
  | "SUCCESS_PATTERN"
  | "STRATEGY_INSIGHT"
  | "CONVERSATION_SUMMARY"
  | "DAILY_REVIEW"
  | "WEEKLY_REVIEW";

export interface CreateMemoryInput {
  userId: number;
  type: MemoryType;
  content: string;
  importance?: number; // 1-10
  confidence?: number; // 0-1
  source?: string;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Quality gate: avoid saving trivial/duplicate memories. Only persist when
 * importance meets a minimum bar and no near-duplicate already exists.
 */
export async function createMemory(input: CreateMemoryInput) {
  const importance = Math.min(10, Math.max(1, input.importance ?? 5));
  const confidence = Math.min(1, Math.max(0, input.confidence ?? 0.5));

  if (importance < 3) {
    return { skipped: true, reason: "importance below quality threshold (3)" as const };
  }

  const provider = getAIProvider();
  let embedding: number[] | undefined;
  if (provider.isConfigured()) {
    try {
      const result = await provider.embed(input.content);
      embedding = result.embedding;
    } catch {
      embedding = undefined;
    }
  }

  // Deduplicate: check existing memories of same type for near-duplicate content.
  const existing = await db
    .select()
    .from(memories)
    .where(and(eq(memories.userId, input.userId), eq(memories.type, input.type), eq(memories.archived, false)));

  if (embedding) {
    for (const m of existing) {
      if (m.embedding && cosineSimilarity(m.embedding as number[], embedding) > 0.93) {
        // Update importance/confidence of existing memory instead of duplicating.
        const [updated] = await db
          .update(memories)
          .set({
            importance: Math.max(m.importance, importance),
            confidence: String(Math.max(Number(m.confidence), confidence)),
            updatedAt: new Date(),
          })
          .where(eq(memories.id, m.id))
          .returning();
        return { skipped: false, deduplicated: true, memory: updated };
      }
    }
  } else {
    const normalized = input.content.trim().toLowerCase();
    const dup = existing.find((m) => m.content.trim().toLowerCase() === normalized);
    if (dup) return { skipped: false, deduplicated: true, memory: dup };
  }

  const [created] = await db
    .insert(memories)
    .values({
      userId: input.userId,
      type: input.type,
      content: input.content,
      embedding: embedding ?? null,
      importance,
      confidence: String(confidence),
      source: input.source ?? "system",
    })
    .returning();

  return { skipped: false, deduplicated: false, memory: created };
}

export interface RetrievedMemory {
  id: number;
  type: MemoryType;
  content: string;
  importance: number;
  confidence: number;
  similarity: number | null;
  createdAt: Date;
}

/**
 * Semantic retrieval: embeds the query (if AI configured) and ranks stored
 * memories by cosine similarity, falling back to importance + recency +
 * naive keyword overlap when no embeddings are available.
 */
export async function retrieveRelevantMemories(
  userId: number,
  query: string,
  limit = 8,
): Promise<RetrievedMemory[]> {
  const rows = await db
    .select()
    .from(memories)
    .where(and(eq(memories.userId, userId), eq(memories.archived, false)))
    .orderBy(desc(memories.importance), desc(memories.createdAt));

  if (rows.length === 0) return [];

  const provider = getAIProvider();
  let queryEmbedding: number[] | null = null;
  if (provider.isConfigured()) {
    try {
      queryEmbedding = (await provider.embed(query)).embedding;
    } catch {
      queryEmbedding = null;
    }
  }

  const scored = rows.map((m) => {
    let similarity: number | null = null;
    if (queryEmbedding && m.embedding) {
      similarity = cosineSimilarity(queryEmbedding, m.embedding as number[]);
    } else {
      const q = query.toLowerCase();
      const overlap = q
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .filter((w) => m.content.toLowerCase().includes(w)).length;
      similarity = overlap > 0 ? Math.min(1, overlap / 5) : null;
    }
    return { m, similarity };
  });

  scored.sort((a, b) => {
    const sa = a.similarity ?? -1;
    const sb = b.similarity ?? -1;
    if (sb !== sa) return sb - sa;
    return b.m.importance - a.m.importance;
  });

  return scored.slice(0, limit).map(({ m, similarity }) => ({
    id: m.id,
    type: m.type as MemoryType,
    content: m.content,
    importance: m.importance,
    confidence: Number(m.confidence),
    similarity,
    createdAt: m.createdAt,
  }));
}

export async function listMemories(userId: number, type?: MemoryType) {
  const conditions = type
    ? and(eq(memories.userId, userId), eq(memories.type, type))
    : eq(memories.userId, userId);
  return db.select().from(memories).where(conditions).orderBy(desc(memories.createdAt));
}

export async function archiveMemory(memoryId: number) {
  return db.update(memories).set({ archived: true, updatedAt: new Date() }).where(eq(memories.id, memoryId));
}
