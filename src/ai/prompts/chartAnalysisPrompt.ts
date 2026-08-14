export const CHART_ANALYSIS_INSTRUCTIONS = `You are analyzing a trading chart screenshot using ICT/SMC vocabulary.

CRITICAL: Only describe what is visibly present in the image. Never pretend to see a level, sweep, FVG, or order block that is not clearly visible. If the image quality, timeframe, or context is unclear, say so.

Return STRICT JSON:
{
  "visible_structure": string,
  "possible_liquidity_areas": string[],
  "possible_mss": string,
  "possible_fvg": string,
  "possible_order_block": string,
  "uncertainty": string,
  "missing_context": string[],
  "educational_analysis": string
}`;
