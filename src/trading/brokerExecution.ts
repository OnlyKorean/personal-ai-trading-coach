// ============================================================================
// BROKER EXECUTION MODULE — EXPLICITLY DISABLED
// ============================================================================
// This module exists ONLY as a placeholder for a future, clearly-separated,
// explicitly opt-in broker integration. It is intentionally non-functional.
//
// The system MUST NOT place real trades automatically. Do not wire this
// module into any Telegram command, API route, or scheduled job.
// ============================================================================

export const BROKER_EXECUTION_ENABLED = false;

export class BrokerExecutionDisabledError extends Error {
  constructor() {
    super(
      "Broker execution is disabled by design. Trading AI Assistant does not place real trades. " +
        "This module is a placeholder for a future explicitly-enabled integration.",
    );
    this.name = "BrokerExecutionDisabledError";
  }
}

export async function placeOrder(): Promise<never> {
  throw new BrokerExecutionDisabledError();
}
