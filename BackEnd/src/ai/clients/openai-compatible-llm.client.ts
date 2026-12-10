import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI, { APIConnectionTimeoutError } from 'openai';
import {
  LlmNotConfiguredError,
  LlmProviderError,
  LlmTimeoutError,
} from '../errors/llm.errors';
import {
  LlmClientPort,
  LlmJsonCompletionRequest,
  LlmJsonCompletionResponse,
  LlmProviderType,
} from '../ports/llm-client.port';

const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_OPENROUTER_MODEL = 'openai/gpt-4o-mini';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
const DEFAULT_TIMEOUT_MS = 30000;
const MIN_TIMEOUT_MS = 5000;
const MAX_TIMEOUT_MS = 55000;

@Injectable()
export class OpenAiCompatibleLlmClient extends LlmClientPort {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  private getConfigValue(key: string): string | undefined {
    const fromService = this.configService?.get<string>(key);
    const raw = fromService !== undefined ? fromService : process.env[key];
    return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
  }

  private resolveProvider(): LlmProviderType {
    const raw = (this.getConfigValue('LLM_PROVIDER') || 'openrouter')
      .trim()
      .toLowerCase();
    return raw === 'openai' ? 'openai' : 'openrouter';
  }

  private resolveTimeoutMs(): number {
    const raw = Number(this.getConfigValue('LLM_REQUEST_TIMEOUT_MS'));
    if (!Number.isFinite(raw) || raw <= 0) {
      return DEFAULT_TIMEOUT_MS;
    }
    return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.round(raw)));
  }

  private createSdkClient(provider: LlmProviderType): OpenAI {
    const apiKey =
      provider === 'openrouter'
        ? this.getConfigValue('OPENROUTER_API_KEY')
        : this.getConfigValue('OPENAI_API_KEY');

    if (!apiKey) {
      throw new LlmNotConfiguredError();
    }

    const timeout = this.resolveTimeoutMs();
    if (provider === 'openrouter') {
      const baseURL =
        this.getConfigValue('OPENROUTER_BASE_URL') ||
        DEFAULT_OPENROUTER_BASE_URL;
      const referer = this.getConfigValue('FRONTEND_URL');

      return new OpenAI({
        apiKey,
        baseURL,
        timeout,
        maxRetries: 1,
        defaultHeaders: {
          ...(referer ? { 'HTTP-Referer': referer } : {}),
          'X-Title': 'Legion Altaire',
        },
      });
    }

    return new OpenAI({
      apiKey,
      timeout,
      maxRetries: 1,
    });
  }

  async completeJson(
    request: LlmJsonCompletionRequest,
  ): Promise<LlmJsonCompletionResponse> {
    const provider = this.resolveProvider();
    const client = this.createSdkClient(provider);

    const model =
      request.model?.trim() ||
      this.getConfigValue('LLM_DEFAULT_MODEL') ||
      (provider === 'openrouter'
        ? DEFAULT_OPENROUTER_MODEL
        : DEFAULT_OPENAI_MODEL);

    const startedAt = Date.now();

    const basePayload: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming =
      {
        model,
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userPrompt },
        ],
        response_format: { type: 'json_object' },
        ...(request.temperature !== undefined
          ? { temperature: request.temperature }
          : {}),
        ...(request.maxTokens !== undefined
          ? { max_tokens: request.maxTokens }
          : {}),
      };

    // OpenRouter Zero Data Retention: impede coleta ou treino com prompts secretos e dados de marcas
    const requestBody =
      provider === 'openrouter'
        ? ({
            ...basePayload,
            provider: { data_collection: 'deny' },
          } as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming)
        : basePayload;

    try {
      const completion = await client.chat.completions.create(requestBody);
      const latencyMs = Date.now() - startedAt;
      const content = completion?.choices?.[0]?.message?.content;

      if (typeof content !== 'string' || !content.trim()) {
        throw new LlmProviderError('Resposta vazia do provedor de IA.');
      }

      return {
        content,
        provider,
        model: completion.model || model,
        promptTokens: completion.usage?.prompt_tokens,
        completionTokens: completion.usage?.completion_tokens,
        totalTokens: completion.usage?.total_tokens,
        latencyMs,
      };
    } catch (error) {
      if (
        error instanceof LlmNotConfiguredError ||
        error instanceof LlmProviderError
      ) {
        throw error;
      }

      if (
        error instanceof APIConnectionTimeoutError ||
        (error instanceof Error &&
          (error.name === 'APIConnectionTimeoutError' ||
            error.message.toLowerCase().includes('timed out')))
      ) {
        throw new LlmTimeoutError();
      }

      throw new LlmProviderError();
    }
  }
}
