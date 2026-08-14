// ============================================================================
// Lightweight natural-language trade extraction for Telegram free-text
// messages (no LLM call needed for this deterministic parsing step).
// Example: "XAUUSD buy 3342 sl 3337 tp 3357 MSS + FVG"
// ============================================================================

export interface ParsedTrade {
  symbol?: string;
  direction?: "BUY" | "SELL";
  entry?: number;
  stopLoss?: number;
  takeProfit?: number;
  setupName?: string;
  session?: "ASIA" | "LONDON" | "NEW_YORK" | "LONDON_NY_OVERLAP" | "OTHER";
  timeframe?: string;
  missing: string[];
}

const KNOWN_SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "GBPJPY", "USDCHF", "AUDUSD", "NZDUSD", "USDCAD", "BTCUSD", "ETHUSD"];

export function parseTradeMessage(raw: string): ParsedTrade {
  const text = raw.trim();
  const upper = text.toUpperCase();
  const result: ParsedTrade = { missing: [] };

  const symbolMatch = KNOWN_SYMBOLS.find((s) => upper.includes(s)) ?? upper.match(/\b[A-Z]{6}\b/)?.[0];
  if (symbolMatch) result.symbol = symbolMatch;

  if (/\bBUY\b|\bLONG\b/.test(upper)) result.direction = "BUY";
  else if (/\bSELL\b|\bSHORT\b/.test(upper)) result.direction = "SELL";

  const entryMatch = upper.match(/\bENTRY[:\s]+([0-9]+\.?[0-9]*)/) ?? upper.match(/\b(BUY|SELL|LONG|SHORT)\s+([0-9]+\.?[0-9]*)/);
  if (entryMatch) {
    const value = entryMatch.length === 3 ? entryMatch[2] : entryMatch[1];
    result.entry = parseFloat(value);
  }

  const slMatch = upper.match(/\bSL[:\s]+([0-9]+\.?[0-9]*)/) ?? upper.match(/\bSTOP\s*LOSS[:\s]+([0-9]+\.?[0-9]*)/);
  if (slMatch) result.stopLoss = parseFloat(slMatch[1]);

  const tpMatch = upper.match(/\bTP[:\s]+([0-9]+\.?[0-9]*)/) ?? upper.match(/\bTAKE\s*PROFIT[:\s]+([0-9]+\.?[0-9]*)/);
  if (tpMatch) result.takeProfit = parseFloat(tpMatch[1]);

  const setupMatch = upper.match(/\b(MSS\s*\+?\s*FVG|MSS|CHOCH|BOS|ORDER\s*BLOCK|OB|FVG|BREAKER|PO3|SMT)\b/);
  if (setupMatch) result.setupName = setupMatch[1].replace(/\s+/g, " ").trim();

  if (/LONDON/.test(upper)) result.session = "LONDON";
  else if (/NEW\s*YORK|\bNY\b/.test(upper)) result.session = "NEW_YORK";
  else if (/ASIA/.test(upper)) result.session = "ASIA";
  else if (/OVERLAP/.test(upper)) result.session = "LONDON_NY_OVERLAP";

  const tfMatch = upper.match(/\bTF[:\s]+(M1|M5|M15|M30|H1|H4|D1|W1)\b/) ?? upper.match(/\b(M1|M5|M15|M30|H1|H4|D1|W1)\b/);
  if (tfMatch) result.timeframe = tfMatch[1] ?? tfMatch[0];

  if (!result.symbol) result.missing.push("symbol");
  if (!result.direction) result.missing.push("direction (BUY/SELL)");
  if (result.entry === undefined) result.missing.push("entry price");
  if (result.stopLoss === undefined) result.missing.push("stop loss");

  return result;
}

export interface ParsedRiskCommand {
  balance?: number;
  riskPercent?: number;
  entry?: number;
  stopLoss?: number;
  takeProfit?: number;
  symbol?: string;
  missing: string[];
}

export function parseRiskMessage(raw: string): ParsedRiskCommand {
  const text = raw.replace(/\n/g, " ");
  const get = (key: string) => {
    const m = text.match(new RegExp(`${key}\\s*[:=]\\s*([0-9]+\\.?[0-9]*)`, "i"));
    return m ? parseFloat(m[1]) : undefined;
  };
  const symbolMatch = text.match(/symbol\s*[:=]\s*([A-Za-z]+)/i);

  const result: ParsedRiskCommand = {
    balance: get("balance"),
    riskPercent: get("risk"),
    entry: get("entry"),
    stopLoss: get("sl") ?? get("stop"),
    takeProfit: get("tp") ?? get("target"),
    symbol: symbolMatch ? symbolMatch[1].toUpperCase() : undefined,
    missing: [],
  };

  if (result.balance === undefined) result.missing.push("balance");
  if (result.riskPercent === undefined) result.missing.push("risk");
  if (result.entry === undefined) result.missing.push("entry");
  if (result.stopLoss === undefined) result.missing.push("sl");

  return result;
}
