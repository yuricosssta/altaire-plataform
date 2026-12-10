import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class EncryptedSecretEnvelopeSubdoc {
  @Prop({ type: String, required: true, enum: ['aes-256-gcm'] })
  alg: 'aes-256-gcm';

  @Prop({ type: String, required: true })
  keyVersion: string;

  @Prop({ type: String, required: true })
  iv: string;

  @Prop({ type: String, required: true })
  authTag: string;

  @Prop({ type: String, required: true })
  ciphertext: string;
}

export const EncryptedSecretEnvelopeSubdocSchema = SchemaFactory.createForClass(
  EncryptedSecretEnvelopeSubdoc,
);

@Schema({ _id: false })
export class AgentLlmParamsSubdoc {
  @Prop({ type: String, required: false, trim: true })
  model?: string;

  @Prop({ type: Number, required: false })
  temperature?: number;

  @Prop({ type: Number, required: false })
  maxTokens?: number;
}

export const AgentLlmParamsSubdocSchema =
  SchemaFactory.createForClass(AgentLlmParamsSubdoc);
