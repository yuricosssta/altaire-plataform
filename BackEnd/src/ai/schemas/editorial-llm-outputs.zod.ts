import { z } from 'zod';
import { ICalendarGenerationOutput } from '../../editorial/generators/calendar-generator';
import {
  IIcpExtractionResult,
  IStrategicMapaGenerationResult,
} from '../../editorial/generators/mapa-generator';
import { IWorkspaceInsightsOutput } from '../../editorial/generators/workspace-advisor.generator';
import { IReviewSuggestion } from '../../editorial/schemas/models/editorial-calendar.interface';
import {
  IScriptBlock,
  IScriptContent,
} from '../../editorial/schemas/models/editorial-script.interface';
import { ICreateEditorialTheme } from '../../editorial/schemas/models/editorial-theme.interface';

const contentFormatSchema = z.enum([
  'reel',
  'long_video',
  'carousel',
  'static_post',
  'live',
  'stories_sequence',
]);

const retinaTypeSchema = z.enum([
  'relacionamento',
  'engajamento',
  'transformacao',
  'interacao',
  'nivel_consciencia',
  'autoridade',
]);

const platformSchema = z.enum(['instagram', 'youtube', 'tiktok', 'linkedin']);

const awarenessLevelSchema = z.enum([
  'Inconsciente',
  'Consciente do Problema',
  'Consciente da Solução',
  'Consciente do Produto',
  'Totalmente Consciente',
]);

export const icpExtractionOutputSchema = z.object({
  profileSummary: z.string().min(1),
  vocabularyAndSlang: z.string().min(1),
  pains: z.array(z.string().min(1)).min(1),
  desires: z.array(z.string().min(1)).min(1),
  objections: z.array(z.string().min(1)).min(1),
  myths: z.array(z.string().min(1)).min(1),
  triggers: z.array(z.string().min(1)).min(1),
  awarenessStrategies: z
    .array(
      z.object({
        level: awarenessLevelSchema,
        description: z.string().min(1),
        recommendedApproach: z.string().min(1),
      }),
    )
    .min(1),
}) as unknown as z.ZodType<IIcpExtractionResult>;

export const strategicMapaOutputSchema = z.object({
  positioningPhrase: z.string().min(1),
  mensagemCentral: z.string().min(1),
  pilares: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().min(1),
      }),
    )
    .min(1),
  tomDeVoz: z.object({
    traits: z.array(z.string().min(1)).min(1),
    rules: z.array(z.string().min(1)).min(1),
  }),
  retina: z
    .array(
      z.object({
        label: z.string().min(1),
        weight: z.number().min(0).max(100),
      }),
    )
    .min(1),
  strategicBase: z.record(z.unknown()),
}) as unknown as z.ZodType<IStrategicMapaGenerationResult>;

const dateTransformSchema = z
  .union([z.date(), z.string().min(1)])
  .transform((val) => (val instanceof Date ? val : new Date(val)));

const calendarItemOutputSchema = z.object({
  date: dateTransformSchema,
  format: contentFormatSchema,
  retinaType: retinaTypeSchema,
  platforms: z.array(platformSchema).min(1),
  objective: z.string().min(1),
  suggestedTime: z.string().min(1),
  theme: z.string().optional(),
  status: z
    .enum(['planned', 'in_production', 'script_ready', 'recorded', 'published'])
    .default('planned'),
  provisionalName: z.string().optional(),
  strategicObjective: z.string().optional(),
  pillar: z.string().optional(),
  painDesireObjection: z.string().optional(),
  observations: z.string().optional(),
});

const storySequenceOutputSchema = z.object({
  date: dateTransformSchema,
  sequenceIndex: z.number().int().min(1),
  storiesCount: z.number().int().min(1),
  focus: z.string().min(1),
  retinaType: retinaTypeSchema,
  suggestedTime: z.string().min(1),
  status: z
    .enum(['planned', 'in_production', 'script_ready', 'recorded', 'published'])
    .default('planned'),
  theme: z.string().optional(),
});

const reviewSuggestionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['increase', 'reduce', 'adjust', 'frequency']),
  title: z.string().min(1),
  description: z.string().min(1),
  impact: z.enum(['high', 'medium', 'low']),
  reason: z.string().optional(),
  actionLabel: z.string().optional(),
  applied: z.boolean().optional(),
});

export const calendarPlanOutputSchema = z.object({
  days: z.array(
    z.object({
      date: dateTransformSchema,
      items: z.array(calendarItemOutputSchema),
      storySequences: z.array(storySequenceOutputSchema),
    }),
  ),
  slots: z.array(z.record(z.unknown())),
  reviewSuggestions: z.array(reviewSuggestionSchema),
}) as unknown as z.ZodType<ICalendarGenerationOutput>;

export const calendarReviewOutputSchema = z.object({
  suggestions: z.array(reviewSuggestionSchema),
}) as unknown as z.ZodType<{ suggestions: IReviewSuggestion[] }>;

export const calendarSlotSuggestionsOutputSchema = z.object({
  suggestions: z.array(z.string().min(1)).min(1),
}) as unknown as z.ZodType<{ suggestions: string[] }>;

const generatedThemeItemSchema = z.object({
  title: z.string().min(1),
  pillar: z.string().min(1),
  retinaType: retinaTypeSchema,
  consciousnessLevel: z.enum(['sintoma', 'solucao', 'objecao']),
  journeyStage: z.enum([
    'descoberta',
    'consideracao',
    'conversao',
    'experiencia',
    'compartilhamento',
  ]),
  format: contentFormatSchema,
  platforms: z.array(platformSchema).min(1),
  angle: z.string().optional(),
  approach: z
    .enum(['erro', 'metodo', 'historia', 'bastidor', 'estudo_caso', 'outro'])
    .optional(),
  techniqueUsed: z.string().optional(),
  romaPillar: z.string().optional(),
  consciousnessAxis: z.string().optional(),
  recommendedFormat: z.string().optional(),
  recommendedPlatform: z.string().optional(),
  painDesireOrObjection: z.string().optional(),
});

export type LlmGeneratedThemeItem = Omit<
  ICreateEditorialTheme,
  'projectId' | 'origin' | 'status' | 'batchId' | 'sourceContext'
>;

export const themeBatchOutputSchema = z.object({
  themes: z.array(generatedThemeItemSchema).min(1),
}) as unknown as z.ZodType<{ themes: LlmGeneratedThemeItem[] }>;

export const themeRebalanceOutputSchema = z.object({
  allocations: z.array(
    z.object({
      calendarItemId: z.string().min(1),
      themeId: z.string().min(1),
      targetRetina: z.string().optional(),
    }),
  ),
}) as unknown as z.ZodType<{
  allocations: {
    calendarItemId: string;
    themeId: string;
    targetRetina?: string;
  }[];
}>;

const scriptBlockTypeSchema = z.enum([
  'gancho',
  'agitacao',
  'miolo',
  'retencao',
  'cta',
  'introducao',
  'contextualizacao',
  'bloco_ensino',
  'recompensa',
  'cta_final',
  'acolhimento',
  'ancoragem',
  'onda',
  'pico',
  'qa_encerramento',
  'slide_capa',
  'slide_contextualizacao',
  'slide_miolo',
  'slide_recompensa',
  'slide_cta',
  'outdoor',
  'bloco_1_gancho',
  'bloco_2_contextualizacao',
  'bloco_3_desenvolvimento',
  'bloco_4_objecao',
  'bloco_5_cta',
  'manha',
  'almoco',
  'tarde',
  'noite',
]);

export const scriptBlockOutputSchema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(),
  order: z.number().int().min(0),
  type: scriptBlockTypeSchema,
  title: z.string().optional(),
  content: z.string().min(1),
  visualDirection: z.string().optional(),
  modeSpecificData: z.record(z.unknown()).optional(),
  timeRange: z.string().optional(),
}) as unknown as z.ZodType<IScriptBlock>;

export const scriptContentOutputSchema = z
  .object({
    blocks: z.array(scriptBlockOutputSchema).min(1),
    caption: z.string().optional(),
    titles: z
      .array(
        z.object({
          title: z.string().min(1),
          hookType: z
            .enum([
              'erro',
              'metodo',
              'estatistica',
              'mito',
              'bastidor',
              'pergunta',
              'promessa',
              'outro',
            ])
            .optional(),
        }),
      )
      .optional(),
    thumbnailPrompts: z
      .array(
        z.object({
          promptEn: z.string().min(1),
          description: z.string().optional(),
          format: z.enum(['9:16', '16:9', '4:5']).optional(),
        }),
      )
      .optional(),
    captionOutdoorHook: z.string().optional(),
    captionBody: z.string().optional(),
    captionCta: z.string().optional(),
    seoKeywords: z.array(z.string()).optional(),
    seoTags: z.array(z.string()).optional(),
    youtubeChapters: z.array(z.string()).optional(),
    scriptBlocks: z.array(z.record(z.unknown())).optional(),
    connectionSevenLinesChecklist: z.array(z.string()).optional(),
    carouselSlides: z.array(z.record(z.unknown())).optional(),
    storyPeriods: z.array(z.record(z.unknown())).optional(),
    predictiveQAs: z.array(z.record(z.unknown())).optional(),
    postLiveStoriesSummary: z.array(z.string()).optional(),
    titleVariations: z.array(z.record(z.unknown())).optional(),
    imagePrompts: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough() as unknown as z.ZodType<IScriptContent>;

export const storyCardOutputSchema = z
  .object({
    wordForWordScript: z.string().min(1),
    mirrorCaptionNoSound: z.string().optional(),
  })
  .passthrough() as unknown as z.ZodType<Record<string, unknown>>;

export const adaptedScriptOutputSchema = z
  .object({
    title: z.string().min(1),
    status: z.string().default('rascunho'),
    captionOutdoorHook: z.string().optional(),
    captionBody: z.string().optional(),
    captionCta: z.string().optional(),
    caption: z.string().optional(),
  })
  .passthrough() as unknown as z.ZodType<Record<string, unknown>>;

export const workspaceInsightsOutputSchema = z.object({
  aiSuggestions: z.array(
    z.object({
      id: z.string().min(1),
      typeBadge: z.string().min(1),
      projectId: z.string().min(1),
      projectName: z.string().min(1),
      identifiedWhat: z.string().min(1),
      whyItMatters: z.string().min(1),
      actionLabel: z.string().min(1),
      actionHref: z.string().min(1),
    }),
  ),
  projectNextActions: z.record(
    z.object({
      nextActionLabel: z.string().min(1),
      nextActionReason: z.string().min(1),
    }),
  ),
}) as unknown as z.ZodType<IWorkspaceInsightsOutput>;
