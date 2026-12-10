import { Module } from '@nestjs/common';
import { AgentConfigModule } from '../agent-config/agent-config.module';
import { OpenAiCompatibleLlmClient } from './clients/openai-compatible-llm.client';
import { LlmClientPort } from './ports/llm-client.port';
import { AgentLlmExecutorService } from './services/agent-llm-executor.service';

@Module({
  imports: [AgentConfigModule],
  providers: [
    AgentLlmExecutorService,
    {
      provide: LlmClientPort,
      useClass: OpenAiCompatibleLlmClient,
    },
  ],
  exports: [AgentLlmExecutorService, LlmClientPort],
})
export class AiModule {}
