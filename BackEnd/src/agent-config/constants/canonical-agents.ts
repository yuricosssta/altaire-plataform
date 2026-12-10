export const AGENT_CATEGORIES = [
  'estrategia',
  'temas',
  'producao',
  'operacao',
  'metricas',
] as const;

export type AgentCategory = (typeof AGENT_CATEGORIES)[number];

export const CANONICAL_AGENT_KEYS = [
  'icp_extractor',
  'strategic_map',
  'calendar_planner',
  'calendar_reviewer',
  'theme_generator',
  'script_writer',
  'workspace_advisor',
] as const;

export type AgentKey = (typeof CANONICAL_AGENT_KEYS)[number];

export const AGENT_LLM_EXECUTION_MODES = ['stub', 'llm'] as const;
export type AgentLlmExecutionMode = (typeof AGENT_LLM_EXECUTION_MODES)[number];

export const AGENT_SCOPE_TYPES = ['GLOBAL', 'COMPANY', 'BRAND'] as const;
export type AgentScopeType = (typeof AGENT_SCOPE_TYPES)[number];

export interface CanonicalAgentDefinition {
  readonly agentKey: AgentKey;
  readonly name: string;
  readonly description: string;
  readonly category: AgentCategory;
  readonly skillSummary: string;
  readonly targetPort: string;
}

export const CANONICAL_AGENT_DEFINITIONS: readonly CanonicalAgentDefinition[] =
  [
    {
      agentKey: 'icp_extractor',
      name: 'Extrator de ICP',
      description:
        'Extrai perfil do cliente ideal, dores, desejos, objeções, mitos, gatilhos e níveis de consciência a partir do contexto bruto da marca.',
      category: 'estrategia',
      skillSummary:
        'Responsável pela leitura estruturada de briefings e documentos de diagnóstico da marca para alimentar a Base Estratégica.',
      targetPort: 'MapaGenerator.extractIcp',
    },
    {
      agentKey: 'strategic_map',
      name: 'Mapa Estratégico',
      description:
        'Consolida pilares editoriais, mensagem central, diretrizes de posicionamento e mapa estratégico do projeto.',
      category: 'estrategia',
      skillSummary:
        'Transforma o diagnóstico e o ICP em pilares editoriais e direcionadores de comunicação consistentes para a marca.',
      targetPort: 'MapaGenerator.generate',
    },
    {
      agentKey: 'calendar_planner',
      name: 'Planejador de Calendário',
      description:
        'Distribui formatos, plataformas, pilares e cadência produtiva em slots do calendário editorial.',
      category: 'estrategia',
      skillSummary:
        'Orquestra a distribuição estratégica de pautas respeitando capacidade produtiva, plataformas e objetivos do período.',
      targetPort: 'CalendarGenerator.generateCalendarPlan / generate',
    },
    {
      agentKey: 'calendar_reviewer',
      name: 'Auditor/Revisor de Calendário',
      description:
        'Audita coerência estratégica, equilíbrio RETINA e lacunas de cobertura no calendário editorial.',
      category: 'operacao',
      skillSummary:
        'Avalia o calendário em comparação ao Mapa Estratégico ativo e sugere ajustes acionáveis de distribuição e pauta.',
      targetPort: 'CalendarGenerator.generateCalendarReview',
    },
    {
      agentKey: 'theme_generator',
      name: 'Gerador de Temas',
      description:
        'Cria lotes de temas nos modos ROMA & Avatar, Dados de Mercado e Objetivo & Momento, além de expansão e reequilíbrio.',
      category: 'temas',
      skillSummary:
        'Gera ideias de conteúdo alinhadas aos pilares do Mapa Estratégico, níveis de consciência e matriz RETINA.',
      targetPort:
        'ThemeGenerator.generate / generateMoreThemes / rebalanceSlots',
    },
    {
      agentKey: 'script_writer',
      name: 'Roteirista Editorial',
      description:
        'Escreve roteiros completos por formato, regenera blocos individuais, encadeia Stories e adapta peças entre projetos.',
      category: 'producao',
      skillSummary:
        'Produz roteiros, ganchos, legendas, títulos e prompts visuais respeitando o BrandStory, tom da marca e objetivo da peça.',
      targetPort:
        'ScriptGenerator.generate / regenerateBlock / regenerateStoryCard / adaptScriptToProject',
    },
    {
      agentKey: 'workspace_advisor',
      name: 'Consultor Operacional do Workspace',
      description:
        'Analisa projetos, calendários e tarefas para priorizar alertas operacionais e próximas ações no Painel do Dia.',
      category: 'operacao',
      skillSummary:
        'Identifica gargalos editoriais, prazos críticos e oportunidades de continuidade para orientar o time no workspace.',
      targetPort: 'WorkspaceAdvisorGenerator.generateWorkspaceInsights',
    },
  ] as const;

export function getCanonicalAgentDefinition(
  agentKey: AgentKey,
): CanonicalAgentDefinition {
  const found = CANONICAL_AGENT_DEFINITIONS.find(
    (item) => item.agentKey === agentKey,
  );
  if (!found) {
    throw new Error(`Agente canônico desconhecido: ${agentKey}`);
  }
  return found;
}
