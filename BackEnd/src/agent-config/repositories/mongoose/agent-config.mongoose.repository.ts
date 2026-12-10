import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import {
  AgentKey,
  AgentLlmExecutionMode,
  CanonicalAgentDefinition,
} from '../../constants/canonical-agents';
import {
  AgentDraftRecord,
  AgentLlmParams,
  IAgentConfig,
} from '../../schemas/models/agent-config.interface';
import {
  AgentConfig,
  AgentConfigDocument,
} from '../../schemas/agent-config.schema';
import { AgentConfigRepository } from '../agent-config.repository';

@Injectable()
export class AgentConfigMongooseRepository extends AgentConfigRepository {
  constructor(
    @InjectModel(AgentConfig.name)
    private readonly model: Model<AgentConfigDocument>,
  ) {
    super();
  }

  private mapDoc(doc: any): IAgentConfig {
    return {
      ...doc,
      _id: String(doc._id),
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      companyId: doc.companyId ? String(doc.companyId) : null,
      brandId: doc.brandId ? String(doc.brandId) : null,
      publishedVersionId: doc.publishedVersionId
        ? String(doc.publishedVersionId)
        : null,
      updatedBy: doc.updatedBy ? String(doc.updatedBy) : undefined,
      draft: doc.draft
        ? {
            ...doc.draft,
            updatedBy: String(doc.draft.updatedBy),
          }
        : null,
    } as IAgentConfig;
  }

  async upsertCanonicalAgent(
    organizationId: string,
    definition: CanonicalAgentDefinition,
  ): Promise<IAgentConfig> {
    const orgObjId = new Types.ObjectId(String(organizationId));
    const doc = await this.model
      .findOneAndUpdate(
        {
          organizationId: orgObjId,
          scopeType: 'GLOBAL',
          companyId: null,
          brandId: null,
          agentKey: definition.agentKey,
        },
        {
          $setOnInsert: {
            organizationId: orgObjId,
            scopeType: 'GLOBAL',
            companyId: null,
            brandId: null,
            agentKey: definition.agentKey,
            name: definition.name,
            description: definition.description,
            category: definition.category,
            skillSummary: definition.skillSummary,
            isActive: false,
            llmExecutionMode: 'stub',
            publishedVersionNumber: null,
            publishedVersionId: null,
            draft: null,
          },
        },
        {
          upsert: true,
          new: true,
        },
      )
      .lean()
      .exec();

    return this.mapDoc(doc);
  }

  async findAllGlobalByOrg(organizationId: string): Promise<IAgentConfig[]> {
    if (!isValidObjectId(organizationId)) return [];
    const docs = await this.model
      .find({
        organizationId: new Types.ObjectId(String(organizationId)),
        scopeType: 'GLOBAL',
        companyId: null,
        brandId: null,
      })
      .lean()
      .exec();

    return docs.map((doc) => this.mapDoc(doc));
  }

  async findGlobalByOrgAndKey(
    organizationId: string,
    agentKey: AgentKey,
  ): Promise<IAgentConfig | null> {
    if (!isValidObjectId(organizationId)) return null;
    const doc = await this.model
      .findOne({
        organizationId: new Types.ObjectId(String(organizationId)),
        scopeType: 'GLOBAL',
        companyId: null,
        brandId: null,
        agentKey,
      })
      .lean()
      .exec();

    return doc ? this.mapDoc(doc) : null;
  }

  async updateMetadata(
    agentConfigId: string,
    data: {
      name?: string;
      description?: string;
      skillSummary?: string;
      isActive?: boolean;
      llmExecutionMode?: AgentLlmExecutionMode;
      updatedBy: string;
      updatedByEmail: string;
    },
  ): Promise<IAgentConfig | null> {
    if (!isValidObjectId(agentConfigId)) return null;

    const updateSet: Record<string, unknown> = {
      updatedBy: new Types.ObjectId(String(data.updatedBy)),
      updatedByEmail: data.updatedByEmail,
    };
    if (data.name !== undefined) updateSet.name = data.name;
    if (data.description !== undefined)
      updateSet.description = data.description;
    if (data.skillSummary !== undefined)
      updateSet.skillSummary = data.skillSummary;
    if (data.isActive !== undefined) updateSet.isActive = data.isActive;
    if (data.llmExecutionMode !== undefined)
      updateSet.llmExecutionMode = data.llmExecutionMode;

    const doc = await this.model
      .findByIdAndUpdate(
        new Types.ObjectId(String(agentConfigId)),
        { $set: updateSet },
        { new: true },
      )
      .lean()
      .exec();

    return doc ? this.mapDoc(doc) : null;
  }

  async saveDraft(
    agentConfigId: string,
    draft: AgentDraftRecord,
  ): Promise<IAgentConfig | null> {
    if (!isValidObjectId(agentConfigId)) return null;

    const doc = await this.model
      .findByIdAndUpdate(
        new Types.ObjectId(String(agentConfigId)),
        {
          $set: {
            draft: {
              ...draft,
              updatedBy: new Types.ObjectId(String(draft.updatedBy)),
            },
            updatedBy: new Types.ObjectId(String(draft.updatedBy)),
            updatedByEmail: draft.updatedByEmail,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    return doc ? this.mapDoc(doc) : null;
  }

  async clearDraft(
    agentConfigId: string,
    updatedBy: string,
    updatedByEmail: string,
  ): Promise<IAgentConfig | null> {
    if (!isValidObjectId(agentConfigId)) return null;

    const doc = await this.model
      .findByIdAndUpdate(
        new Types.ObjectId(String(agentConfigId)),
        {
          $set: {
            draft: null,
            updatedBy: new Types.ObjectId(String(updatedBy)),
            updatedByEmail,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    return doc ? this.mapDoc(doc) : null;
  }

  async setPublishedVersion(
    agentConfigId: string,
    data: {
      publishedVersionId: string;
      publishedVersionNumber: number;
      publishedLlmParams?: AgentLlmParams;
      isActive?: boolean;
      clearDraft?: boolean;
      updatedBy: string;
      updatedByEmail: string;
    },
  ): Promise<IAgentConfig | null> {
    if (!isValidObjectId(agentConfigId)) return null;

    const updateSet: Record<string, unknown> = {
      publishedVersionId: new Types.ObjectId(String(data.publishedVersionId)),
      publishedVersionNumber: data.publishedVersionNumber,
      publishedLlmParams: data.publishedLlmParams ?? {},
      updatedBy: new Types.ObjectId(String(data.updatedBy)),
      updatedByEmail: data.updatedByEmail,
    };

    if (data.isActive !== undefined) {
      updateSet.isActive = data.isActive;
    }
    if (data.clearDraft) {
      updateSet.draft = null;
    }

    const doc = await this.model
      .findByIdAndUpdate(
        new Types.ObjectId(String(agentConfigId)),
        { $set: updateSet },
        { new: true },
      )
      .lean()
      .exec();

    return doc ? this.mapDoc(doc) : null;
  }
}
