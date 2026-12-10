import { IAiExecutionLog } from '../schemas/models/agent-config.interface';

export abstract class AiExecutionLogRepository {
  abstract create(
    data: Omit<IAiExecutionLog, '_id' | 'id' | 'createdAt'>,
  ): Promise<IAiExecutionLog>;
}
