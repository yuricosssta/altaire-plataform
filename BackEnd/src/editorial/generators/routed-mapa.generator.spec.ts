import { AgentLlmExecutorService } from '../../ai/services/agent-llm-executor.service';
import { RoutedMapaGenerator } from './routed-mapa.generator';
import { StubMapaGenerator } from './stub-mapa.generator';

describe('RoutedMapaGenerator', () => {
  it('routes extractStructuredIcp to icp_extractor and generateStrategicMapa to strategic_map with stub fallback', async () => {
    const stub = new StubMapaGenerator();
    const executor = {
      executeStructured: jest.fn(async ({ fallbackStub }) => fallbackStub()),
    } as unknown as AgentLlmExecutorService;

    const routed = new RoutedMapaGenerator(executor, stub);

    const icp = await routed.extractStructuredIcp({
      projectId: '507f1f77bcf86cd799439011',
      niche: 'Marketing',
      subniche: 'B2B',
      rawText: 'Dor principal: falta de previsibilidade na geração de demanda.',
    });

    expect(icp.pains.length).toBeGreaterThan(0);
    expect(executor.executeStructured).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        agentKey: 'icp_extractor',
        telemetry: { projectId: '507f1f77bcf86cd799439011' },
      }),
    );

    const mapa = await routed.generateStrategicMapa({
      projectId: '507f1f77bcf86cd799439011',
      niche: 'Marketing',
      subniche: 'B2B',
      objective: 'Autoridade',
    });

    expect(mapa.pilares.length).toBeGreaterThan(0);
    expect(executor.executeStructured).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        agentKey: 'strategic_map',
        telemetry: { projectId: '507f1f77bcf86cd799439011' },
      }),
    );
  });
});
