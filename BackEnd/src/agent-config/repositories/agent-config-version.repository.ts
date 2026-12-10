import { IAgentConfigVersion } from '../schemas/models/agent-config.interface';

export abstract class AgentConfigVersionRepository {
  abstract createVersion(
    data: Omit<IAgentConfigVersion, '_id' | 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<IAgentConfigVersion>;

  abstract findById(versionId: string): Promise<IAgentConfigVersion | null>;

  abstract findByAgentConfigId(
    agentConfigId: string,
  ): Promise<IAgentConfigVersion[]>;

  abstract findByAgentConfigIdAndVersion(
    agentConfigId: string,
    versionNumber: number,
  ): Promise<IAgentConfigVersion | null>;

  abstract getNextVersionNumber(agentConfigId: string): Promise<number>;
}
