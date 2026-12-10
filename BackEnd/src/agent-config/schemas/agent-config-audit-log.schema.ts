import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CANONICAL_AGENT_KEYS } from '../constants/canonical-agents';

export type AgentConfigAuditLogDocument = HydratedDocument<AgentConfigAuditLog>;

@Schema({
  timestamps: { createdAt: true, updatedAt: false },
  collection: 'agent_config_audit_logs',
})
export class AgentConfigAuditLog {
  @Prop({
    type: Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  })
  organizationId: Types.ObjectId;

  @Prop({
    type: String,
    enum: CANONICAL_AGENT_KEYS,
    required: true,
  })
  agentKey: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorUserId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true, lowercase: true })
  actorEmail: string;

  @Prop({
    type: String,
    enum: ['OWNER', 'ADMIN'],
    required: true,
  })
  actorRole: string;

  @Prop({
    type: String,
    enum: [
      'REVEAL_SECRET',
      'SAVE_DRAFT',
      'DISCARD_DRAFT',
      'PUBLISH_VERSION',
      'ROLLBACK_VERSION',
      'TOGGLE_ACTIVE',
      'UPDATE_METADATA',
    ],
    required: true,
  })
  action: string;

  @Prop({ type: Number, required: false })
  versionNumber?: number;

  @Prop({ type: String, required: false })
  keyVersion?: string;

  @Prop({ type: String, required: false })
  ipHash?: string;
}

export const AgentConfigAuditLogSchema =
  SchemaFactory.createForClass(AgentConfigAuditLog);

AgentConfigAuditLogSchema.index({
  organizationId: 1,
  agentKey: 1,
  createdAt: -1,
});
