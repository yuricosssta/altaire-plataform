import { AgentKey } from '../constants/canonical-agents';
import { IAgentConfigAuditLog } from '../schemas/models/agent-config.interface';

export abstract class AgentConfigAuditLogRepository {
  abstract create(
    data: Omit<IAgentConfigAuditLog, '_id' | 'id' | 'createdAt'>,
  ): Promise<IAgentConfigAuditLog>;

  abstract findRecentByAgentKey(
    organizationId: string,
    agentKey: AgentKey,
    limit?: number,
  ): Promise<IAgentConfigAuditLog[]>;
}
