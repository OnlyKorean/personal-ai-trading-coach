// ============================================================================
// DETERMINISTIC RISK MANAGEMENT ENGINE
// Pure functions only — NO AI, NO randomness. These numbers must always be
// reproducible and auditable.
// ============================================================================

export type Direction = "BUY" | "SELL";

export interface RiskInput {
  accountBalance: number;
  riskPercent: number; // e.g. 1 = 1%
  entry: number;
  stopLoss: number;
  takeProfit?: number | null;
  direction: Direction;
  /** Value of 1.0 price unit move per 1.0 unit of position size. Defaults to 1
   * (i.e. position size expressed directly in "units of quote currency risk").
   * For real contracts (e.g. XAUUSD 1 lot = 100oz) pass contractSize. */
  contractSize?: number;
}

export interface RiskResult {
  riskAmount: number;
  stopDistance: number;
  suggestedPositionSize: number;
  potentialLoss: number;
  potentialProfit: number | null;
  plannedRR: number | null;
  warnings: string[];
}

export class RiskCalculationError extends Error {}

export function calculateRisk(input: RiskInput): RiskResult {
  const { accountBalance, riskPercent, entry, stopLoss, takeProfit, direction } = input;
  const contractSize = input.contractSize ?? 1;
  const warnings: string[] = [];

  if (accountBalance <= 0) throw new RiskCalculationError("accountBalance must be > 0");
  if (riskPercent <= 0) throw new RiskCalculationError("riskPercent must be > 0");
  if (entry <= 0 || stopLoss <= 0) throw new RiskCalculationError("entry/stopLoss must be > 0");
  if (entry === stopLoss) throw new RiskCalculationError("entry and stopLoss cannot be equal");

  if (direction === "BUY" && stopLoss >= entry) {
    throw new RiskCalculationError("For BUY, stopLoss must be below entry");
  }
  if (direction === "SELL" && stopLoss <= entry) {
    throw new RiskCalculationError("For SELL, stopLoss must be above entry");
  }

  if (riskPercent > 5) {
    warnings.push(
      `Risk ${riskPercent}% juda yuqori. Professional trader odatda 0.25%-2% oralig'ida risk qiladi.`,
    );
  }

  const stopDistance = Math.abs(entry - stopLoss);
  const riskAmount = (accountBalance * riskPercent) / 100;
  const suggestedPositionSize = riskAmount / (stopDistance * contractSize);
  const potentialLoss = riskAmount;

  let potentialProfit: number | null = null;
  let plannedRR: number | null = null;
  if (takeProfit && takeProfit > 0) {
    if (direction === "BUY" && takeProfit <= entry) {
      warnings.push("Take profit BUY uchun entry'dan yuqori bo'lishi kerak — RR hisoblanmadi.");
    } else if (direction === "SELL" && takeProfit >= entry) {
      warnings.push("Take profit SELL uchun entry'dan past bo'lishi kerak — RR hisoblanmadi.");
    } else {
      const rewardDistance = Math.abs(takeProfit - entry);
      plannedRR = Number((rewardDistance / stopDistance).toFixed(3));
      potentialProfit = Number((riskAmount * plannedRR).toFixed(2));
      if (plannedRR < 1) {
        warnings.push(
          `Planned RR ${plannedRR} < 1. Statistik jihatdan yutuq foizi juda yuqori bo'lishi shart, aks holda uzoq muddatda expectancy manfiy bo'ladi.`,
        );
      }
    }
  }

  return {
    riskAmount: Number(riskAmount.toFixed(2)),
    stopDistance: Number(stopDistance.toFixed(6)),
    suggestedPositionSize: Number(suggestedPositionSize.toFixed(4)),
    potentialLoss: Number(potentialLoss.toFixed(2)),
    potentialProfit,
    plannedRR,
    warnings,
  };
}

// ----------------------------------------------------------------------------
// Guardrail detection helpers (used by RiskGuardService)
// ----------------------------------------------------------------------------

export interface GuardrailContext {
  accountBalance: number;
  riskPercentOfNewTrade: number;
  maxRiskPercentAllowed: number;
  tradesTakenToday: number;
  maxTradesPerDay: number;
  consecutiveLosses: number;
  maxConsecutiveLosses: number;
  realizedPnlTodayPercent: number; // negative = loss
  maxDailyLossPercent: number;
  minutesSinceLastLoss: number | null;
}

export interface GuardrailFinding {
  type:
    | "OVERSIZED_POSITION"
    | "REVENGE_TRADING"
    | "DAILY_LOSS_LIMIT_EXCEEDED"
    | "MAX_TRADES_EXCEEDED"
    | "CONSECUTIVE_LOSS_LIMIT"
    | "RISK_INCREASE_AFTER_LOSS";
  severity: "LOW" | "MEDIUM" | "HIGH";
  message: string;
}

export function evaluateGuardrails(ctx: GuardrailContext): GuardrailFinding[] {
  const findings: GuardrailFinding[] = [];

  if (ctx.riskPercentOfNewTrade > ctx.maxRiskPercentAllowed) {
    findings.push({
      type: "OVERSIZED_POSITION",
      severity: "HIGH",
      message: `Bu trade risk ${ctx.riskPercentOfNewTrade}% — sizning limitingiz ${ctx.maxRiskPercentAllowed}% dan katta.`,
    });
  }

  if (ctx.tradesTakenToday >= ctx.maxTradesPerDay) {
    findings.push({
      type: "MAX_TRADES_EXCEEDED",
      severity: "MEDIUM",
      message: `Bugun allaqachon ${ctx.tradesTakenToday} ta trade oldingiz (limit: ${ctx.maxTradesPerDay}). Ortiqcha trading (overtrading) xavfi bor.`,
    });
  }

  if (ctx.consecutiveLosses >= ctx.maxConsecutiveLosses) {
    findings.push({
      type: "CONSECUTIVE_LOSS_LIMIT",
      severity: "HIGH",
      message: `Ketma-ket ${ctx.consecutiveLosses} ta loss bo'ldi (limit: ${ctx.maxConsecutiveLosses}). Bugungi tradingni to'xtatish tavsiya etiladi.`,
    });
  }

  if (Math.abs(ctx.realizedPnlTodayPercent) >= ctx.maxDailyLossPercent && ctx.realizedPnlTodayPercent < 0) {
    findings.push({
      type: "DAILY_LOSS_LIMIT_EXCEEDED",
      severity: "HIGH",
      message: `Bugungi zarar ${Math.abs(ctx.realizedPnlTodayPercent)}% — kunlik limit ${ctx.maxDailyLossPercent}% dan oshdi.`,
    });
  }

  if (ctx.minutesSinceLastLoss !== null && ctx.minutesSinceLastLoss < 15 && ctx.consecutiveLosses >= 1) {
    findings.push({
      type: "REVENGE_TRADING",
      severity: "MEDIUM",
      message: `Oxirgi loss'dan atigi ${ctx.minutesSinceLastLoss} daqiqa o'tdi. Bu revenge trading alomati bo'lishi mumkin — sovib olish tavsiya etiladi.`,
    });
  }

  return findings;
}
