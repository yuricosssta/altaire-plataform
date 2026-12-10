export type LlmProviderType = 'openrouter' | 'openai';

export interface LlmJsonCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmJsonCompletionResponse {
  content: string;
  provider: LlmProviderType;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs: number;
}

export abstract class LlmClientPort {
  abstract completeJson(
    request: LlmJsonCompletionRequest,
  ): Promise<LlmJsonCompletionResponse>;
}
