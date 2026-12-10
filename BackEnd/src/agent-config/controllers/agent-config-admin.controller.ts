import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { AuthGuard } from '../../auth/auth.guard';
import { ZodValidationPipe } from '../../shared/pipe/zod-validation.pipe';
import { AgentKey } from '../constants/canonical-agents';
import { AltaireAdminGuard } from '../guards/altaire-admin.guard';
import { AltaireAdminActor } from '../schemas/models/agent-config.interface';
import { AgentConfigService } from '../services/agent-config.service';
import {
  agentKeyParamSchema,
  PublishAgentDto,
  publishAgentSchema,
  RevealAgentSecretDto,
  revealAgentSecretSchema,
  RollbackAgentDto,
  rollbackAgentSchema,
  SaveAgentDraftDto,
  saveAgentDraftSchema,
  UpdateAgentMetadataDto,
  updateAgentMetadataSchema,
} from '../validations/agent-config.zod';

interface AdminAuthenticatedRequest {
  altaireAdmin: AltaireAdminActor;
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
}

@Controller('admin/agents')
@UseGuards(AuthGuard, AltaireAdminGuard)
export class AgentConfigAdminController {
  constructor(private readonly agentConfigService: AgentConfigService) {}

  private extractIpHash(req: AdminAuthenticatedRequest): string | undefined {
    const forwarded = req.headers?.['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded || req.ip || '';
    const trimmed = String(rawIp).split(',')[0].trim();
    if (!trimmed) return undefined;
    return createHash('sha256').update(trimmed).digest('hex').slice(0, 16);
  }

  @Get()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  listAgents(@Req() req: AdminAuthenticatedRequest) {
    return this.agentConfigService.listAgents(req.altaireAdmin);
  }

  @Get(':agentKey')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  getAgentDetail(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.getAgentDetail(req.altaireAdmin, agentKey);
  }

  @Post(':agentKey/reveal')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  revealSecrets(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Body(new ZodValidationPipe(revealAgentSecretSchema))
    body: RevealAgentSecretDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.revealSecrets(req.altaireAdmin, agentKey, {
      versionNumber: body?.versionNumber,
      ipHash: this.extractIpHash(req),
    });
  }

  @Patch(':agentKey/metadata')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  updateMetadata(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Body(new ZodValidationPipe(updateAgentMetadataSchema))
    body: UpdateAgentMetadataDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.updateMetadata(
      req.altaireAdmin,
      agentKey,
      body,
      this.extractIpHash(req),
    );
  }

  @Put(':agentKey/draft')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  saveDraft(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Body(new ZodValidationPipe(saveAgentDraftSchema))
    body: SaveAgentDraftDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.saveDraft(
      req.altaireAdmin,
      agentKey,
      body,
      this.extractIpHash(req),
    );
  }

  @Delete(':agentKey/draft')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  discardDraft(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.discardDraft(
      req.altaireAdmin,
      agentKey,
      this.extractIpHash(req),
    );
  }

  @Post(':agentKey/publish')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  publishDraft(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Body(new ZodValidationPipe(publishAgentSchema))
    body: PublishAgentDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.publishDraft(
      req.altaireAdmin,
      agentKey,
      body,
      this.extractIpHash(req),
    );
  }

  @Post(':agentKey/rollback')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  rollbackVersion(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Body(new ZodValidationPipe(rollbackAgentSchema))
    body: RollbackAgentDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.rollbackVersion(
      req.altaireAdmin,
      agentKey,
      body,
      this.extractIpHash(req),
    );
  }

  @Get(':agentKey/audit')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  getAuditLogs(
    @Param('agentKey', new ZodValidationPipe(agentKeyParamSchema))
    agentKey: AgentKey,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agentConfigService.getAuditLogs(req.altaireAdmin, agentKey);
  }
}
