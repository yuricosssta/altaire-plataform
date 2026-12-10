import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { AgentKey } from '../../constants/canonical-agents';
import { IAgentConfigAuditLog } from '../../schemas/models/agent-config.interface';
import {
  AgentConfigAuditLog,
  AgentConfigAuditLogDocument,
} from '../../schemas/agent-config-audit-log.schema';
import { AgentConfigAuditLogRepository } from '../agent-config-audit-log.repository';

@Injectable()
export class AgentConfigAuditLogMongooseRepository extends AgentConfigAuditLogRepository {
  constructor(
    @InjectModel(AgentConfigAuditLog.name)
    private readonly model: Model<AgentConfigAuditLogDocument>,
  ) {
    super();
  }

  private mapDoc(doc: any): IAgentConfigAuditLog {
    return {
      ...doc,
      _id: String(doc._id),
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      actorUserId: String(doc.actorUserId),
    } as IAgentConfigAuditLog;
  }

  async create(
    data: Omit<IAgentConfigAuditLog, '_id' | 'id' | 'createdAt'>,
  ): Promise<IAgentConfigAuditLog> {
    const created = await this.model.create({
      ...data,
      organizationId: new Types.ObjectId(String(data.organizationId)),
      actorUserId: new Types.ObjectId(String(data.actorUserId)),
    });
    return this.mapDoc(created.toObject());
  }

  async findRecentByAgentKey(
    organizationId: string,
    agentKey: AgentKey,
    limit = 30,
  ): Promise<IAgentConfigAuditLog[]> {
    if (!isValidObjectId(organizationId)) return [];
    const docs = await this.model
      .find({
        organizationId: new Types.ObjectId(String(organizationId)),
        agentKey,
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => this.mapDoc(doc));
  }
}
