import { EncryptedSecretEnvelope } from '../schemas/models/agent-config.interface';

export abstract class SecretsCipherPort {
  abstract isConfigured(): boolean;
  abstract getActiveKeyVersion(): string;
  abstract encrypt(plaintext: string, aad: string): EncryptedSecretEnvelope;
  abstract decrypt(envelope: EncryptedSecretEnvelope, aad: string): string;
}
