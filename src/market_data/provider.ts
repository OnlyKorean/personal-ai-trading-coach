// ============================================================================
// MARKET DATA PROVIDER ABSTRACTION
// No vendor is hard-coded. Until a real provider is configured, all methods
// return an explicit "not configured" result — the system NEVER fabricates
// prices, candles, or news.
// ============================================================================

export interface Quote {
  symbol: string;
  price: number;
  timestamp: string;
}

export interface NewsItem {
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  impact: "LOW" | "MEDIUM" | "HIGH";
}

export interface MarketDataProvider {
  readonly name: string;
  isConfigured(): boolean;
  getQuote(symbol: string): Promise<Quote | null>;
  getUpcomingNews(symbol: string): Promise<NewsItem[]>;
}

export const LIVE_DATA_NOT_CONFIGURED_MESSAGE = "LIVE MARKET DATA NOT CONFIGURED";

class NullMarketDataProvider implements MarketDataProvider {
  readonly name = "none";
  isConfigured(): boolean {
    return Boolean(process.env.MARKET_DATA_API_KEY);
  }
  async getQuote(): Promise<Quote | null> {
    if (!this.isConfigured()) return null;
    // A real provider integration would go here. Intentionally left
    // unimplemented until a vendor is chosen — never fabricate a price.
    return null;
  }
  async getUpcomingNews(): Promise<NewsItem[]> {
    return [];
  }
}

let singleton: MarketDataProvider | null = null;
export function getMarketDataProvider(): MarketDataProvider {
  if (!singleton) singleton = new NullMarketDataProvider();
  return singleton;
}
