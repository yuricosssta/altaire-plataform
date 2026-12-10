import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  AGENT_LLM_EXECUTION_MODES,
  CANONICAL_AGENT_KEYS,
} from '../constants/canonical-agents';

export type AiExecutionLogDocument = HydratedDocument<AiExecutionLog>;

@Schema({
  timestamps: { createdAt: true, updatedAt: false },
  collection: 'ai_execution_logs',
})
export class AiExecutionLog {
  @Prop({
    type: Types.ObjectId,
    ref: 'Company',
    required: false,
    index: true,
  })
  companyId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Brand', required: false })
  brandId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'EditorialProject', required: false })
  projectId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  triggeredByUserId?: Types.ObjectId;

  @Prop({
    type: String,
    enum: CANONICAL_AGENT_KEYS,
    required: true,
  })
  agentKey: string;

  @Prop({ type: Number, default: null })
  versionNumber: number | null;

  @Prop({
    type: String,
    enum: AGENT_LLM_EXECUTION_MODES,
    required: true,
  })
  executionMode: string;

  @Prop({ type: String, enum: ['openrouter', 'openai'], required: false })
  provider?: string;

  @Prop({ type: String, required: false })
  model?: string;

  @Prop({ type: Number, required: false })
  promptTokens?: number;

  @Prop({ type: Number, required: false })
  completionTokens?: number;

  @Prop({ type: Number, required: false })
  totalTokens?: number;

  @Prop({ type: Number, required: false })
  estimatedCostUsd?: number;

  @Prop({ type: Number, required: true, default: 0 })
  latencyMs: number;

  @Prop({
    type: String,
    enum: [
      'SUCCESS',
      'FAILED',
      'BLOCKED_UNCONFIGURED',
      'TIMEOUT',
      'SCHEMA_INVALID',
    ],
    required: true,
  })
  status: string;

  @Prop({ type: String, required: false })
  errorCode?: string;
}

export const AiExecutionLogSchema =
  SchemaFactory.createForClass(AiExecutionLog);

AiExecutionLogSchema.index({
  companyId: 1,
  agentKey: 1,
  createdAt: -1,
});
