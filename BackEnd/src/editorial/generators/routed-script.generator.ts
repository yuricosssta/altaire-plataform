import { Injectable } from '@nestjs/common';
import {
  adaptedScriptOutputSchema,
  scriptBlockOutputSchema,
  scriptContentOutputSchema,
  storyCardOutputSchema,
} from '../../ai/schemas/editorial-llm-outputs.zod';
import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import {
  IScriptBlock,
  IScriptContent,
} from '../schemas/models/editorial-script.interface';
import { IScriptGenerationContext, ScriptGenerator } from './script-generator';
import { StubScriptGenerator } from './stub-script.generator';

@Injectable()
export class RoutedScriptGenerator extends ScriptGenerator {
  constructor(
    private readonly executor: AgentLlmExecutorService,
    private readonly stub: StubScriptGenerator,
  ) {
    super();
  }

  generate(context: IScriptGenerationContext): Promise<IScriptContent> {
    return this.executor.executeStructured({
      agentKey: 'script_writer',
      taskDescription:
        'Gerar o pacote completo de roteiro editorial (blocos estruturados, legenda, títulos, prompts de thumbnail/imagem e campos específicos do formato e modo solicitados).',
      userContext: {
        scriptId: context.scriptId,
        projectId: context.projectId,
        format: context.format,
        mode: context.mode,
        themeTitle: context.themeTitle,
        retinaType: context.retinaType,
        niche: context.niche,
        subniche: context.subniche,
        editorialPillar: context.editorialPillar,
        strategicObjective: context.strategicObjective,
        icpPainOrObjection: context.icpPainOrObjection,
        businessMoment: context.businessMoment,
        platform: context.platform,
        briefing: context.briefing,
      },
      outputContractDescription:
        'Objeto JSON compatível com IScriptContent contendo blocks ([{order, type, title?, content, visualDirection?, timeRange?}]), caption, titles, thumbnailPrompts, captionOutdoorHook, captionBody, captionCta, scriptBlocks, carouselSlides/storyPeriods conforme o formato.',
      outputSchema: scriptContentOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: () => this.stub.generate(context),
    });
  }

  regenerateBlock(
    block: IScriptBlock,
    context?: string,
  ): Promise<IScriptBlock> {
    return this.executor.executeStructured({
      agentKey: 'script_writer',
      taskDescription:
        'Reescrever e aprimorar um bloco individual de roteiro mantendo ordem, tipo e coerência com a orientação adicional.',
      userContext: {
        block,
        additionalContext: context ?? '',
      },
      outputContractDescription:
        'Objeto JSON IScriptBlock com order, type, title?, content, visualDirection?, timeRange?.',
      outputSchema: scriptBlockOutputSchema,
      fallbackStub: () => this.stub.regenerateBlock(block, context),
    });
  }

  regenerateStoryCard(context: {
    period: 'Manhã' | 'Almoço' | 'Tarde' | 'Noite';
    cardNumber: number;
    currentCard: Record<string, unknown>;
    icpPainOrObjection?: string;
    subniche?: string;
  }): Promise<Record<string, unknown>> {
    return this.executor.executeStructured({
      agentKey: 'script_writer',
      taskDescription:
        'Regenerar um card específico de sequência de Stories preservando o encadeamento narrativo do período.',
      userContext: context,
      outputContractDescription:
        'Objeto JSON contendo wordForWordScript (string) e mirrorCaptionNoSound (string), preservando os campos do card.',
      outputSchema: storyCardOutputSchema,
      fallbackStub: () => this.stub.regenerateStoryCard(context),
    });
  }

  adaptScriptToProject(context: {
    sourceScript: Record<string, unknown>;
    targetProject: {
      id: string;
      name: string;
      niche: string;
      subniche: string;
      currentObjective: string;
    };
    targetStrategicBase?: Record<string, unknown>;
    customTitle?: string;
    preserveComplementaryMaterial?: boolean;
  }): Promise<Record<string, unknown>> {
    return this.executor.executeStructured({
      agentKey: 'script_writer',
      taskDescription:
        'Adaptar um roteiro existente para a oferta, nicho, objetivo e base estratégica de um projeto editorial de destino.',
      userContext: context,
      outputContractDescription:
        'Objeto JSON com title, status ("rascunho"), captionOutdoorHook, captionBody, captionCta, caption e campos adaptados.',
      outputSchema: adaptedScriptOutputSchema,
      telemetry: { projectId: context.targetProject?.id },
      fallbackStub: () => this.stub.adaptScriptToProject(context),
    });
  }
}
