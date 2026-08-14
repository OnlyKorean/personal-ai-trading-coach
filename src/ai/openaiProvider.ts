import OpenAI from "openai";
import type {
  AIProvider,
  ChatMessage,
  CompletionOptions,
  CompletionResult,
  EmbeddingResult,
} from "./provider";
import { AIProviderNotConfiguredError } from "./provider";

const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";
const VISION_MODEL = process.env.OPENAI_VISION_MODEL || "gpt-4o-mini";
const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";

export class OpenAIProvider implements AIProvider {
  readonly name = "openai";
  private client: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!this.isConfigured()) throw new AIProviderNotConfiguredError("OpenAI");
    if (!this.client) {
      this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }
    return this.client;
  }

  isConfigured(): boolean {
    return Boolean(process.env.OPENAI_API_KEY);
  }

  async complete(messages: ChatMessage[], options: CompletionOptions = {}): Promise<CompletionResult> {
    const client = this.getClient();
    const response = await client.chat.completions.create({
      model: CHAT_MODEL,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 900,
      ...(options.jsonMode ? { response_format: { type: "json_object" as const } } : {}),
    });

    const choice = response.choices[0];
    return {
      text: choice?.message?.content ?? "",
      model: response.model,
      tokensUsed: response.usage?.total_tokens ?? null,
    };
  }

  async embed(text: string): Promise<EmbeddingResult> {
    const client = this.getClient();
    const response = await client.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text.slice(0, 8000),
    });
    return { embedding: response.data[0].embedding, model: EMBEDDING_MODEL };
  }

  async analyzeImage(imageUrl: string, prompt: string): Promise<CompletionResult> {
    const client = this.getClient();
    const response = await client.chat.completions.create({
      model: VISION_MODEL,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
      temperature: 0.2,
      max_tokens: 900,
    });
    const choice = response.choices[0];
    return {
      text: choice?.message?.content ?? "",
      model: response.model,
      tokensUsed: response.usage?.total_tokens ?? null,
    };
  }
}

let singleton: OpenAIProvider | null = null;
export function getAIProvider(): AIProvider {
  if (!singleton) singleton = new OpenAIProvider();
  return singleton;
}
