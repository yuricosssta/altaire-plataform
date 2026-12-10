import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import {
  AesGcmSecretsCipherService,
  SecretDecryptionError,
  SecretEncryptionNotConfiguredError,
} from './aes-gcm-secrets-cipher.service';

function makeKeyBase64(): string {
  return randomBytes(32).toString('base64');
}

function createCipherWithEnv(env: Record<string, string | undefined>) {
  const mockConfig = {
    get: jest.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new AesGcmSecretsCipherService(mockConfig);
}

describe('AesGcmSecretsCipherService', () => {
  const v1Key = makeKeyBase64();
  const v2Key = makeKeyBase64();
  const aad =
    'altaire:agent-config:507f1f77bcf86cd799439011:script_writer:version:1';

  it('encrypts and decrypts UTF-8 instructions roundtrip with unique IV per encryption', () => {
    const cipher = createCipherWithEnv({
      AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${v1Key}`,
      AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
    });

    const plaintext =
      'Você é o Roteirista Editorial da Legion Altaire.\nAcentos: çãõé — formato JSON.';
    const env1 = cipher.encrypt(plaintext, aad);
    const env2 = cipher.encrypt(plaintext, aad);

    expect(env1.alg).toBe('aes-256-gcm');
    expect(env1.keyVersion).toBe('v1');
    expect(env1.iv).not.toBe(env2.iv);
    expect(env1.ciphertext).not.toBe(env2.ciphertext);
    expect(cipher.decrypt(env1, aad)).toBe(plaintext);
    expect(cipher.decrypt(env2, aad)).toBe(plaintext);
  });

  it('fails closed when ciphertext, authTag, iv, or AAD is tampered (ciphertext swapping protection)', () => {
    const cipher = createCipherWithEnv({
      AGENT_CONFIG_ENCRYPTION_KEYS: JSON.stringify({ v1: v1Key }),
      AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
    });

    const envelope = cipher.encrypt('Instrução secreta confidencial', aad);

    expect(() =>
      cipher.decrypt(
        envelope,
        'altaire:agent-config:507f1f77bcf86cd799439011:theme_generator:version:1',
      ),
    ).toThrow(SecretDecryptionError);

    const tamperedTag = Buffer.from(envelope.authTag, 'base64');
    tamperedTag[0] ^= 0xff;
    expect(() =>
      cipher.decrypt(
        { ...envelope, authTag: tamperedTag.toString('base64') },
        aad,
      ),
    ).toThrow(SecretDecryptionError);

    const tamperedCipher = Buffer.from(envelope.ciphertext, 'base64');
    tamperedCipher[0] ^= 0xff;
    expect(() =>
      cipher.decrypt(
        { ...envelope, ciphertext: tamperedCipher.toString('base64') },
        aad,
      ),
    ).toThrow(SecretDecryptionError);
  });

  it('supports zero-downtime key rotation while decrypting previous keyVersion', () => {
    const cipherV1 = createCipherWithEnv({
      AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${v1Key}`,
      AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
    });
    const oldEnvelope = cipherV1.encrypt('Prompt v1 secreto', aad);

    const cipherV2 = createCipherWithEnv({
      AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${v1Key},v2:${v2Key}`,
      AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v2',
    });

    expect(cipherV2.decrypt(oldEnvelope, aad)).toBe('Prompt v1 secreto');
    const newEnvelope = cipherV2.encrypt('Prompt v2 secreto', aad);
    expect(newEnvelope.keyVersion).toBe('v2');
    expect(cipherV2.decrypt(newEnvelope, aad)).toBe('Prompt v2 secreto');
  });

  it('derives an AES-256-GCM key via HKDF-SHA256 from JWT_SECRET as provisional fallback', () => {
    const originalDedicated = process.env.AGENT_CONFIG_ENCRYPTION_KEYS;
    delete process.env.AGENT_CONFIG_ENCRYPTION_KEYS;

    try {
      const cipher = createCipherWithEnv({
        JWT_SECRET: 'super-secret-jwt-key-altaire',
        AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
      });

      expect(cipher.isConfigured()).toBe(true);
      expect(cipher.getActiveKeyVersion()).toBe('jwt-v1');

      const plaintext =
        'Instrução provisória cifrada com chave derivada do JWT.';
      const envelope = cipher.encrypt(plaintext, aad);

      expect(envelope.keyVersion).toBe('jwt-v1');
      expect(cipher.decrypt(envelope, aad)).toBe(plaintext);
      expect(() =>
        cipher.decrypt(
          envelope,
          'altaire:agent-config:507f1f77bcf86cd799439011:theme_generator:version:1',
        ),
      ).toThrow(SecretDecryptionError);
    } finally {
      if (originalDedicated !== undefined) {
        process.env.AGENT_CONFIG_ENCRYPTION_KEYS = originalDedicated;
      }
    }
  });

  it('migrates seamlessly from JWT_SECRET fallback to dedicated AGENT_CONFIG_ENCRYPTION_KEYS without downtime', () => {
    const jwtSecret = 'super-secret-jwt-key-altaire';
    const originalDedicated = process.env.AGENT_CONFIG_ENCRYPTION_KEYS;
    delete process.env.AGENT_CONFIG_ENCRYPTION_KEYS;

    try {
      const fallbackCipher = createCipherWithEnv({
        JWT_SECRET: jwtSecret,
      });
      const legacyEnvelope = fallbackCipher.encrypt(
        'Prompt legado jwt-v1',
        aad,
      );
      expect(legacyEnvelope.keyVersion).toBe('jwt-v1');

      const dedicatedCipher = createCipherWithEnv({
        JWT_SECRET: jwtSecret,
        AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${v1Key}`,
        AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
      });

      expect(dedicatedCipher.getActiveKeyVersion()).toBe('v1');
      expect(dedicatedCipher.decrypt(legacyEnvelope, aad)).toBe(
        'Prompt legado jwt-v1',
      );
      const newEnvelope = dedicatedCipher.encrypt('Prompt dedicado v1', aad);
      expect(newEnvelope.keyVersion).toBe('v1');
      expect(dedicatedCipher.decrypt(newEnvelope, aad)).toBe(
        'Prompt dedicado v1',
      );
    } finally {
      if (originalDedicated !== undefined) {
        process.env.AGENT_CONFIG_ENCRYPTION_KEYS = originalDedicated;
      }
    }
  });

  it('throws SecretEncryptionNotConfiguredError when key is missing or invalid length', () => {
    const originalEnv = process.env.AGENT_CONFIG_ENCRYPTION_KEYS;
    const originalJwt = process.env.JWT_SECRET;
    delete process.env.AGENT_CONFIG_ENCRYPTION_KEYS;
    delete process.env.JWT_SECRET;

    try {
      const missingCipher = createCipherWithEnv({});
      expect(missingCipher.isConfigured()).toBe(false);
      expect(() => missingCipher.encrypt('abc', aad)).toThrow(
        SecretEncryptionNotConfiguredError,
      );

      const shortKey = Buffer.from('too-short').toString('base64');
      const invalidCipher = createCipherWithEnv({
        AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${shortKey}`,
        AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
      });
      expect(invalidCipher.isConfigured()).toBe(false);
      expect(() => invalidCipher.encrypt('abc', aad)).toThrow(
        SecretEncryptionNotConfiguredError,
      );
    } finally {
      if (originalEnv !== undefined) {
        process.env.AGENT_CONFIG_ENCRYPTION_KEYS = originalEnv;
      }
      if (originalJwt !== undefined) {
        process.env.JWT_SECRET = originalJwt;
      }
    }
  });
});
