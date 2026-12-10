import { Injectable } from '@nestjs/common';
import { workspaceInsightsOutputSchema } from '../../ai/schemas/editorial-llm-outputs.zod';
import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import { IEditorialCalendar } from '../schemas/models/editorial-calendar.interface';
import { IEditorialProject } from '../schemas/models/editorial-project.interface';
import { IEditorialTask } from '../schemas/models/editorial-task.interface';
import { StubWorkspaceAdvisorGenerator } from './stub-workspace-advisor.generator';
import {
  IWorkspaceInsightsOutput,
  WorkspaceAdvisorGenerator,
} from './workspace-advisor.generator';

@Injectable()
export class RoutedWorkspaceAdvisorGenerator extends WorkspaceAdvisorGenerator {
  constructor(
    private readonly executor: AgentLlmExecutorService,
    private readonly stub: StubWorkspaceAdvisorGenerator,
  ) {
    super();
  }

  generateWorkspaceInsights(context: {
    projects: IEditorialProject[];
    calendars: IEditorialCalendar[];
    tasks: IEditorialTask[];
  }): Promise<IWorkspaceInsightsOutput> {
    const firstProjectId = context.projects[0]
      ? String(context.projects[0].id || context.projects[0]._id || '')
      : undefined;

    return this.executor.executeStructured({
      agentKey: 'workspace_advisor',
      taskDescription:
        'Analisar os projetos editoriais, calendários e tarefas pendentes para priorizar alertas operacionais e próximas ações recomendadas.',
      userContext: {
        projects: context.projects.map((p) => ({
          id: String(p.id || p._id || ''),
          name: p.name,
          niche: p.niche,
          currentObjective: p.currentObjective,
          status: p.status,
          hasActiveLineEditorial: p.hasActiveLineEditorial,
          hasActiveCalendar: p.hasActiveCalendar,
        })),
        calendarsCount: context.calendars.length,
        pendingTasksCount: context.tasks.length,
      },
      outputContractDescription:
        'Objeto JSON { aiSuggestions: [{ id, typeBadge, projectId, projectName, identifiedWhat, whyItMatters, actionLabel, actionHref }], projectNextActions: Record<projectId, { nextActionLabel, nextActionReason }> }.',
      outputSchema: workspaceInsightsOutputSchema,
      telemetry: { projectId: firstProjectId },
      fallbackStub: () => this.stub.generateWorkspaceInsights(context),
    });
  }
}
