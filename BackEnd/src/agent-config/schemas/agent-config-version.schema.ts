import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CANONICAL_AGENT_KEYS } from '../constants/canonical-agents';
import {
  AgentLlmParamsSubdoc,
  AgentLlmParamsSubdocSchema,
  EncryptedSecretEnvelopeSubdoc,
  EncryptedSecretEnvelopeSubdocSchema,
} from './encrypted-secret-envelope.schema';

export type AgentConfigVersionDocument = HydratedDocument<AgentConfigVersion>;

@Schema({
  timestamps: true,
  collection: 'agent_config_versions',
})
export class AgentConfigVersion {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'AgentConfig',
    required: true,
    index: true,
  })
  agentConfigId: Types.ObjectId;

  @Prop({
    type: String,
    enum: CANONICAL_AGENT_KEYS,
    required: true,
  })
  agentKey: string;

  @Prop({ type: Number, required: true })
  versionNumber: number;

  @Prop({ type: EncryptedSecretEnvelopeSubdocSchema, required: true })
  encryptedInstructions: EncryptedSecretEnvelopeSubdoc;

  @Prop({ type: AgentLlmParamsSubdocSchema, required: false })
  llmParams?: AgentLlmParamsSubdoc;

  @Prop({ type: String, required: false, trim: true })
  changeSummary?: string;

  @Prop({
    type: String,
    enum: ['PUBLISH', 'ROLLBACK'],
    default: 'PUBLISH',
    required: true,
  })
  sourceAction: string;

  @Prop({ type: Number, required: false, default: null })
  rolledBackFromVersion?: number | null;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  publishedBy: Types.ObjectId;

  @Prop({ type: String, required: false, trim: true, lowercase: true })
  publishedByEmail?: string;

  @Prop({ type: Date, required: true, default: Date.now })
  publishedAt: Date;
}

export const AgentConfigVersionSchema =
  SchemaFactory.createForClass(AgentConfigVersion);

AgentConfigVersionSchema.index(
  { agentConfigId: 1, versionNumber: 1 },
  { unique: true },
);
