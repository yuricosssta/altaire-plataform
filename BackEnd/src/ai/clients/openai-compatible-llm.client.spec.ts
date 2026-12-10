import { ConfigService } from '@nestjs/config';
import {
  LlmNotConfiguredError,
  LlmProviderError,
  LlmTimeoutError,
} from '../errors/llm.errors';
import { OpenAiCompatibleLlmClient } from './openai-compatible-llm.client';

const mockCreateCompletion = jest.fn();
const mockOpenAiConstructor = jest.fn().mockImplementation(() => ({
  chat: {
    completions: {
      create: mockCreateCompletion,
    },
  },
}));

jest.mock('openai', () => {
  class MockAPIConnectionTimeoutError extends Error {
    constructor(message = 'Request timed out.') {
      super(message);
      this.name = 'APIConnectionTimeoutError';
    }
  }
  const ctor = function (...args: unknown[]) {
    return mockOpenAiConstructor(...args);
  };
  return {
    __esModule: true,
    default: ctor,
    APIConnectionTimeoutError: MockAPIConnectionTimeoutError,
  };
});

function createClientWithEnv(env: Record<string, string | undefined>) {
  const mockConfig = {
    get: jest.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new OpenAiCompatibleLlmClient(mockConfig);
}

describe('OpenAiCompatibleLlmClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses OpenRouter gateway with Zero Data Retention (data_collection: deny) and strict system/user separation', async () => {
    mockCreateCompletion.mockResolvedValue({
      model: 'openai/gpt-4o-mini',
      choices: [{ message: { content: '{"ok":true}' } }],
      usage: { prompt_tokens: 100, completion_tokens: 25, total_tokens: 125 },
    });

    const client = createClientWithEnv({
      LLM_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'sk-or-test-key',
      FRONTEND_URL: 'https://altaire.example.com',
      LLM_REQUEST_TIMEOUT_MS: '25000',
    });

    const result = await client.completeJson({
      systemPrompt: 'INSTRUCAO SECRETA DA ALTAIRE',
      userPrompt: 'Dados da empresa cliente',
      temperature: 0.3,
      maxTokens: 1500,
    });

    expect(mockOpenAiConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'sk-or-test-key',
        baseURL: 'https://openrouter.ai/api/v1',
        timeout: 25000,
        defaultHeaders: expect.objectContaining({
          'HTTP-Referer': 'https://altaire.example.com',
          'X-Title': 'Legion Altaire',
        }),
      }),
    );

    expect(mockCreateCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'openai/gpt-4o-mini',
        response_format: { type: 'json_object' },
        temperature: 0.3,
        max_tokens: 1500,
        provider: { data_collection: 'deny' },
        messages: [
          { role: 'system', content: 'INSTRUCAO SECRETA DA ALTAIRE' },
          { role: 'user', content: 'Dados da empresa cliente' },
        ],
      }),
    );

    expect(result.provider).toBe('openrouter');
    expect(result.totalTokens).toBe(125);
  });

  it('supports switching to OpenAI direct via env without OpenRouter provider options', async () => {
    mockCreateCompletion.mockResolvedValue({
      model: 'gpt-4o-mini',
      choices: [{ message: { content: '{"ok":true}' } }],
    });

    const client = createClientWithEnv({
      LLM_PROVIDER: 'openai',
      OPENAI_API_KEY: 'sk-openai-test-key',
    });

    const result = await client.completeJson({
      systemPrompt: 'Prompt secreto',
      userPrompt: 'Contexto',
    });

    expect(mockOpenAiConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'sk-openai-test-key',
      }),
    );
    const payload = mockCreateCompletion.mock.calls[0][0];
    expect(payload.provider).toBeUndefined();
    expect(result.provider).toBe('openai');
  });

  it('throws LlmNotConfiguredError when API key is missing', async () => {
    const prevKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    try {
      const client = createClientWithEnv({ LLM_PROVIDER: 'openrouter' });
      await expect(
        client.completeJson({ systemPrompt: 's', userPrompt: 'u' }),
      ).rejects.toThrow(LlmNotConfiguredError);
    } finally {
      if (prevKey !== undefined) process.env.OPENROUTER_API_KEY = prevKey;
    }
  });

  it('maps timeout to LlmTimeoutError and sanitizes unexpected provider errors without leaking secrets', async () => {
    const client = createClientWithEnv({
      LLM_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'sk-or-secret-value',
    });

    const timeoutErr = new Error('Request timed out.');
    timeoutErr.name = 'APIConnectionTimeoutError';
    mockCreateCompletion.mockRejectedValueOnce(timeoutErr);

    await expect(
      client.completeJson({
        systemPrompt: 'TOP_SECRET_PROMPT',
        userPrompt: 'USER',
      }),
    ).rejects.toThrow(LlmTimeoutError);

    mockCreateCompletion.mockRejectedValueOnce(
      new Error(
        'Upstream failed with sk-or-secret-value and TOP_SECRET_PROMPT',
      ),
    );

    try {
      await client.completeJson({
        systemPrompt: 'TOP_SECRET_PROMPT',
        userPrompt: 'USER',
      });
      fail('Expected LlmProviderError');
    } catch (err) {
      expect(err).toBeInstanceOf(LlmProviderError);
      expect((err as Error).message).not.toContain('sk-or-secret-value');
      expect((err as Error).message).not.toContain('TOP_SECRET_PROMPT');
    }
  });
});
