export type LlmErrorCode =
  | 'LLM_NOT_CONFIGURED'
  | 'LLM_TIMEOUT'
  | 'LLM_PROVIDER_ERROR'
  | 'LLM_SCHEMA_INVALID';

export class LlmClientError extends Error {
  constructor(
    public readonly errorCode: LlmErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LlmClientError';
  }
}

export class LlmNotConfiguredError extends LlmClientError {
  constructor(message = 'Provedor de IA não configurado no ambiente.') {
    super('LLM_NOT_CONFIGURED', message);
    this.name = 'LlmNotConfiguredError';
  }
}

export class LlmTimeoutError extends LlmClientError {
  constructor(message = 'Tempo limite excedido na chamada ao provedor de IA.') {
    super('LLM_TIMEOUT', message);
    this.name = 'LlmTimeoutError';
  }
}

export class LlmProviderError extends LlmClientError {
  constructor(message = 'Falha na comunicação com o provedor de IA.') {
    super('LLM_PROVIDER_ERROR', message);
    this.name = 'LlmProviderError';
  }
}

export class LlmSchemaValidationError extends LlmClientError {
  constructor(message = 'Resposta do modelo fora do contrato esperado.') {
    super('LLM_SCHEMA_INVALID', message);
    this.name = 'LlmSchemaValidationError';
  }
}
