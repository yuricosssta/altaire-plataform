import { Injectable } from '@nestjs/common';
import {
  themeBatchOutputSchema,
  themeRebalanceOutputSchema,
} from '../../ai/schemas/editorial-llm-outputs.zod';
import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import {
  ICreateEditorialTheme,
  IEditorialTheme,
} from '../schemas/models/editorial-theme.interface';
import { StubThemeGenerator } from './stub-theme.generator';
import {
  IThemeGenerationContext,
  IThemeGenerationInput,
  ThemeGenerator,
} from './theme-generator';

@Injectable()
export class RoutedThemeGenerator extends ThemeGenerator {
  constructor(
    private readonly executor: AgentLlmExecutorService,
    private readonly stub: StubThemeGenerator,
  ) {
    super();
  }

  async generate(
    context: IThemeGenerationContext,
    input: IThemeGenerationInput,
  ): Promise<ICreateEditorialTheme[]> {
    const result = await this.executor.executeStructured({
      agentKey: 'theme_generator',
      taskDescription:
        'Gerar um lote de temas editoriais estratégicos alinhados ao modo, pilares, matriz RETINA, formatos e plataformas informados.',
      userContext: {
        context,
        input,
      },
      outputContractDescription:
        'Objeto JSON { themes: [{ title, pillar, retinaType, consciousnessLevel ("sintoma"|"solucao"|"objecao"), journeyStage ("descoberta"|"consideracao"|"conversao"|"experiencia"|"compartilhamento"), format, platforms, angle?, approach?, techniqueUsed?, romaPillar?, consciousnessAxis?, recommendedFormat?, recommendedPlatform?, painDesireOrObjection? }] }.',
      outputSchema: themeBatchOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: async () => ({
        themes: await this.stub.generate(context, input),
      }),
    });

    return result.themes.map((item) => ({
      ...item,
      projectId: context.projectId,
      origin: input.mode,
      status: 'active',
      batchId: input.batchId,
      sourceContext: input.sourceContext,
    }));
  }

  async generateMoreThemes(
    context: IThemeGenerationContext,
    seedTheme: IEditorialTheme,
    count: number,
    batchId: string,
  ): Promise<ICreateEditorialTheme[]> {
    const result = await this.executor.executeStructured({
      agentKey: 'theme_generator',
      taskDescription:
        'Expandir um cluster de temas relacionados a partir de um tema semente preservando coerência estratégica e diversidade de ângulos.',
      userContext: {
        context,
        seedTheme: {
          title: seedTheme.title,
          pillar: seedTheme.pillar,
          retinaType: seedTheme.retinaType,
          format: seedTheme.format,
          platforms: seedTheme.platforms,
          origin: seedTheme.origin,
          painDesireOrObjection: seedTheme.painDesireOrObjection,
        },
        count,
        batchId,
      },
      outputContractDescription:
        'Objeto JSON { themes: [{ title, pillar, retinaType, consciousnessLevel, journeyStage, format, platforms, angle?, approach?, techniqueUsed?, romaPillar?, consciousnessAxis?, recommendedFormat?, recommendedPlatform?, painDesireOrObjection? }] }.',
      outputSchema: themeBatchOutputSchema,
      telemetry: { projectId: context.projectId },
      fallbackStub: async () => ({
        themes: await this.stub.generateMoreThemes(
          context,
          seedTheme,
          count,
          batchId,
        ),
      }),
    });

    return result.themes.map((item) => ({
      ...item,
      projectId: context.projectId,
      origin: seedTheme.origin,
      status: 'active',
      batchId,
    }));
  }

  async rebalanceSlots(context: {
    slots: Record<string, unknown>[];
    themes: IEditorialTheme[];
    scenario: string;
  }): Promise<{
    updatedSlots: Record<string, unknown>[];
    allocatedPairs: { calendarItemId: string; theme: IEditorialTheme }[];
  }> {
    const firstProjectId = context.themes[0]?.projectId;

    const decision = await this.executor.executeStructured({
      agentKey: 'theme_generator',
      taskDescription:
        'Reequilibrar os slots do calendário com os temas disponíveis de acordo com o cenário estratégico solicitado.',
      userContext: {
        scenario: context.scenario,
        slots: context.slots.map((s) => ({
          id: String(s.id || s._id || ''),
          format: s.format,
          retinaType: s.retinaType,
          editorialPillar: s.editorialPillar,
        })),
        themes: context.themes.map((t) => ({
          id: String(t.id || t._id || ''),
          title: t.title,
          pillar: t.pillar,
          retinaType: t.retinaType,
          format: t.format,
        })),
      },
      outputContractDescription:
        'Objeto JSON { allocations: [{ calendarItemId: string, themeId: string, targetRetina?: string }] } referenciando exclusivamente IDs reais fornecidos.',
      outputSchema: themeRebalanceOutputSchema,
      telemetry: { projectId: firstProjectId },
      fallbackStub: async () => {
        const stubRes = await this.stub.rebalanceSlots(context);
        return {
          allocations: stubRes.allocatedPairs.map((pair) => ({
            calendarItemId: pair.calendarItemId,
            themeId: String(pair.theme.id || pair.theme._id || ''),
            targetRetina: undefined as string | undefined,
          })),
        };
      },
    });

    const themeById = new Map(
      context.themes.map((t) => [String(t.id || t._id || ''), t]),
    );
    const allocationBySlotId = new Map(
      decision.allocations.map((a) => [a.calendarItemId, a]),
    );

    const allocatedPairs: { calendarItemId: string; theme: IEditorialTheme }[] =
      [];

    const updatedSlots = (context.slots || []).map((slot) => {
      const slotId = String(slot.id || slot._id || '');
      const allocation = allocationBySlotId.get(slotId);
      const matchedTheme = allocation
        ? themeById.get(allocation.themeId)
        : undefined;

      if (!matchedTheme) {
        return slot;
      }

      allocatedPairs.push({
        calendarItemId: slotId,
        theme: matchedTheme,
      });

      return {
        ...slot,
        retinaType: allocation?.targetRetina || slot.retinaType,
        mainTheme: matchedTheme.title,
        editorialPillar: matchedTheme.romaPillar || matchedTheme.pillar,
        icpPainDesireOrObjection:
          matchedTheme.painDesireOrObjection || slot.icpPainDesireOrObjection,
      };
    });

    return { updatedSlots, allocatedPairs };
  }
}
