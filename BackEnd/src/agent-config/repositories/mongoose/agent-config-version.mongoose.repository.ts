import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { IAgentConfigVersion } from '../../schemas/models/agent-config.interface';
import {
  AgentConfigVersion,
  AgentConfigVersionDocument,
} from '../../schemas/agent-config-version.schema';
import { AgentConfigVersionRepository } from '../agent-config-version.repository';

@Injectable()
export class AgentConfigVersionMongooseRepository extends AgentConfigVersionRepository {
  constructor(
    @InjectModel(AgentConfigVersion.name)
    private readonly model: Model<AgentConfigVersionDocument>,
  ) {
    super();
  }

  private mapDoc(doc: any): IAgentConfigVersion {
    return {
      ...doc,
      _id: String(doc._id),
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      agentConfigId: String(doc.agentConfigId),
      publishedBy: String(doc.publishedBy),
    } as IAgentConfigVersion;
  }

  async createVersion(
    data: Omit<IAgentConfigVersion, '_id' | 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<IAgentConfigVersion> {
    const created = await this.model.create({
      ...data,
      organizationId: new Types.ObjectId(String(data.organizationId)),
      agentConfigId: new Types.ObjectId(String(data.agentConfigId)),
      publishedBy: new Types.ObjectId(String(data.publishedBy)),
    });

    return this.mapDoc(created.toObject());
  }

  async findById(versionId: string): Promise<IAgentConfigVersion | null> {
    if (!isValidObjectId(versionId)) return null;
    const doc = await this.model
      .findById(new Types.ObjectId(String(versionId)))
      .lean()
      .exec();
    return doc ? this.mapDoc(doc) : null;
  }

  async findByAgentConfigId(
    agentConfigId: string,
  ): Promise<IAgentConfigVersion[]> {
    if (!isValidObjectId(agentConfigId)) return [];
    const docs = await this.model
      .find({ agentConfigId: new Types.ObjectId(String(agentConfigId)) })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    return docs.map((doc) => this.mapDoc(doc));
  }

  async findByAgentConfigIdAndVersion(
    agentConfigId: string,
    versionNumber: number,
  ): Promise<IAgentConfigVersion | null> {
    if (!isValidObjectId(agentConfigId)) return null;
    const doc = await this.model
      .findOne({
        agentConfigId: new Types.ObjectId(String(agentConfigId)),
        versionNumber,
      })
      .lean()
      .exec();
    return doc ? this.mapDoc(doc) : null;
  }

  async getNextVersionNumber(agentConfigId: string): Promise<number> {
    if (!isValidObjectId(agentConfigId)) return 1;
    const latest = await this.model
      .findOne({ agentConfigId: new Types.ObjectId(String(agentConfigId)) })
      .sort({ versionNumber: -1 })
      .select({ versionNumber: 1 })
      .lean()
      .exec();
    return latest?.versionNumber ? Number(latest.versionNumber) + 1 : 1;
  }
}
