// ============================================================================
// AI ANALYSIS ENGINE
// Orchestrates provider + prompts + structured JSON parsing. Deterministic
// calculations (risk, RR, statistics) are NEVER done here — only reasoning,
// interpretation and natural language generation.
// ============================================================================

import { db } from "@/db";
import { aiInteractions } from "@/db/schema";
import { getAIProvider } from "./openaiProvider";
import { AIProviderNotConfiguredError } from "./provider";
import { SYSTEM_PROMPT } from "./prompts/systemPrompt";
import { TRADE_ANALYSIS_INSTRUCTIONS } from "./prompts/tradeAnalysisPrompt";
import { JOURNAL_REVIEW_INSTRUCTIONS } from "./prompts/journalReviewPrompt";
import { DAILY_PLAN_INSTRUCTIONS } from "./prompts/dailyPlanPrompt";
import { WEEKLY_REVIEW_INSTRUCTIONS } from "./prompts/weeklyReviewPrompt";
import { MEMORY_EXTRACTION_INSTRUCTIONS } from "./prompts/memoryExtractionPrompt";
import { CHART_ANALYSIS_INSTRUCTIONS } from "./prompts/chartAnalysisPrompt";

export const AI_NOT_CONFIGURED_MESSAGE =
  "AI xizmati sozlanmagan (OPENAI_API_KEY yo'q). Deterministik hisob-kitoblar (risk, statistika) baribir ishlaydi, lekin AI sharh/tahlil hozircha mavjud emas.";

async function logInteraction(params: {
  userId: number | null;
  promptType: string;
  input: string;
  output: string;
  model: string | null;
  tokensUsed: number | null;
  success: boolean;
  errorMessage?: string;
}) {
  try {
    await db.insert(aiInteractions).values({
      userId: params.userId,
      promptType: params.promptType,
      input: params.input.slice(0, 4000),
      output: params.output.slice(0, 4000),
      model: params.model,
      tokensUsed: params.tokensUsed,
      success: params.success,
      errorMessage: params.errorMessage,
    });
  } catch (err) {
    console.error("Failed to log AI interaction", err);
  }
}

function safeJsonParse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function runStructured<T>(params: {
  userId: number | null;
  promptType: string;
  instructions: string;
  contextText: string;
}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return { ok: false, error: AI_NOT_CONFIGURED_MESSAGE };
  }
  try {
    const result = await provider.complete(
      [
        { role: "system", content: SYSTEM_PROMPT + "\n\n" + params.instructions },
        { role: "user", content: params.contextText },
      ],
      { jsonMode: true, temperature: 0.2 },
    );
    const parsed = safeJsonParse<T>(result.text);
    await logInteraction({
      userId: params.userId,
      promptType: params.promptType,
      input: params.contextText,
      output: result.text,
      model: result.model,
      tokensUsed: result.tokensUsed,
      success: parsed !== null,
      errorMessage: parsed === null ? "Failed to parse JSON" : undefined,
    });
    if (parsed === null) return { ok: false, error: "AI javobini JSON sifatida o'qib bo'lmadi." };
    return { ok: true, data: parsed };
  } catch (err) {
    const message = err instanceof AIProviderNotConfiguredError ? AI_NOT_CONFIGURED_MESSAGE : String(err);
    await logInteraction({
      userId: params.userId,
      promptType: params.promptType,
      input: params.contextText,
      output: "",
      model: null,
      tokensUsed: null,
      success: false,
      errorMessage: message,
    });
    return { ok: false, error: message };
  }
}

// ---------------------------------------------------------------------------

export interface TradeAnalysisResult {
  market_bias: string;
  setup_type: string;
  liquidity_context: string;
  structure_context: string;
  entry_reason: string;
  invalidation_reason: string;
  target_reason: string;
  rr: number | null;
  risk_assessment: string;
  setup_quality_score: number;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  warnings: string[];
  missing_information: string[];
  educational_explanation: string;
}

export async function analyzeTradeSetup(userId: number, tradeContext: string) {
  return runStructured<TradeAnalysisResult>({
    userId,
    promptType: "trade_analysis",
    instructions: TRADE_ANALYSIS_INSTRUCTIONS,
    contextText: tradeContext,
  });
}

export async function reviewJournalQuestion(userId: number, question: string, evidenceContext: string) {
  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return { ok: false as const, error: AI_NOT_CONFIGURED_MESSAGE };
  }
  try {
    const result = await provider.complete([
      { role: "system", content: SYSTEM_PROMPT + "\n\n" + JOURNAL_REVIEW_INSTRUCTIONS },
      {
        role: "user",
        content: `SAVOL: ${question}\n\nUSER JOURNAL EVIDENCE (real data from database):\n${evidenceContext}`,
      },
    ]);
    await logInteraction({
      userId,
      promptType: "journal_review",
      input: question,
      output: result.text,
      model: result.model,
      tokensUsed: result.tokensUsed,
      success: true,
    });
    return { ok: true as const, data: result.text };
  } catch (err) {
    return { ok: false as const, error: String(err) };
  }
}

export interface DailyPlanAIResult {
  primary_scenario: string;
  alternative_scenario: string;
  invalidation: string;
  no_trade_condition: string;
  risk_reminders: string[];
}

export async function generateDailyPlan(userId: number, contextText: string) {
  return runStructured<DailyPlanAIResult>({
    userId,
    promptType: "daily_plan",
    instructions: DAILY_PLAN_INSTRUCTIONS,
    contextText,
  });
}

export interface WeeklyReviewAIResult {
  performance_summary: string;
  best_setup: string;
  worst_setup: string;
  top_mistakes: string[];
  best_session: string;
  risk_discipline: string;
  emotional_discipline: string;
  improvement_vs_previous_week: string;
  next_week_focus: string[];
  actionable_rules: string[];
}

export async function generateWeeklyReview(userId: number, statsContext: string) {
  return runStructured<WeeklyReviewAIResult>({
    userId,
    promptType: "weekly_review",
    instructions: WEEKLY_REVIEW_INSTRUCTIONS,
    contextText: statsContext,
  });
}

export interface MemoryExtractionResult {
  memories: { type: string; content: string; importance: number; confidence: number }[];
}

export async function extractMemoriesFromText(userId: number, text: string) {
  return runStructured<MemoryExtractionResult>({
    userId,
    promptType: "memory_extraction",
    instructions: MEMORY_EXTRACTION_INSTRUCTIONS,
    contextText: text,
  });
}

export interface ChartAnalysisResult {
  visible_structure: string;
  possible_liquidity_areas: string[];
  possible_mss: string;
  possible_fvg: string;
  possible_order_block: string;
  uncertainty: string;
  missing_context: string[];
  educational_analysis: string;
}

export async function analyzeChartImage(userId: number, imageUrl: string) {
  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return { ok: false as const, error: AI_NOT_CONFIGURED_MESSAGE };
  }
  try {
    const result = await provider.analyzeImage(
      imageUrl,
      SYSTEM_PROMPT + "\n\n" + CHART_ANALYSIS_INSTRUCTIONS,
    );
    const parsed = safeJsonParse<ChartAnalysisResult>(result.text);
    await logInteraction({
      userId,
      promptType: "chart_analysis",
      input: imageUrl.slice(0, 200),
      output: result.text,
      model: result.model,
      tokensUsed: result.tokensUsed,
      success: parsed !== null,
    });
    if (!parsed) return { ok: false as const, error: "Rasmni tahlil qilishda JSON formatga xato." };
    return { ok: true as const, data: parsed };
  } catch (err) {
    return { ok: false as const, error: String(err) };
  }
}

export async function coachChat(userId: number, userMessage: string, memoryContext: string) {
  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return { ok: false as const, error: AI_NOT_CONFIGURED_MESSAGE };
  }
  try {
    const result = await provider.complete([
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `RELEVANT MEMORY & JOURNAL CONTEXT:\n${memoryContext}\n\nUSER MESSAGE:\n${userMessage}`,
      },
    ]);
    await logInteraction({
      userId,
      promptType: "coach_chat",
      input: userMessage,
      output: result.text,
      model: result.model,
      tokensUsed: result.tokensUsed,
      success: true,
    });
    return { ok: true as const, data: result.text };
  } catch (err) {
    return { ok: false as const, error: String(err) };
  }
}
