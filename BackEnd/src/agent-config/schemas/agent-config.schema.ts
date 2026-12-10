import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  AGENT_CATEGORIES,
  AGENT_LLM_EXECUTION_MODES,
  AGENT_SCOPE_TYPES,
  CANONICAL_AGENT_KEYS,
} from '../constants/canonical-agents';
import {
  AgentLlmParamsSubdoc,
  AgentLlmParamsSubdocSchema,
  EncryptedSecretEnvelopeSubdoc,
  EncryptedSecretEnvelopeSubdocSchema,
} from './encrypted-secret-envelope.schema';

export type AgentConfigDocument = HydratedDocument<AgentConfig>;

@Schema({ _id: false })
export class AgentDraftSubdoc {
  @Prop({ type: EncryptedSecretEnvelopeSubdocSchema, required: true })
  encryptedInstructions: EncryptedSecretEnvelopeSubdoc;

  @Prop({ type: AgentLlmParamsSubdocSchema, required: false })
  llmParams?: AgentLlmParamsSubdoc;

  @Prop({ type: String, required: false, trim: true })
  notes?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy: Types.ObjectId;

  @Prop({ type: String, required: false, trim: true, lowercase: true })
  updatedByEmail?: string;

  @Prop({ type: Date, required: true })
  updatedAt: Date;
}

export const AgentDraftSubdocSchema =
  SchemaFactory.createForClass(AgentDraftSubdoc);

@Schema({
  timestamps: true,
  collection: 'agent_configs',
})
export class AgentConfig {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: String,
    enum: AGENT_SCOPE_TYPES,
    default: 'GLOBAL',
    required: true,
  })
  scopeType: string;

  @Prop({ type: Types.ObjectId, ref: 'Company', default: null })
  companyId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Brand', default: null })
  brandId?: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: CANONICAL_AGENT_KEYS,
    required: true,
  })
  agentKey: string;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  description: string;

  @Prop({ type: String, enum: AGENT_CATEGORIES, required: true })
  category: string;

  @Prop({ type: String, required: true, trim: true })
  skillSummary: string;

  @Prop({ type: Boolean, default: false })
  isActive: boolean;

  @Prop({
    type: String,
    enum: AGENT_LLM_EXECUTION_MODES,
    default: 'stub',
  })
  llmExecutionMode: string;

  @Prop({ type: Number, default: null })
  publishedVersionNumber: number | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'AgentConfigVersion',
    default: null,
  })
  publishedVersionId: Types.ObjectId | null;

  @Prop({ type: AgentLlmParamsSubdocSchema, required: false })
  publishedLlmParams?: AgentLlmParamsSubdoc;

  @Prop({ type: AgentDraftSubdocSchema, required: false, default: null })
  draft?: AgentDraftSubdoc | null;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  updatedBy?: Types.ObjectId;

  @Prop({ type: String, required: false, trim: true, lowercase: true })
  updatedByEmail?: string;
}

export const AgentConfigSchema = SchemaFactory.createForClass(AgentConfig);

AgentConfigSchema.index(
  { organizationId: 1, scopeType: 1, companyId: 1, brandId: 1, agentKey: 1 },
  { unique: true },
);
