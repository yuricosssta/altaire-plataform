import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { IAiExecutionLog } from '../../schemas/models/agent-config.interface';
import {
  AiExecutionLog,
  AiExecutionLogDocument,
} from '../../schemas/ai-execution-log.schema';
import { AiExecutionLogRepository } from '../ai-execution-log.repository';

@Injectable()
export class AiExecutionLogMongooseRepository extends AiExecutionLogRepository {
  constructor(
    @InjectModel(AiExecutionLog.name)
    private readonly model: Model<AiExecutionLogDocument>,
  ) {
    super();
  }

  async create(
    data: Omit<IAiExecutionLog, '_id' | 'id' | 'createdAt'>,
  ): Promise<IAiExecutionLog> {
    if (
      !isValidObjectId(data.companyId) ||
      !isValidObjectId(data.triggeredByUserId)
    ) {
      throw new Error('Identificadores inválidos para AiExecutionLog.');
    }

    const created = await this.model.create({
      ...data,
      companyId: new Types.ObjectId(String(data.companyId)),
      triggeredByUserId: new Types.ObjectId(String(data.triggeredByUserId)),
      brandId:
        data.brandId && isValidObjectId(data.brandId)
          ? new Types.ObjectId(String(data.brandId))
          : undefined,
      projectId:
        data.projectId && isValidObjectId(data.projectId)
          ? new Types.ObjectId(String(data.projectId))
          : undefined,
    });

    const obj = created.toObject();
    return {
      ...obj,
      _id: String(obj._id),
      id: String(obj._id),
      companyId: String(obj.companyId),
      triggeredByUserId: String(obj.triggeredByUserId),
      brandId: obj.brandId ? String(obj.brandId) : undefined,
      projectId: obj.projectId ? String(obj.projectId) : undefined,
    } as IAiExecutionLog;
  }
}
