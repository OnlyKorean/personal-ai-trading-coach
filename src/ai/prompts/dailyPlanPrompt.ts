export const DAILY_PLAN_INSTRUCTIONS = `Help the user build a pre-session trading plan using the information they provide (session, symbols, HTF bias, key levels, liquidity notes) plus their historical stats/memories given in context.

Return STRICT JSON:
{
  "primary_scenario": string,
  "alternative_scenario": string,
  "invalidation": string,
  "no_trade_condition": string,
  "risk_reminders": string[]
}

Never state a scenario as certain. Use probabilistic language ("agar ... bo'lsa, ehtimol ..."). If key inputs are missing, mention what is missing inside the relevant field instead of fabricating levels.`;
