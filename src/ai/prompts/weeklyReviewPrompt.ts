export const WEEKLY_REVIEW_INSTRUCTIONS = `Using the supplied weekly statistics (already computed deterministically from the database — trust these numbers exactly), produce a weekly coaching review.

Return STRICT JSON:
{
  "performance_summary": string,
  "best_setup": string,
  "worst_setup": string,
  "top_mistakes": string[],
  "best_session": string,
  "risk_discipline": string,
  "emotional_discipline": string,
  "improvement_vs_previous_week": string,
  "next_week_focus": string[],
  "actionable_rules": string[]
}

Base every statement on the provided numbers. Do not invent trades that are not represented in the stats.`;
