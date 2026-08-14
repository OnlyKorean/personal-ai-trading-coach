// ============================================================================
// AI PROVIDER ABSTRACTION
// Keep all provider-specific logic isolated here so OpenAI can be swapped for
// Anthropic / Gemini / local models without touching business logic.
// ============================================================================

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  /** When set, the provider must return valid JSON matching this intent. */
  jsonMode?: boolean;
}

export interface CompletionResult {
  text: string;
  model: string;
  tokensUsed: number | null;
}

export interface EmbeddingResult {
  embedding: number[];
  model: string;
}

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  complete(messages: ChatMessage[], options?: CompletionOptions): Promise<CompletionResult>;
  embed(text: string): Promise<EmbeddingResult>;
  /** Vision-capable analysis of an image (base64 data URL or remote URL). */
  analyzeImage(imageUrl: string, prompt: string): Promise<CompletionResult>;
}

export class AIProviderNotConfiguredError extends Error {
  constructor(provider: string) {
    super(`${provider} is not configured. Set the required API key in .env`);
    this.name = "AIProviderNotConfiguredError";
  }
}
