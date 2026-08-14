// ============================================================================
// TELEGRAM BOT ROUTER
// Handles Telegram Bot API "Update" objects delivered via webhook
// (src/app/api/telegram/webhook/route.ts). No long-running polling process
// is used since this platform only runs the Next.js server process.
// ============================================================================

import { db } from "@/db";
import { conversations, tradeScreenshots } from "@/db/schema";
import { eq } from "drizzle-orm";
import { resolveTelegramUser, getProfile } from "@/trading/userService";
import { createTrade, getOpenAndPlannedTrades, getTodaysTrades, getTradesForUser, closeTrade, saveTradeReview } from "@/trading/tradeService";
import { createDailyPlan, createWeeklyReview, getLatestDailyPlan } from "@/trading/planningService";
import { getStatisticsForUser, getTopMistakesForUser } from "@/analytics/statsService";
import { createMemory, listMemories, retrieveRelevantMemories } from "@/memory/memoryService";
import { analyzeTradeSetup, analyzeChartImage, coachChat, reviewJournalQuestion } from "@/ai/aiService";
import { calculateRisk, evaluateGuardrails, RiskCalculationError } from "@/lib/risk";
import { parseTradeMessage, parseRiskMessage } from "./nlp";
import { fmtNum, fmtPercent, todayISO, startOfWeekISO, endOfWeekISO, startOfMonthISO, endOfMonthISO } from "./format";
import { sendTelegramMessage, getFileUrl } from "./sendMessage";

interface TelegramUpdate {
  message?: {
    chat: { id: number };
    from?: { id: number; username?: string; first_name?: string };
    text?: string;
    photo?: { file_id: string }[];
    caption?: string;
  };
}

const HELP_TEXT = `*Trading AI Assistant — Only_Korean's Personal Trading Coach*

Buyruqlar:
/start — botni ishga tushirish
/help — yordam
/profile — profilingiz
/trade — yangi trade rejalashtirish (masalan: "XAUUSD buy 3342 sl 3337 tp 3357 MSS+FVG")
/open — planlashtirilgan trade'ni OPEN qilish
/close trade_id=123 exit=3350 — trade'ni yopish va review olish
/journal — so'nggi tradelar
/stats — statistika
/review — bugungi tradelar tahlili
/mistakes — eng ko'p uchraydigan xatolar
/plan — kunlik reja tuzish
/risk balance=100 risk=1 entry=3342 sl=3337 symbol=XAUUSD — risk hisob-kitobi
/weekly — haftalik review
/monthly — oylik statistika
/memory — saqlangan xotiralar
/learn <matn> — muhim qoidani xotiraga saqlash
/settings — sozlamalar

Shuningdek oddiy tilda yozishingiz mumkin, masalan:
"Bugun 3 ta stop bo'ldi, nima xato?" yoki chart screenshot yuboring.`;

async function logConversation(userId: number, role: "user" | "assistant", content: string) {
  try {
    await db.insert(conversations).values({ userId, channel: "telegram", role, content: content.slice(0, 4000) });
  } catch (err) {
    console.error("Failed to log conversation", err);
  }
}

function sessionEnumFromText(text?: string): "ASIA" | "LONDON" | "NEW_YORK" | "LONDON_NY_OVERLAP" | "OTHER" {
  if (!text) return "OTHER";
  const upper = text.toUpperCase();
  if (upper.includes("LONDON") && upper.includes("NY")) return "LONDON_NY_OVERLAP";
  if (upper.includes("LONDON")) return "LONDON";
  if (upper.includes("NEW YORK") || upper.includes("NY")) return "NEW_YORK";
  if (upper.includes("ASIA")) return "ASIA";
  return "OTHER";
}

export async function handleTelegramUpdate(update: TelegramUpdate) {
  const message = update.message;
  if (!message) return;

  const chatId = message.chat.id;
  const telegramId = String(message.from?.id ?? chatId);
  const username = message.from?.username ?? message.from?.first_name;
  const user = await resolveTelegramUser(telegramId, username);
  const profile = await getProfile(user.id);
  const preferredName = profile?.preferredName ?? "Trader";

  if (message.photo && message.photo.length > 0) {
    await handlePhoto(user.id, chatId, message.photo, message.caption);
    return;
  }

  const text = message.text?.trim();
  if (!text) return;

  await logConversation(user.id, "user", text);

  try {
    if (text.startsWith("/start")) {
      await sendTelegramMessage(
        chatId,
        `Salom, ${preferredName}! 👋\n\nMen sizning shaxsiy ICT/SMC trading murabbiyingizman. Men signal bermayman, foyda kafolatlamayman — lekin jurnalingizni yuritaman, xatolaringizni aniqlayman, riskni hisoblayman va statistikangiz asosida coaching beraman.\n\n/help — barcha buyruqlar ro'yxati.`,
      );
    } else if (text.startsWith("/help")) {
      await sendTelegramMessage(chatId, HELP_TEXT, "Markdown");
    } else if (text.startsWith("/profile")) {
      await handleProfile(chatId, profile);
    } else if (text.startsWith("/risk")) {
      await handleRisk(chatId, user.id, text, profile);
    } else if (text.startsWith("/trade")) {
      await handleTradeCommand(chatId, user.id, text.replace(/^\/trade/i, "").trim(), profile);
    } else if (text.startsWith("/open")) {
      await handleOpen(chatId, user.id, text);
    } else if (text.startsWith("/close")) {
      await handleClose(chatId, user.id, text);
    } else if (text.startsWith("/journal")) {
      await handleJournal(chatId, user.id);
    } else if (text.startsWith("/stats")) {
      await handleStats(chatId, user.id, "ALL");
    } else if (text.startsWith("/review")) {
      await handleReview(chatId, user.id);
    } else if (text.startsWith("/mistakes")) {
      await handleMistakes(chatId, user.id);
    } else if (text.startsWith("/plan")) {
      await handlePlan(chatId, user.id, text.replace(/^\/plan/i, "").trim());
    } else if (text.startsWith("/weekly")) {
      await handleWeekly(chatId, user.id);
    } else if (text.startsWith("/monthly")) {
      await handleMonthly(chatId, user.id);
    } else if (text.startsWith("/memory")) {
      await handleMemory(chatId, user.id);
    } else if (text.startsWith("/learn")) {
      await handleLearn(chatId, user.id, text.replace(/^\/learn/i, "").trim());
    } else if (text.startsWith("/settings")) {
      await handleSettings(chatId, profile);
    } else {
      await handleNaturalLanguage(chatId, user.id, text, profile);
    }
  } catch (err) {
    console.error("[telegram] handler error", err);
    await sendTelegramMessage(chatId, `Xatolik yuz berdi: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// ---------------------------------------------------------------------------

async function handleProfile(chatId: number, profile: Awaited<ReturnType<typeof getProfile>>) {
  if (!profile) {
    await sendTelegramMessage(chatId, "Profil topilmadi.");
    return;
  }
  await sendTelegramMessage(
    chatId,
    [
      `👤 *Profil: ${profile.preferredName}*`,
      `Daraja: ${profile.experienceLevel}`,
      `Strategiya: ${profile.tradingStrategy}`,
      `Bozorlar: ${(profile.markets ?? []).join(", ") || "—"}`,
      `Balans: ${fmtNum(profile.accountBalance)} ${profile.baseCurrency}`,
      `Risk/trade: ${fmtPercent(profile.riskPerTrade)}`,
      `Kunlik max loss: ${fmtPercent(profile.maxDailyLoss)}`,
      `Kunlik max trade: ${profile.maxTradesPerDay}`,
      `Max consecutive loss: ${profile.maxConsecutiveLosses}`,
    ].join("\n"),
    "Markdown",
  );
}

async function handleSettings(chatId: number, profile: Awaited<ReturnType<typeof getProfile>>) {
  await handleProfile(chatId, profile);
  await sendTelegramMessage(chatId, "Sozlamalarni o'zgartirish uchun hozircha dashboard /settings sahifasidan foydalaning.");
}

async function handleRisk(chatId: number, userId: number, text: string, profile: Awaited<ReturnType<typeof getProfile>>) {
  const parsed = parseRiskMessage(text.replace(/^\/risk/i, ""));
  const balance = parsed.balance ?? Number(profile?.accountBalance ?? 0);
  const riskPercent = parsed.riskPercent ?? Number(profile?.riskPerTrade ?? 1);

  if (parsed.entry === undefined || parsed.stopLoss === undefined) {
    await sendTelegramMessage(
      chatId,
      `Risk hisoblash uchun quyidagi formatda yuboring:\n\n/risk\nbalance=100\nrisk=1\nentry=3342\nsl=3337\nsymbol=XAUUSD\n\nYetishmayapti: ${parsed.missing.join(", ")}`,
    );
    return;
  }

  try {
    const direction = parsed.entry > parsed.stopLoss ? "BUY" : "SELL";
    const result = calculateRisk({
      accountBalance: balance,
      riskPercent,
      entry: parsed.entry,
      stopLoss: parsed.stopLoss,
      takeProfit: parsed.takeProfit,
      direction,
    });
    await sendTelegramMessage(
      chatId,
      [
        `📐 *Risk hisob-kitobi* (${parsed.symbol ?? "N/A"})`,
        `Balans: ${fmtNum(balance)}, Risk: ${fmtPercent(riskPercent)}`,
        `Risk summasi: ${fmtNum(result.riskAmount)}`,
        `Stop masofasi: ${fmtNum(result.stopDistance, 4)}`,
        `Tavsiya etilgan pozitsiya hajmi: ${fmtNum(result.suggestedPositionSize, 4)}`,
        `Potentsial zarar: ${fmtNum(result.potentialLoss)}`,
        result.potentialProfit !== null ? `Potentsial foyda: ${fmtNum(result.potentialProfit)}` : null,
        result.plannedRR !== null ? `Planned RR: ${result.plannedRR}` : null,
        result.warnings.length ? `⚠️ ${result.warnings.join(" ")}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
      "Markdown",
    );
  } catch (err) {
    await sendTelegramMessage(chatId, err instanceof RiskCalculationError ? `Xato: ${err.message}` : String(err));
  }
  void userId;
}

async function handleTradeCommand(chatId: number, userId: number, body: string, profile: Awaited<ReturnType<typeof getProfile>>) {
  const parsed = parseTradeMessage(body);
  if (parsed.missing.length > 0) {
    await sendTelegramMessage(
      chatId,
      `Trade yaratish uchun quyidagi ma'lumot yetishmayapti: ${parsed.missing.join(", ")}.\n\nMisol:\n"XAUUSD BUY entry 3342 sl 3337 tp 3357 MSS+FVG session London tf M5"`,
    );
    return;
  }

  const balance = Number(profile?.accountBalance ?? 1000);
  const riskPercent = Number(profile?.riskPerTrade ?? 1);

  try {
    const { trade, risk } = await createTrade({
      userId,
      symbol: parsed.symbol!,
      direction: parsed.direction!,
      entryPrice: parsed.entry!,
      stopLoss: parsed.stopLoss!,
      takeProfit: parsed.takeProfit ?? null,
      setupName: parsed.setupName,
      timeframe: parsed.timeframe,
      session: parsed.session,
      accountBalance: balance,
      riskPercent,
      status: "PLANNED",
    });

    const openTrades = await getOpenAndPlannedTrades(userId);
    const guardrails = evaluateGuardrails({
      accountBalance: balance,
      riskPercentOfNewTrade: riskPercent,
      maxRiskPercentAllowed: Number(profile?.riskPerTrade ?? 2) * 2,
      tradesTakenToday: (await getTodaysTrades(userId)).length,
      maxTradesPerDay: profile?.maxTradesPerDay ?? 5,
      consecutiveLosses: 0,
      maxConsecutiveLosses: profile?.maxConsecutiveLosses ?? 3,
      realizedPnlTodayPercent: 0,
      maxDailyLossPercent: Number(profile?.maxDailyLoss ?? 3),
      minutesSinceLastLoss: null,
    });

    let aiSection = "";
    const aiAnalysis = await analyzeTradeSetup(
      userId,
      [
        `Symbol: ${parsed.symbol}`,
        `Direction: ${parsed.direction}`,
        `Entry: ${parsed.entry}, SL: ${parsed.stopLoss}, TP: ${parsed.takeProfit ?? "not provided"}`,
        `Setup: ${parsed.setupName ?? "not specified"}`,
        `Session: ${parsed.session ?? "not specified"}`,
        `Timeframe: ${parsed.timeframe ?? "not specified"}`,
      ].join("\n"),
    );
    if (aiAnalysis.ok) {
      aiSection = `\n\n🤖 *AI tahlil*\nBias: ${aiAnalysis.data.market_bias}\nSetup: ${aiAnalysis.data.setup_type}\nQuality score: ${aiAnalysis.data.setup_quality_score}/100 (${aiAnalysis.data.confidence})\n${aiAnalysis.data.warnings.length ? "⚠️ " + aiAnalysis.data.warnings.join("; ") : ""}\n${aiAnalysis.data.missing_information.length ? "Yetishmayapti: " + aiAnalysis.data.missing_information.join(", ") : ""}`;
    } else {
      aiSection = `\n\n(${aiAnalysis.error})`;
    }

    await sendTelegramMessage(
      chatId,
      [
        `✅ *Trade rejalashtirildi* — #${trade.id}`,
        `${trade.symbol} ${trade.direction} @ ${trade.entryPrice}`,
        `SL: ${trade.stopLoss} | TP: ${trade.takeProfit ?? "—"}`,
        `Risk: ${fmtNum(risk.riskAmount)} (${riskPercent}%) | Position size: ${fmtNum(risk.suggestedPositionSize, 4)}`,
        risk.plannedRR ? `Planned RR: ${risk.plannedRR}` : null,
        guardrails.length ? `\n⚠️ *Guardrail ogohlantirishlar:*\n${guardrails.map((g) => "- " + g.message).join("\n")}` : null,
        aiSection,
      ]
        .filter(Boolean)
        .join("\n"),
      "Markdown",
    );
    void openTrades;
  } catch (err) {
    await sendTelegramMessage(chatId, err instanceof RiskCalculationError ? `Xato: ${err.message}` : String(err));
  }
}

async function handleOpen(chatId: number, userId: number, text: string) {
  const idMatch = text.match(/(\d+)/);
  const planned = await getOpenAndPlannedTrades(userId);
  const target = idMatch ? planned.find((t) => t.id === Number(idMatch[1])) : planned.find((t) => t.status === "PLANNED");

  if (!target) {
    await sendTelegramMessage(chatId, "Ochish uchun PLANNED holatidagi trade topilmadi. Avval /trade orqali reja yarating.");
    return;
  }

  const { db: database } = await import("@/db");
  const { trades } = await import("@/db/schema");
  const { eq: eqOp } = await import("drizzle-orm");
  await database.update(trades).set({ status: "OPEN" }).where(eqOp(trades.id, target.id));

  await sendTelegramMessage(chatId, `▶️ Trade #${target.id} (${target.symbol}) OPEN holatiga o'tkazildi.`);
}

async function handleClose(chatId: number, userId: number, text: string) {
  const idMatch = text.match(/trade_id\s*=\s*(\d+)/i) ?? text.match(/#?(\d+)/);
  const exitMatch = text.match(/exit\s*=\s*([0-9]+\.?[0-9]*)/i);

  if (!idMatch || !exitMatch) {
    await sendTelegramMessage(chatId, "Format: /close trade_id=123 exit=3350");
    return;
  }

  const tradeId = Number(idMatch[1]);
  const exitPrice = Number(exitMatch[1]);

  const closed = await closeTrade({ tradeId, actualExit: exitPrice });

  const review = await reviewJournalQuestion(
    userId,
    "Ushbu yopilgan trade uchun TRADE REVIEW tuzib ber (rejalashtirilgan vs amalda, setup validligi, execution, hissiyot, risk, xato, dars, takrorlanishi kerakmi).",
    JSON.stringify(closed, null, 2),
  );

  if (review.ok) {
    await saveTradeReview(tradeId, { plannedVsActual: review.data, aiGenerated: true });
  }

  await sendTelegramMessage(
    chatId,
    [
      `🔒 *Trade #${closed.id} yopildi* — ${closed.symbol}`,
      `Natija: ${closed.result} | PnL: ${fmtNum(closed.pnl)} (${fmtPercent(closed.pnlPercent)})`,
      "",
      review.ok ? `📝 *TRADE REVIEW*\n${review.data}` : `(${review.error})`,
    ].join("\n"),
    "Markdown",
  );
}

async function handleJournal(chatId: number, userId: number) {
  const trades = await getTradesForUser(userId, 10);
  if (trades.length === 0) {
    await sendTelegramMessage(chatId, "Jurnal bo'sh. /trade orqali birinchi trade'ni qo'shing.");
    return;
  }
  const lines = trades.map(
    (t) =>
      `#${t.id} ${t.symbol} ${t.direction} [${t.status}${t.result && t.result !== "PENDING" ? "/" + t.result : ""}] entry ${t.entryPrice} pnl ${t.pnl ?? "—"}`,
  );
  await sendTelegramMessage(chatId, `📓 *So'nggi tradelar*\n${lines.join("\n")}`, "Markdown");
}

async function handleStats(chatId: number, userId: number, _period: string) {
  const stats = await getStatisticsForUser(userId);
  await sendTelegramMessage(
    chatId,
    [
      `📊 *Statistika (barcha vaqt)*`,
      `Jami trade: ${stats.totalTrades} | Yopilgan: ${stats.wins + stats.losses + stats.breakeven}`,
      `Win rate: ${fmtPercent(stats.winRate)} (${stats.wins}W / ${stats.losses}L / ${stats.breakeven}BE)`,
      `Expectancy: ${fmtNum(stats.expectancy)} | Profit factor: ${stats.profitFactor ?? "—"}`,
      `Net PnL: ${fmtNum(stats.netPnl)} | Max drawdown: ${fmtNum(stats.maxDrawdown)}`,
      `Joriy streak: ${stats.currentStreak.type} x${stats.currentStreak.count}`,
      `Eng yaxshi setup: ${stats.bestSetup ?? "—"} | Eng yomon: ${stats.worstSetup ?? "—"}`,
      `Eng yaxshi session: ${stats.bestSession ?? "—"}`,
    ].join("\n"),
    "Markdown",
  );
  void _period;
}

async function handleReview(chatId: number, userId: number) {
  const trades = await getTodaysTrades(userId);
  if (trades.length === 0) {
    await sendTelegramMessage(chatId, "Bugun hali trade qilinmagan.");
    return;
  }
  const evidence = trades
    .map((t) => `#${t.id} ${t.symbol} ${t.direction} status=${t.status} result=${t.result} pnl=${t.pnl} mistakes=${(t.mistakes ?? []).join(",")}`)
    .join("\n");

  const ai = await reviewJournalQuestion(userId, "Bugungi tradinglarimni tahlil qilib ber.", evidence);
  await sendTelegramMessage(chatId, ai.ok ? ai.data : `${ai.error}\n\nMa'lumot:\n${evidence}`, "Markdown");
}

async function handleMistakes(chatId: number, userId: number) {
  const top = await getTopMistakesForUser(userId);
  if (top.length === 0) {
    await sendTelegramMessage(chatId, "Hozircha xatolar qayd etilmagan.");
    return;
  }
  const lines = top.map((m) => `- ${m.name}: ${m.occurrences} marta (jami zarar ~${fmtNum(m.totalCost)})`);
  await sendTelegramMessage(chatId, `⚠️ *Eng ko'p uchraydigan xatolar*\n${lines.join("\n")}`, "Markdown");
}

async function handlePlan(chatId: number, userId: number, body: string) {
  if (!body) {
    const latest = await getLatestDailyPlan(userId);
    if (latest) {
      await sendTelegramMessage(
        chatId,
        [
          `📅 *Oxirgi kunlik reja (${latest.planDate})*`,
          `PRIMARY: ${latest.primaryScenario}`,
          `ALTERNATIVE: ${latest.alternativeScenario}`,
          `INVALIDATION: ${latest.invalidation}`,
          `NO-TRADE: ${latest.noTradeCondition}`,
        ].join("\n"),
        "Markdown",
      );
    } else {
      await sendTelegramMessage(
        chatId,
        "Reja yo'q. Format: /plan session=London symbols=XAUUSD,EURUSD bias=bullish levels=... liquidity=...",
      );
    }
    return;
  }

  const get = (key: string) => body.match(new RegExp(`${key}\\s*=\\s*([^\\n]+?)(?=\\s+\\w+=|$)`, "i"))?.[1]?.trim();
  const session = sessionEnumFromText(get("session"));
  const symbols = (get("symbols") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  const result = await createDailyPlan({
    userId,
    planDate: todayISO(),
    session,
    symbols: symbols.length ? symbols : ["XAUUSD"],
    htfBias: get("bias"),
    keyLevels: get("levels"),
    liquidity: get("liquidity"),
  });

  await sendTelegramMessage(
    chatId,
    [
      `📅 *Kunlik reja tayyor*`,
      `PRIMARY SCENARIO: ${result.plan.primaryScenario}`,
      `ALTERNATIVE SCENARIO: ${result.plan.alternativeScenario}`,
      `INVALIDATION: ${result.plan.invalidation}`,
      `NO-TRADE CONDITION: ${result.plan.noTradeCondition}`,
      !result.aiOk ? `\n(${result.aiError})` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    "Markdown",
  );
}

async function handleWeekly(chatId: number, userId: number) {
  const weekStart = startOfWeekISO();
  const weekEnd = endOfWeekISO();
  const review = await createWeeklyReview(userId, weekStart, weekEnd);
  const summary = review.summary as { ai: { performance_summary: string; next_week_focus: string[]; actionable_rules: string[] } | null; aiError: string | null };

  if (summary.ai) {
    await sendTelegramMessage(
      chatId,
      [
        `📆 *Haftalik review (${weekStart} — ${weekEnd})*`,
        summary.ai.performance_summary,
        `\nKeyingi hafta fokus:\n${summary.ai.next_week_focus.map((f) => "- " + f).join("\n")}`,
        `\nQoidalar:\n${summary.ai.actionable_rules.map((r) => "- " + r).join("\n")}`,
      ].join("\n"),
      "Markdown",
    );
  } else {
    await sendTelegramMessage(chatId, `Statistik ma'lumot saqlandi, lekin AI sharh mavjud emas: ${summary.aiError}`);
  }
}

async function handleMonthly(chatId: number, userId: number) {
  const stats = await getStatisticsForUser(userId, { from: new Date(startOfMonthISO()), to: new Date(endOfMonthISO()) });
  await sendTelegramMessage(
    chatId,
    [
      `🗓 *Oylik statistika*`,
      `Jami trade: ${stats.totalTrades}`,
      `Win rate: ${fmtPercent(stats.winRate)}`,
      `Net PnL: ${fmtNum(stats.netPnl)}`,
      `Expectancy: ${fmtNum(stats.expectancy)}`,
      `Eng yaxshi setup: ${stats.bestSetup ?? "—"}`,
    ].join("\n"),
    "Markdown",
  );
}

async function handleMemory(chatId: number, userId: number) {
  const mem = await listMemories(userId);
  if (mem.length === 0) {
    await sendTelegramMessage(chatId, "Hozircha saqlangan xotira yo'q.");
    return;
  }
  const lines = mem.slice(0, 15).map((m) => `- [${m.type}] ${m.content} (importance ${m.importance})`);
  await sendTelegramMessage(chatId, `🧠 *Xotiralar*\n${lines.join("\n")}`, "Markdown");
}

async function handleLearn(chatId: number, userId: number, body: string) {
  if (!body) {
    await sendTelegramMessage(chatId, "Format: /learn London sessiyasida MSS tasdiqlanmaguncha kirmayman.");
    return;
  }
  const result = await createMemory({
    userId,
    type: "TRADING_RULE",
    content: body,
    importance: 8,
    confidence: 0.9,
    source: "user_explicit",
  });
  await sendTelegramMessage(
    chatId,
    result.skipped ? "Bu juda kichik ahamiyatga ega deb topildi, saqlanmadi." : "✅ Qoida xotiraga saqlandi.",
  );
}

async function handleNaturalLanguage(chatId: number, userId: number, text: string, profile: Awaited<ReturnType<typeof getProfile>>) {
  const parsedTrade = parseTradeMessage(text);
  if (parsedTrade.symbol && parsedTrade.direction && parsedTrade.entry !== undefined && parsedTrade.stopLoss !== undefined) {
    await handleTradeCommand(chatId, userId, text, profile);
    return;
  }

  const memories = await retrieveRelevantMemories(userId, text, 6);
  const recentTrades = await getTradesForUser(userId, 15);
  const evidence = [
    `Relevant memories:\n${memories.map((m) => `- [${m.type}] ${m.content}`).join("\n") || "none"}`,
    `Recent trades:\n${recentTrades.map((t) => `#${t.id} ${t.symbol} ${t.direction} result=${t.result} pnl=${t.pnl} mistakes=${(t.mistakes ?? []).join(",")}`).join("\n") || "none"}`,
  ].join("\n\n");

  const looksLikeReviewQuestion = /xato|nega|stop|review|tahlil|nima uchun|revenge|overtrad/i.test(text);
  const ai = looksLikeReviewQuestion
    ? await reviewJournalQuestion(userId, text, evidence)
    : await coachChat(userId, text, evidence);

  const responseText = ai.ok ? ai.data : ai.error;
  await sendTelegramMessage(chatId, responseText, "Markdown");
  await logConversation(userId, "assistant", responseText);
}

async function handlePhoto(userId: number, chatId: number, photos: { file_id: string }[], caption?: string) {
  const largest = photos[photos.length - 1];
  const fileUrl = await getFileUrl(largest.file_id);
  if (!fileUrl) {
    await sendTelegramMessage(chatId, "Rasmni olishda xatolik (Telegram bot token sozlanmagan bo'lishi mumkin).");
    return;
  }

  const [screenshot] = await db
    .insert(tradeScreenshots)
    .values({ userId, url: fileUrl })
    .returning();

  const analysis = await analyzeChartImage(userId, fileUrl);
  if (!analysis.ok) {
    await sendTelegramMessage(chatId, analysis.error);
    return;
  }

  await db.update(tradeScreenshots).set({ aiAnalysis: analysis.data }).where(eq(tradeScreenshots.id, screenshot.id));

  await sendTelegramMessage(
    chatId,
    [
      `🖼 *Chart tahlili*`,
      `Ko'rinadigan struktura: ${analysis.data.visible_structure}`,
      `Ehtimoliy liquidity: ${analysis.data.possible_liquidity_areas.join(", ") || "—"}`,
      `Ehtimoliy MSS: ${analysis.data.possible_mss}`,
      `Ehtimoliy FVG: ${analysis.data.possible_fvg}`,
      `Ehtimoliy Order Block: ${analysis.data.possible_order_block}`,
      `Noaniqlik: ${analysis.data.uncertainty}`,
      `Yetishmayotgan kontekst: ${analysis.data.missing_context.join(", ") || "—"}`,
      `\n📚 ${analysis.data.educational_analysis}`,
      caption ? `\n(Izoh: ${caption})` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    "Markdown",
  );
}
