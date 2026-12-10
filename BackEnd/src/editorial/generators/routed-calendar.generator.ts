import { Injectable } from '@nestjs/common';
import {
  calendarPlanOutputSchema,
  calendarReviewOutputSchema,
  calendarSlotSuggestionsOutputSchema,
} from '../../ai/schemas/editorial-llm-outputs.zod';
import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import { IReviewSuggestion } from '../schemas/models/editorial-calendar.interface';
import {
  CalendarGenerator,
  ICalendarGenerationInput,
  ICalendarGenerationOutput,
  ICalendarReviewInput,
} from './calendar-generator';
import { StubCalendarGenerator } from './stub-calendar.generator';

@Injectable()
export class RoutedCalendarGenerator extends CalendarGenerator {
  constructor(
    private readonly executor: AgentLlmExecutorService,
    private readonly stub: StubCalendarGenerator,
  ) {
    super();
  }

  generateCalendarPlan(
    context: ICalendarGenerationInput,
  ): Promise<ICalendarGenerationOutput> {
    return this.executor.executeStructured({
      agentKey: 'calendar_planner',
      taskDescription:
        'Distribuir formatos, plataformas, pilares e blocos de stories dentro do período e da capacidade produtiva do projeto editorial.',
      userContext: {
        projectId: context.projectId,
        niche: context.niche,
        subniche: context.subniche,
        objective: context.objective,
        periodLabel: context.periodLabel,
        startDate: context.startDate,
        endDate: context.endDate,
        platforms: context.platforms,
        capacity: context.capacity,
        linkedLineName: context.linkedLineName,
        pillars: context.pillars,
      },
      outputContractDescription:
        'Objeto JSON com days ([{date (ISO), items: [{date (ISO), format, retinaType, platforms, objective, suggestedTime, theme, status, provisionalName, strategicObjective, pillar, painDesireObjection, observations}], storySequences: [{date (ISO), sequenceIndex, storiesCount, focus, retinaType, suggestedTime, status, theme}]}]), slots (array de objetos de slot) e reviewSuggestions ([{type, title, description, impact, reason, actionLabel, applied}]).',
      outputSchema: calendarPlanOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: () => this.stub.generateCalendarPlan(context),
    });
  }

  async generateCalendarReview(
    context: ICalendarReviewInput,
  ): Promise<IReviewSuggestion[]> {
    const result = await this.executor.executeStructured({
      agentKey: 'calendar_reviewer',
      taskDescription:
        'Auditar o calendário editorial em relação ao Mapa Estratégico ativo, equilíbrio RETINA e capacidade semanal, gerando sugestões acionáveis.',
      userContext: {
        calendar: context.calendar,
        activeMapa: context.activeMapa ?? null,
      },
      outputContractDescription:
        'Objeto JSON { suggestions: [{ id?, type ("increase"|"reduce"|"adjust"|"frequency"), title, description, impact ("high"|"medium"|"low"), reason?, actionLabel?, applied? }] }.',
      outputSchema: calendarReviewOutputSchema,
      telemetry: { projectId: context.calendar?.projectId },
      fallbackStub: async () => ({
        suggestions: await this.stub.generateCalendarReview(context),
      }),
    });

    return result.suggestions;
  }

  async generateSlotSuggestions(context: {
    niche: string;
    subniche: string;
    format: string;
    retinaType: string;
    pillar?: string;
  }): Promise<string[]> {
    const result = await this.executor.executeStructured({
      agentKey: 'calendar_planner',
      taskDescription:
        'Gerar 3 sugestões de pauta objetivas para o slot específico do calendário.',
      userContext: context,
      outputContractDescription:
        'Objeto JSON { suggestions: string[] } com 3 títulos/ângulos sugeridos.',
      outputSchema: calendarSlotSuggestionsOutputSchema,
      fallbackStub: async () => ({
        suggestions: await this.stub.generateSlotSuggestions(context),
      }),
    });

    return result.suggestions;
  }
}
