import { z } from 'zod';
import {
  AGENT_LLM_EXECUTION_MODES,
  CANONICAL_AGENT_KEYS,
} from '../constants/canonical-agents';

export const agentKeyParamSchema = z.enum(CANONICAL_AGENT_KEYS);

export const llmParamsSchema = z
  .object({
    model: z.string().trim().min(1).max(120).optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().min(64).max(64000).optional(),
  })
  .strict();

export const saveAgentDraftSchema = z
  .object({
    instructions: z
      .string()
      .trim()
      .min(10, 'As instruções devem ter ao menos 10 caracteres.')
      .max(
        100000,
        'As instruções excedem o limite máximo de 100.000 caracteres.',
      ),
    llmParams: llmParamsSchema.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const publishAgentSchema = z
  .object({
    changeSummary: z.string().trim().max(300).optional(),
    activateOnPublish: z.boolean().optional(),
  })
  .strict();

export const rollbackAgentSchema = z
  .object({
    targetVersionNumber: z.number().int().positive(),
    changeSummary: z.string().trim().max(300).optional(),
  })
  .strict();

export const updateAgentMetadataSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(500).optional(),
    skillSummary: z.string().trim().min(5).max(1000).optional(),
    isActive: z.boolean().optional(),
    llmExecutionMode: z.enum(AGENT_LLM_EXECUTION_MODES).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualização.',
  });

export const revealAgentSecretSchema = z
  .object({
    versionNumber: z.number().int().positive().optional(),
  })
  .strict();

export type SaveAgentDraftDto = z.infer<typeof saveAgentDraftSchema>;
export type PublishAgentDto = z.infer<typeof publishAgentSchema>;
export type RollbackAgentDto = z.infer<typeof rollbackAgentSchema>;
export type UpdateAgentMetadataDto = z.infer<typeof updateAgentMetadataSchema>;
export type RevealAgentSecretDto = z.infer<typeof revealAgentSecretSchema>;
