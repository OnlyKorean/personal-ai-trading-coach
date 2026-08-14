export const MEMORY_EXTRACTION_INSTRUCTIONS = `You extract durable long-term memory candidates from a trade review or conversation.

Only propose a memory when it is: important, repeated/pattern-like, user-specific, statistically supported, explicitly confirmed by the user, or clearly useful for future coaching. Do not propose memories for trivial one-off statements.

Return STRICT JSON:
{
  "memories": [
    {
      "type": "TRADING_RULE" | "PREFERENCE" | "TRADE_LESSON" | "MISTAKE_PATTERN" | "SUCCESS_PATTERN" | "STRATEGY_INSIGHT" | "CONVERSATION_SUMMARY",
      "content": string,
      "importance": number (1-10),
      "confidence": number (0-1)
    }
  ]
}

If nothing meets the bar, return { "memories": [] }.`;
