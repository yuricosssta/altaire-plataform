import { Injectable } from '@nestjs/common';
import {
  icpExtractionOutputSchema,
  strategicMapaOutputSchema,
} from '../../ai/schemas/editorial-llm-outputs.zod';
import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import {
  IIcpExtractionInput,
  IIcpExtractionResult,
  IStrategicMapaGenerationInput,
  IStrategicMapaGenerationResult,
  MapaGenerator,
} from './mapa-generator';
import { StubMapaGenerator } from './stub-mapa.generator';

@Injectable()
export class RoutedMapaGenerator extends MapaGenerator {
  constructor(
    private readonly executor: AgentLlmExecutorService,
    private readonly stub: StubMapaGenerator,
  ) {
    super();
  }

  extractStructuredIcp(
    context: IIcpExtractionInput,
  ): Promise<IIcpExtractionResult> {
    return this.executor.executeStructured({
      agentKey: 'icp_extractor',
      taskDescription:
        'Extrair o perfil estruturado de ICP (dores, desejos, objeções, mitos, gatilhos, vocabulário e estratégias pelos 5 níveis de consciência) a partir do dossiê bruto informado.',
      userContext: {
        projectId: context.projectId,
        niche: context.niche,
        subniche: context.subniche,
        fileName: context.fileName,
        rawText: context.rawText,
      },
      outputContractDescription:
        'Objeto JSON com profileSummary (string), vocabularyAndSlang (string), pains (string[]), desires (string[]), objections (string[]), myths (string[]), triggers (string[]) e awarenessStrategies (array com level em ["Inconsciente","Consciente do Problema","Consciente da Solução","Consciente do Produto","Totalmente Consciente"], description e recommendedApproach).',
      outputSchema: icpExtractionOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: () => this.stub.extractStructuredIcp(context),
    });
  }

  generateStrategicMapa(
    context: IStrategicMapaGenerationInput,
  ): Promise<IStrategicMapaGenerationResult> {
    return this.executor.executeStructured({
      agentKey: 'strategic_map',
      taskDescription:
        'Consolidar o Mapa Estratégico Editorial (frase de posicionamento, mensagem central, pilares editoriais, tom de voz, pesos RETINA e strategicBase estruturada).',
      userContext: {
        projectId: context.projectId,
        niche: context.niche,
        subniche: context.subniche,
        objective: context.objective,
        strategicBase: context.strategicBase ?? {},
      },
      outputContractDescription:
        'Objeto JSON com positioningPhrase (string), mensagemCentral (string), pilares ([{title, description}]), tomDeVoz ({traits: string[], rules: string[]}), retina ([{label, weight}]), e strategicBase (objeto).',
      outputSchema: strategicMapaOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: () => this.stub.generateStrategicMapa(context),
    });
  }
}
