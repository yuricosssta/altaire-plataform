import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrganizationModule } from '../organization/organization.module';
import { AgentConfigAdminController } from './controllers/agent-config-admin.controller';
import { AesGcmSecretsCipherService } from './crypto/aes-gcm-secrets-cipher.service';
import { SecretsCipherPort } from './crypto/secrets-cipher.port';
import { AltaireAdminGuard } from './guards/altaire-admin.guard';
import { AgentConfigAuditLogRepository } from './repositories/agent-config-audit-log.repository';
import { AgentConfigVersionRepository } from './repositories/agent-config-version.repository';
import { AgentConfigRepository } from './repositories/agent-config.repository';
import { AiExecutionLogRepository } from './repositories/ai-execution-log.repository';
import { AgentConfigAuditLogMongooseRepository } from './repositories/mongoose/agent-config-audit-log.mongoose.repository';
import { AgentConfigVersionMongooseRepository } from './repositories/mongoose/agent-config-version.mongoose.repository';
import { AgentConfigMongooseRepository } from './repositories/mongoose/agent-config.mongoose.repository';
import { AiExecutionLogMongooseRepository } from './repositories/mongoose/ai-execution-log.mongoose.repository';
import {
  AgentConfigAuditLog,
  AgentConfigAuditLogSchema,
} from './schemas/agent-config-audit-log.schema';
import {
  AgentConfigVersion,
  AgentConfigVersionSchema,
} from './schemas/agent-config-version.schema';
import { AgentConfig, AgentConfigSchema } from './schemas/agent-config.schema';
import {
  AiExecutionLog,
  AiExecutionLogSchema,
} from './schemas/ai-execution-log.schema';
import { AgentConfigService } from './services/agent-config.service';
import { AgentRuntimeConfigService } from './services/agent-runtime-config.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AgentConfig.name, schema: AgentConfigSchema },
      { name: AgentConfigVersion.name, schema: AgentConfigVersionSchema },
      { name: AgentConfigAuditLog.name, schema: AgentConfigAuditLogSchema },
      { name: AiExecutionLog.name, schema: AiExecutionLogSchema },
    ]),
    OrganizationModule,
  ],
  controllers: [AgentConfigAdminController],
  providers: [
    AltaireAdminGuard,
    AgentConfigService,
    AgentRuntimeConfigService,
    {
      provide: SecretsCipherPort,
      useClass: AesGcmSecretsCipherService,
    },
    {
      provide: AgentConfigRepository,
      useClass: AgentConfigMongooseRepository,
    },
    {
      provide: AgentConfigVersionRepository,
      useClass: AgentConfigVersionMongooseRepository,
    },
    {
      provide: AgentConfigAuditLogRepository,
      useClass: AgentConfigAuditLogMongooseRepository,
    },
    {
      provide: AiExecutionLogRepository,
      useClass: AiExecutionLogMongooseRepository,
    },
  ],
  exports: [
    AgentRuntimeConfigService,
    AiExecutionLogRepository,
    SecretsCipherPort,
  ],
})
export class AgentConfigModule {}
