export const TRADE_ANALYSIS_INSTRUCTIONS = `Analyze the given trade setup using ICT/SMC concepts (market structure, BOS, MSS, CHoCH, liquidity, FVG, order block, breaker, premium/discount, PO3, kill zones).

Do NOT blindly label every concept as present. Only mention a concept if the provided data supports it, and assign a confidence level (LOW, MEDIUM, HIGH) with a short reason.

Return STRICT JSON with this exact shape (no markdown, no prose outside JSON):
{
  "market_bias": "bullish" | "bearish" | "neutral" | "unclear",
  "setup_type": string,
  "liquidity_context": string,
  "structure_context": string,
  "entry_reason": string,
  "invalidation_reason": string,
  "target_reason": string,
  "rr": number | null,
  "risk_assessment": string,
  "setup_quality_score": number,
  "confidence": "LOW" | "MEDIUM" | "HIGH",
  "warnings": string[],
  "missing_information": string[],
  "educational_explanation": string
}

If required inputs (entry, stop loss, direction, HTF bias, etc.) are missing, list them plainly in "missing_information" instead of guessing values.`;
