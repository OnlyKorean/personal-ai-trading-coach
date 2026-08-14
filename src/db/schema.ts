// ============================================================================
// Trading AI Assistant — Only_Korean's Personal Trading Coach
// Database schema (Drizzle ORM / PostgreSQL)
// ============================================================================
// NOTE ON ARCHITECTURE ADAPTATION:
// The original spec requested a Python/FastAPI + aiogram + pgvector monorepo.
// This sandbox platform only provisions a Next.js + Drizzle + PostgreSQL
// runtime (single server process, no Docker/Python/long-running bot workers).
// We therefore implement the ENTIRE product (backend, Telegram bot via
// webhook, AI services, memory, analytics, dashboard) inside this Next.js
// app using TypeScript, while preserving the same domain model, guardrails,
// and separation of concerns described in the spec. See docs/architecture.md
// for the full mapping and rationale.
// ============================================================================

import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";

// ----------------------------------------------------------------------------
// ENUMS
// ----------------------------------------------------------------------------

export const userRoleEnum = pgEnum("user_role", ["ADMIN", "USER"]);

export const tradeDirectionEnum = pgEnum("trade_direction", ["BUY", "SELL"]);

export const tradeStatusEnum = pgEnum("trade_status", [
  "PLANNED",
  "OPEN",
  "CLOSED",
  "CANCELLED",
]);

export const tradeResultEnum = pgEnum("trade_result", [
  "WIN",
  "LOSS",
  "BREAKEVEN",
  "PENDING",
]);

export const confidenceLevelEnum = pgEnum("confidence_level", [
  "LOW",
  "MEDIUM",
  "HIGH",
]);

export const premiumDiscountEnum = pgEnum("premium_discount", [
  "PREMIUM",
  "DISCOUNT",
  "EQUILIBRIUM",
  "UNKNOWN",
]);

export const sessionEnum = pgEnum("trading_session", [
  "ASIA",
  "LONDON",
  "NEW_YORK",
  "LONDON_NY_OVERLAP",
  "OTHER",
]);

export const memoryTypeEnum = pgEnum("memory_type", [
  "USER_PROFILE",
  "TRADING_RULE",
  "PREFERENCE",
  "TRADE_LESSON",
  "MISTAKE_PATTERN",
  "SUCCESS_PATTERN",
  "STRATEGY_INSIGHT",
  "CONVERSATION_SUMMARY",
  "DAILY_REVIEW",
  "WEEKLY_REVIEW",
]);

export const riskEventTypeEnum = pgEnum("risk_event_type", [
  "OVERSIZED_POSITION",
  "REVENGE_TRADING",
  "DAILY_LOSS_LIMIT_EXCEEDED",
  "MAX_TRADES_EXCEEDED",
  "CONSECUTIVE_LOSS_LIMIT",
  "RISK_INCREASE_AFTER_LOSS",
  "OTHER",
]);

// ----------------------------------------------------------------------------
// USERS & PROFILE
// ----------------------------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    telegramId: varchar("telegram_id", { length: 64 }).unique(),
    username: varchar("username", { length: 128 }).notNull(),
    role: userRoleEnum("role").notNull().default("USER"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_telegram_id_idx").on(t.telegramId)],
);

export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
  preferredName: varchar("preferred_name", { length: 128 }).notNull(),
  experienceLevel: varchar("experience_level", { length: 64 }).default("beginner"),
  broker: varchar("broker", { length: 128 }),
  accountType: varchar("account_type", { length: 64 }),
  accountBalance: numeric("account_balance", { precision: 18, scale: 2 }).default("0"),
  baseCurrency: varchar("base_currency", { length: 16 }).default("USD"),
  markets: jsonb("markets").$type<string[]>().default([]),
  favoriteSymbols: jsonb("favorite_symbols").$type<string[]>().default([]),
  tradingStrategy: varchar("trading_strategy", { length: 64 }).default("ICT"),
  preferredSessions: jsonb("preferred_sessions").$type<string[]>().default([]),
  preferredTimeframes: jsonb("preferred_timeframes").$type<string[]>().default([]),
  riskPerTrade: numeric("risk_per_trade", { precision: 5, scale: 2 }).default("1.0"),
  maxDailyLoss: numeric("max_daily_loss", { precision: 5, scale: 2 }).default("3.0"),
  maxTradesPerDay: integer("max_trades_per_day").default(5),
  maxConsecutiveLosses: integer("max_consecutive_losses").default(3),
  tradingGoals: text("trading_goals"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// SETUPS (ICT/SMC named setups tracked per user)
// ----------------------------------------------------------------------------

export const setups = pgTable("setups", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  criteria: jsonb("criteria").$type<string[]>().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// TRADES (the journal)
// ----------------------------------------------------------------------------

export const trades = pgTable(
  "trades",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    symbol: varchar("symbol", { length: 32 }).notNull(),
    direction: tradeDirectionEnum("direction").notNull(),
    setupName: varchar("setup_name", { length: 128 }),
    timeframe: varchar("timeframe", { length: 16 }),
    session: sessionEnum("session").default("OTHER"),
    status: tradeStatusEnum("status").notNull().default("PLANNED"),

    entryPrice: numeric("entry_price", { precision: 18, scale: 6 }).notNull(),
    stopLoss: numeric("stop_loss", { precision: 18, scale: 6 }).notNull(),
    takeProfit: numeric("take_profit", { precision: 18, scale: 6 }),
    positionSize: numeric("position_size", { precision: 18, scale: 6 }),
    riskAmount: numeric("risk_amount", { precision: 18, scale: 2 }),
    riskPercent: numeric("risk_percent", { precision: 6, scale: 3 }),
    plannedRr: numeric("planned_rr", { precision: 8, scale: 3 }),

    actualExit: numeric("actual_exit", { precision: 18, scale: 6 }),
    pnl: numeric("pnl", { precision: 18, scale: 2 }),
    pnlPercent: numeric("pnl_percent", { precision: 8, scale: 3 }),
    result: tradeResultEnum("result").default("PENDING"),

    setupQuality: integer("setup_quality"),
    marketBias: varchar("market_bias", { length: 32 }),
    liquidityTarget: varchar("liquidity_target", { length: 128 }),
    liquiditySweep: boolean("liquidity_sweep").default(false),
    structureBreak: boolean("structure_break").default(false),
    mss: boolean("mss").default(false),
    fvg: boolean("fvg").default(false),
    orderBlock: boolean("order_block").default(false),
    inducement: boolean("inducement").default(false),
    premiumDiscount: premiumDiscountEnum("premium_discount").default("UNKNOWN"),
    po3: boolean("po3").default(false),
    smt: boolean("smt").default(false),

    newsContext: text("news_context"),
    reasonForEntry: text("reason_for_entry"),
    reasonForExit: text("reason_for_exit"),
    emotionalStateBefore: varchar("emotional_state_before", { length: 64 }),
    emotionalStateAfter: varchar("emotional_state_after", { length: 64 }),
    mistakes: jsonb("mistakes").$type<string[]>().default([]),
    lessons: jsonb("lessons").$type<string[]>().default([]),
    screenshotUrl: text("screenshot_url"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("trades_user_id_idx").on(t.userId),
    index("trades_status_idx").on(t.status),
    index("trades_symbol_idx").on(t.symbol),
    index("trades_created_at_idx").on(t.createdAt),
  ],
);

export const tradeReviews = pgTable("trade_reviews", {
  id: serial("id").primaryKey(),
  tradeId: integer("trade_id").notNull().references(() => trades.id, { onDelete: "cascade" }),
  plannedVsActual: text("planned_vs_actual"),
  setupValid: boolean("setup_valid"),
  executionValid: boolean("execution_valid"),
  emotionImpact: text("emotion_impact"),
  riskRespected: boolean("risk_respected"),
  mistake: text("mistake"),
  lesson: text("lesson"),
  wouldRepeat: boolean("would_repeat"),
  aiGenerated: boolean("ai_generated").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tradeScreenshots = pgTable("trade_screenshots", {
  id: serial("id").primaryKey(),
  tradeId: integer("trade_id").references(() => trades.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  aiAnalysis: jsonb("ai_analysis"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// MISTAKES & LESSONS (aggregated, evidence based)
// ----------------------------------------------------------------------------

export const mistakes = pgTable("mistakes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  occurrences: integer("occurrences").notNull().default(1),
  totalCost: numeric("total_cost", { precision: 18, scale: 2 }).default("0"),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lessons = pgTable("lessons", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  source: varchar("source", { length: 64 }).default("trade_review"),
  tradeId: integer("trade_id").references(() => trades.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// MEMORY SYSTEM (long-term semantic memory)
// ----------------------------------------------------------------------------

export const memories = pgTable(
  "memories",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: memoryTypeEnum("type").notNull(),
    content: text("content").notNull(),
    // pgvector extension is not available in this environment, so embeddings
    // are stored as a plain JSON float array and similarity is computed in
    // application code (see src/memory/memoryService.ts). Swapping this for a
    // native `vector` column + pgvector index is a drop-in upgrade later.
    embedding: jsonb("embedding").$type<number[]>(),
    confidence: numeric("confidence", { precision: 4, scale: 3 }).default("0.5"),
    importance: integer("importance").notNull().default(5),
    source: varchar("source", { length: 128 }),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("memories_user_id_idx").on(t.userId),
    index("memories_type_idx").on(t.type),
  ],
);

// ----------------------------------------------------------------------------
// PLANNING & REVIEWS
// ----------------------------------------------------------------------------

export const dailyPlans = pgTable("daily_plans", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  planDate: varchar("plan_date", { length: 10 }).notNull(), // YYYY-MM-DD
  session: sessionEnum("session").default("OTHER"),
  symbols: jsonb("symbols").$type<string[]>().default([]),
  htfBias: text("htf_bias"),
  keyLevels: text("key_levels"),
  liquidity: text("liquidity"),
  primaryScenario: text("primary_scenario"),
  alternativeScenario: text("alternative_scenario"),
  invalidation: text("invalidation"),
  noTradeCondition: text("no_trade_condition"),
  riskLimits: jsonb("risk_limits"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const weeklyReviews = pgTable("weekly_reviews", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  weekStart: varchar("week_start", { length: 10 }).notNull(),
  weekEnd: varchar("week_end", { length: 10 }).notNull(),
  summary: jsonb("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// RISK EVENTS (guardrail detections)
// ----------------------------------------------------------------------------

export const riskEvents = pgTable("risk_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tradeId: integer("trade_id").references(() => trades.id, { onDelete: "set null" }),
  eventType: riskEventTypeEnum("event_type").notNull(),
  description: text("description").notNull(),
  severity: varchar("severity", { length: 16 }).default("MEDIUM"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// AI INTERACTIONS (observability of AI calls)
// ----------------------------------------------------------------------------

export const aiInteractions = pgTable("ai_interactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  promptType: varchar("prompt_type", { length: 64 }).notNull(),
  input: text("input"),
  output: text("output"),
  model: varchar("model", { length: 64 }),
  tokensUsed: integer("tokens_used"),
  success: boolean("success").notNull().default(true),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// MARKET CONTEXT (manual notes only — NO fabricated live data)
// ----------------------------------------------------------------------------

export const marketContext = pgTable("market_context", {
  id: serial("id").primaryKey(),
  symbol: varchar("symbol", { length: 32 }).notNull(),
  note: text("note").notNull(),
  source: varchar("source", { length: 128 }).default("manual"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// STATISTICS SNAPSHOTS (cached analytics per period)
// ----------------------------------------------------------------------------

export const statisticsSnapshots = pgTable("statistics_snapshots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  period: varchar("period", { length: 32 }).notNull(), // e.g. "ALL", "2024-W12", "2024-05"
  stats: jsonb("stats").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// CONVERSATION LOG (for Telegram + dashboard chat, used to build memory)
// ----------------------------------------------------------------------------

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  channel: varchar("channel", { length: 32 }).notNull().default("telegram"),
  role: varchar("role", { length: 16 }).notNull(), // user | assistant
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
