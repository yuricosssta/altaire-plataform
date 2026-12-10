import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'crypto';
import { EncryptedSecretEnvelope } from '../schemas/models/agent-config.interface';
import { SecretsCipherPort } from './secrets-cipher.port';

const AES_256_KEY_BYTES = 32;
const GCM_IV_BYTES = 12;
const GCM_AUTH_TAG_BYTES = 16;
const JWT_FALLBACK_KEY_VERSION = 'jwt-v1';
const JWT_HKDF_SALT = 'altaire:agent-config:hkdf-salt:v1';
const JWT_HKDF_INFO = 'altaire:agent-config:aes-256-gcm:jwt-fallback';

export class SecretEncryptionNotConfiguredError extends Error {
  constructor(message = 'Criptografia de segredos não configurada.') {
    super(message);
    this.name = 'SecretEncryptionNotConfiguredError';
  }
}

export class SecretDecryptionError extends Error {
  constructor(message = 'Falha ao descriptografar instrução protegida.') {
    super(message);
    this.name = 'SecretDecryptionError';
  }
}

@Injectable()
export class AesGcmSecretsCipherService extends SecretsCipherPort {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  private getConfigValue(key: string): string | undefined {
    const fromService = this.configService?.get<string>(key);
    const raw = fromService !== undefined ? fromService : process.env[key];
    return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
  }

  private deriveKeyFromJwtSecret(jwtSecret: string): Buffer {
    return Buffer.from(
      hkdfSync(
        'sha256',
        Buffer.from(jwtSecret, 'utf8'),
        Buffer.from(JWT_HKDF_SALT, 'utf8'),
        Buffer.from(JWT_HKDF_INFO, 'utf8'),
        AES_256_KEY_BYTES,
      ),
    );
  }

  private parseDedicatedKeyRing(): Map<string, Buffer> {
    const rawKeys = this.getConfigValue('AGENT_CONFIG_ENCRYPTION_KEYS');
    const ring = new Map<string, Buffer>();
    if (!rawKeys) {
      return ring;
    }

    if (rawKeys.startsWith('{')) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawKeys);
      } catch {
        throw new SecretEncryptionNotConfiguredError(
          'Formato JSON inválido em AGENT_CONFIG_ENCRYPTION_KEYS.',
        );
      }

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new SecretEncryptionNotConfiguredError(
          'AGENT_CONFIG_ENCRYPTION_KEYS deve mapear versão para chave base64.',
        );
      }

      for (const [version, encodedKey] of Object.entries(
        parsed as Record<string, unknown>,
      )) {
        if (typeof encodedKey !== 'string') {
          throw new SecretEncryptionNotConfiguredError(
            'Chave de criptografia deve ser string base64.',
          );
        }
        ring.set(version.trim(), this.decodeAndValidateKey(encodedKey));
      }
      return ring;
    }

    const entries = rawKeys
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    for (const entry of entries) {
      const separatorIdx = entry.indexOf(':');
      if (separatorIdx <= 0) {
        throw new SecretEncryptionNotConfiguredError(
          'Entrada inválida em AGENT_CONFIG_ENCRYPTION_KEYS (esperado versao:chaveBase64).',
        );
      }
      const version = entry.slice(0, separatorIdx).trim();
      const encodedKey = entry.slice(separatorIdx + 1).trim();
      ring.set(version, this.decodeAndValidateKey(encodedKey));
    }

    return ring;
  }

  private parseKeyRing(): Map<string, Buffer> {
    const ring = this.parseDedicatedKeyRing();
    const jwtSecret = this.getConfigValue('JWT_SECRET');
    if (jwtSecret && !ring.has(JWT_FALLBACK_KEY_VERSION)) {
      ring.set(
        JWT_FALLBACK_KEY_VERSION,
        this.deriveKeyFromJwtSecret(jwtSecret),
      );
    }
    return ring;
  }

  private decodeAndValidateKey(encodedKey: string): Buffer {
    const keyBuf = Buffer.from(encodedKey.trim(), 'base64');
    if (keyBuf.length !== AES_256_KEY_BYTES) {
      throw new SecretEncryptionNotConfiguredError(
        'Chave AES-256-GCM deve possuir exatamente 32 bytes em base64.',
      );
    }
    return keyBuf;
  }

  getActiveKeyVersion(): string {
    const hasDedicatedKeys = Boolean(
      this.getConfigValue('AGENT_CONFIG_ENCRYPTION_KEYS'),
    );

    if (hasDedicatedKeys) {
      const configured = this.getConfigValue('AGENT_CONFIG_ACTIVE_KEY_VERSION');
      if (configured) {
        return configured;
      }
      const dedicatedRing = this.parseDedicatedKeyRing();
      const firstKey = dedicatedRing.keys().next().value;
      if (!firstKey) {
        throw new SecretEncryptionNotConfiguredError();
      }
      return firstKey;
    }

    if (this.getConfigValue('JWT_SECRET')) {
      return JWT_FALLBACK_KEY_VERSION;
    }

    throw new SecretEncryptionNotConfiguredError();
  }

  isConfigured(): boolean {
    try {
      const ring = this.parseKeyRing();
      if (ring.size === 0) return false;
      const activeVersion = this.getActiveKeyVersion();
      return ring.has(activeVersion);
    } catch {
      return false;
    }
  }

  encrypt(plaintext: string, aad: string): EncryptedSecretEnvelope {
    if (typeof plaintext !== 'string' || plaintext.length === 0) {
      throw new SecretEncryptionNotConfiguredError(
        'Texto plano obrigatório para criptografia.',
      );
    }

    const ring = this.parseKeyRing();
    const activeVersion = this.getActiveKeyVersion();
    const key = ring.get(activeVersion);
    if (!key) {
      throw new SecretEncryptionNotConfiguredError(
        'Versão ativa de chave de criptografia indisponível.',
      );
    }

    const iv = randomBytes(GCM_IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: GCM_AUTH_TAG_BYTES,
    });
    cipher.setAAD(Buffer.from(aad, 'utf8'));

    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return {
      alg: 'aes-256-gcm',
      keyVersion: activeVersion,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
    };
  }

  decrypt(envelope: EncryptedSecretEnvelope, aad: string): string {
    if (!envelope || envelope.alg !== 'aes-256-gcm') {
      throw new SecretDecryptionError();
    }

    let ring: Map<string, Buffer>;
    try {
      ring = this.parseKeyRing();
    } catch {
      throw new SecretDecryptionError();
    }

    const key = ring.get(String(envelope.keyVersion || '').trim());
    if (!key) {
      throw new SecretDecryptionError();
    }

    try {
      const iv = Buffer.from(envelope.iv, 'base64');
      const authTag = Buffer.from(envelope.authTag, 'base64');
      const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

      if (
        iv.length !== GCM_IV_BYTES ||
        authTag.length !== GCM_AUTH_TAG_BYTES ||
        ciphertext.length === 0
      ) {
        throw new SecretDecryptionError();
      }

      const decipher = createDecipheriv('aes-256-gcm', key, iv, {
        authTagLength: GCM_AUTH_TAG_BYTES,
      });
      decipher.setAAD(Buffer.from(aad, 'utf8'));
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      throw new SecretDecryptionError();
    }
  }
}
