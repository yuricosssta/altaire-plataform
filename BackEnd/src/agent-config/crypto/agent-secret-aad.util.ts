import { AgentKey } from '../constants/canonical-agents';

export function buildAgentSecretAad(params: {
  organizationId: string;
  agentKey: AgentKey;
  recordType: 'draft' | 'version';
  versionNumber?: number;
}): string {
  const scopeSegment =
    params.recordType === 'version'
      ? `version:${String(params.versionNumber ?? '')}`
      : 'draft';

  return `altaire:agent-config:${String(params.organizationId)}:${params.agentKey}:${scopeSegment}`;
}
