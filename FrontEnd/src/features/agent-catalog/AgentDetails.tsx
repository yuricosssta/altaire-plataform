"use client";

import { Content, Overlay } from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import {
  SheetClose,
  SheetDescription,
  SheetPortal,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { agentConfigService } from "@/lib/services/agentConfigService";
import { cn } from "@/lib/utils";
import type {
  AgentAuditLogSummary,
  AgentConfigListItem,
  AgentDetailResponse,
  AgentLlmExecutionMode,
  AgentRevealedSecrets,
  AgentVersionSummary,
} from "@/types/agentConfig";
import { formatAuditActionLabel, getCategory } from "./catalog";
import { controlClass, focusClass, tabClass } from "./styles";

const detailPanelClass =
  "min-w-0 space-y-4 rounded-la-sm pt-2 focus-visible:ring-la-gold focus-visible:ring-offset-la-surface-1";
const drawerTransition = { type: "spring", damping: 28, stiffness: 260 } as const;

function extractApiError(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { error?: { message?: string }; message?: string } };
    message?: string;
  };
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("pt-BR");
}

export function AgentDetails({
  agent,
  onCloseAutoFocus,
  onAgentUpdated,
}: {
  readonly agent: AgentConfigListItem;
  readonly onCloseAutoFocus: (event: Event) => void;
  readonly onAgentUpdated?: (updated: AgentConfigListItem) => void;
}) {
  const reduceMotion = useReducedMotion();
  const onAgentUpdatedRef = useRef(onAgentUpdated);

  useEffect(() => {
    onAgentUpdatedRef.current = onAgentUpdated;
  }, [onAgentUpdated]);

  const [detail, setDetail] = useState<AgentDetailResponse | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Metadados editáveis
  const [nameInput, setNameInput] = useState(agent.name);
  const [descriptionInput, setDescriptionInput] = useState(agent.description);
  const [skillSummaryInput, setSkillSummaryInput] = useState(agent.skillSummary);
  const [llmModeInput, setLlmModeInput] = useState<AgentLlmExecutionMode>(
    agent.llmExecutionMode,
  );
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);

  // Segredos descriptografados apenas sob demanda (limpos ao fechar/trocar)
  const [revealed, setRevealed] = useState<AgentRevealedSecrets | null>(null);
  const [isRevealing, setIsRevealing] = useState(false);

  // Editor de rascunho
  const [draftInstructions, setDraftInstructions] = useState("");
  const [draftModel, setDraftModel] = useState("");
  const [draftTemperature, setDraftTemperature] = useState("");
  const [draftMaxTokens, setDraftMaxTokens] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [publishSummary, setPublishSummary] = useState("");

  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);

  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [rollbackTarget, setRollbackTarget] =
    useState<AgentVersionSummary | null>(null);

  const syncMetadataForm = useCallback((item: AgentConfigListItem) => {
    setNameInput(item.name);
    setDescriptionInput(item.description);
    setSkillSummaryInput(item.skillSummary);
    setLlmModeInput(item.llmExecutionMode);
  }, []);

  const loadDetail = useCallback(
    async (options?: { syncMetadata?: boolean; notifyParent?: boolean }) => {
      try {
        setIsLoadingDetail(true);
        setDetailError(null);
        const res = await agentConfigService.getAgentDetail(agent.agentKey);
        setDetail(res);
        if (options?.syncMetadata !== false) {
          syncMetadataForm(res.agent);
        }
        if (options?.notifyParent) {
          onAgentUpdatedRef.current?.(res.agent);
        }
      } catch (err) {
        setDetailError(
          extractApiError(err, "Erro ao carregar detalhes do agente."),
        );
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [agent.agentKey, syncMetadataForm],
  );

  useEffect(() => {
    void loadDetail();
    return () => {
      // Limpa qualquer instrução descriptografada da memória ao fechar ou trocar agente
      setRevealed(null);
      setDraftInstructions("");
      setDraftNotes("");
      setPublishSummary("");
    };
  }, [agent.agentKey, loadDetail]);

  const currentAgent = detail?.agent ?? agent;
  const versions: readonly AgentVersionSummary[] = detail?.versions ?? [];
  const auditLogs: readonly AgentAuditLogSummary[] = detail?.auditLogs ?? [];
  const encryptionConfigured = detail?.encryptionConfigured ?? true;

  const hydrateDraftEditor = (secrets: AgentRevealedSecrets) => {
    const sourceInstructions =
      secrets.draft?.instructions ?? secrets.published?.instructions ?? "";
    const sourceParams =
      secrets.draft?.llmParams ?? secrets.published?.llmParams;
    setDraftInstructions(sourceInstructions);
    setDraftModel(sourceParams?.model ?? "");
    setDraftTemperature(
      sourceParams?.temperature !== undefined
        ? String(sourceParams.temperature)
        : "",
    );
    setDraftMaxTokens(
      sourceParams?.maxTokens !== undefined
        ? String(sourceParams.maxTokens)
        : "",
    );
    setDraftNotes(secrets.draft?.notes ?? "");
  };

  const handleRevealSecrets = async () => {
    try {
      setIsRevealing(true);
      const secrets = await agentConfigService.revealSecrets(agent.agentKey);
      setRevealed(secrets);
      hydrateDraftEditor(secrets);
      await loadDetail({ syncMetadata: false, notifyParent: false });
    } catch (err) {
      toast.error(
        extractApiError(err, "Não foi possível descriptografar as instruções."),
      );
    } finally {
      setIsRevealing(false);
    }
  };

  const handleHideSecrets = () => {
    setRevealed(null);
    setDraftInstructions("");
    setDraftNotes("");
    setPublishSummary("");
  };

  const handleSaveMetadata = async () => {
    try {
      setIsSavingMetadata(true);
      const updated = await agentConfigService.updateMetadata(agent.agentKey, {
        name: nameInput.trim(),
        description: descriptionInput.trim(),
        skillSummary: skillSummaryInput.trim(),
        llmExecutionMode: llmModeInput,
      });
      onAgentUpdatedRef.current?.(updated);
      await loadDetail();
      toast.success("Metadados atualizados.");
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao atualizar metadados."));
    } finally {
      setIsSavingMetadata(false);
    }
  };

  const handleToggleActive = async () => {
    try {
      setIsSavingMetadata(true);
      const nextActive = !currentAgent.isActive;
      const updated = await agentConfigService.updateMetadata(agent.agentKey, {
        isActive: nextActive,
      });
      onAgentUpdatedRef.current?.(updated);
      await loadDetail();
      toast.success(
        nextActive
          ? "Agente ativado para uso pela plataforma."
          : "Agente desativado.",
      );
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao alterar status do agente."));
    } finally {
      setIsSavingMetadata(false);
    }
  };

  const buildLlmParamsPayload = () => {
    const params: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
    } = {};

    if (draftModel.trim()) {
      params.model = draftModel.trim();
    }
    if (draftTemperature.trim() !== "") {
      const parsedTemp = Number(draftTemperature);
      if (Number.isNaN(parsedTemp) || parsedTemp < 0 || parsedTemp > 2) {
        throw new Error("A temperatura deve estar entre 0 e 2.");
      }
      params.temperature = parsedTemp;
    }
    if (draftMaxTokens.trim() !== "") {
      const parsedTokens = Number(draftMaxTokens);
      if (
        !Number.isInteger(parsedTokens) ||
        parsedTokens < 64 ||
        parsedTokens > 64000
      ) {
        throw new Error("Max Tokens deve ser um inteiro entre 64 e 64000.");
      }
      params.maxTokens = parsedTokens;
    }

    return Object.keys(params).length > 0 ? params : undefined;
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    const cleanInstructions = draftInstructions.trim();
    if (cleanInstructions.length < 10) {
      toast.error("As instruções devem ter ao menos 10 caracteres.");
      return false;
    }

    let llmParams;
    try {
      llmParams = buildLlmParamsPayload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Parâmetros inválidos.");
      return false;
    }

    try {
      setIsSavingDraft(true);
      const updated = await agentConfigService.saveDraft(agent.agentKey, {
        instructions: cleanInstructions,
        llmParams,
        notes: draftNotes.trim() || undefined,
      });
      onAgentUpdatedRef.current?.(updated);
      setRevealed((prev) => ({
        agentKey: agent.agentKey,
        published: prev?.published,
        draft: {
          instructions: cleanInstructions,
          llmParams,
          notes: draftNotes.trim() || undefined,
          keyVersion: prev?.draft?.keyVersion || "ativa",
          updatedAt: updated.draftUpdatedAt || new Date().toISOString(),
        },
      }));
      await loadDetail({ syncMetadata: false, notifyParent: false });
      toast.success("Rascunho criptografado salvo.");
      return true;
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao salvar rascunho criptografado."));
      return false;
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handlePublishDraft = async () => {
    try {
      setIsPublishing(true);
      const result = await agentConfigService.publishDraft(agent.agentKey, {
        changeSummary: publishSummary.trim() || undefined,
      });
      setDetail(result);
      onAgentUpdatedRef.current?.(result.agent);
      setPublishSummary("");
      setConfirmPublishOpen(false);
      const publishedInstructions = draftInstructions.trim();
      const latestVersion = result.versions[0];
      const nextRevealed: AgentRevealedSecrets = {
        agentKey: agent.agentKey,
        published: {
          versionNumber:
            result.agent.publishedVersionNumber ??
            latestVersion?.versionNumber ??
            1,
          instructions: publishedInstructions,
          llmParams:
            result.agent.publishedLlmParams ?? latestVersion?.llmParams,
          keyVersion: latestVersion?.keyVersion || "ativa",
          publishedAt:
            latestVersion?.publishedAt || new Date().toISOString(),
        },
      };
      setRevealed(nextRevealed);
      hydrateDraftEditor(nextRevealed);
      toast.success(
        `Versão v${result.agent.publishedVersionNumber} publicada e criptografada.`,
      );
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao publicar versão."));
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    try {
      setIsDiscarding(true);
      const updated = await agentConfigService.discardDraft(agent.agentKey);
      onAgentUpdatedRef.current?.(updated);
      setConfirmDiscardOpen(false);
      const nextRevealed: AgentRevealedSecrets = {
        agentKey: agent.agentKey,
        published: revealed?.published,
      };
      setRevealed(nextRevealed);
      hydrateDraftEditor(nextRevealed);
      await loadDetail({ syncMetadata: false, notifyParent: false });
      toast.success("Rascunho descartado.");
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao descartar rascunho."));
    } finally {
      setIsDiscarding(false);
    }
  };

  const handleConfirmRollback = async () => {
    if (!rollbackTarget) return;
    try {
      setIsRollingBack(true);
      const result = await agentConfigService.rollbackVersion(agent.agentKey, {
        targetVersionNumber: rollbackTarget.versionNumber,
      });
      setDetail(result);
      onAgentUpdatedRef.current?.(result.agent);
      setRollbackTarget(null);
      if (revealed) {
        handleHideSecrets();
      }
      toast.success(
        `Rollback concluído: publicada v${result.agent.publishedVersionNumber}.`,
      );
    } catch (err) {
      toast.error(extractApiError(err, "Erro ao restaurar versão."));
    } finally {
      setIsRollingBack(false);
    }
  };

  return (
    <SheetPortal forceMount>
      <div className="fixed inset-0 z-[150] flex justify-end">
        <Overlay asChild>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
        </Overlay>
        <Content asChild onCloseAutoFocus={onCloseAutoFocus}>
          <motion.aside
            data-la-surface="dark"
            initial={reduceMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduceMotion ? undefined : { x: "100%" }}
            transition={drawerTransition}
            className="relative z-10 flex h-full w-full max-w-[46rem] flex-col overflow-y-auto border-l border-la-border-gold/55 bg-[#090D16] p-6 font-la-sans text-la-text-primary shadow-[-24px_0_64px_rgba(0,0,0,0.92)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-la-mono text-[0.6875rem] text-la-gold-light">
                    {currentAgent.agentKey}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-la-full border px-2 py-0.5 font-la-mono text-[0.625rem] font-semibold uppercase",
                      currentAgent.isActive
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-white/15 bg-white/5 text-la-text-muted",
                    )}
                  >
                    {currentAgent.isActive ? "Ativo" : "Inativo"}
                  </span>
                  {currentAgent.publishedVersionNumber ? (
                    <span className="rounded-la-full border border-la-border-gold/45 bg-la-gold-faint px-2 py-0.5 font-la-mono text-[0.625rem] font-semibold text-la-gold-light">
                      v{currentAgent.publishedVersionNumber} publicada
                    </span>
                  ) : (
                    <span className="rounded-la-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-la-mono text-[0.625rem] text-amber-200">
                      Sem versão publicada
                    </span>
                  )}
                </div>
                <SheetTitle className="mt-1.5 font-la-sans text-[1.25rem] font-semibold text-la-text-primary">
                  {currentAgent.name}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {currentAgent.description}
                </SheetDescription>
              </div>
              <SheetClose
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-la-md border border-white/12 bg-black/50 text-la-text-secondary hover:border-la-gold hover:text-la-text-primary",
                  focusClass,
                )}
                aria-label="Fechar detalhes"
              >
                <X aria-hidden="true" className="size-4" />
              </SheetClose>
            </header>

            {!encryptionConfigured ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-la-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
                <div>
                  <p className="font-semibold">
                    Chave de criptografia não configurada no backend
                  </p>
                  <p className="mt-0.5 text-amber-200/80">
                    Defina <code>AGENT_CONFIG_ENCRYPTION_KEYS</code> e{" "}
                    <code>AGENT_CONFIG_ACTIVE_KEY_VERSION</code> para salvar ou
                    publicar novas instruções criptografadas.
                  </p>
                </div>
              </div>
            ) : null}

            {isLoadingDetail && !detail ? (
              <div className="flex flex-1 items-center justify-center py-16">
                <Loader2 className="size-6 animate-spin text-la-gold" />
              </div>
            ) : detailError ? (
              <div className="mt-6 rounded-la-md border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200">
                {detailError}
              </div>
            ) : (
              <Tabs defaultValue="visao-geral" className="mt-5">
                <TabsList
                  aria-label="Detalhes do agente"
                  className="flex flex-wrap justify-start gap-2 rounded-none border-0 bg-transparent p-0"
                >
                  <TabsTrigger value="visao-geral" className={tabClass}>
                    Visão geral
                  </TabsTrigger>
                  <TabsTrigger value="skill" className={tabClass}>
                    <Lock aria-hidden="true" className="size-3.5" />
                    <span>Skill & Instruções</span>
                  </TabsTrigger>
                  <TabsTrigger value="versoes" className={tabClass}>
                    <History aria-hidden="true" className="size-3.5" />
                    <span>Versões & Auditoria ({versions.length})</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="visao-geral" className={detailPanelClass}>
                  <dl className="grid gap-4 rounded-la-md border border-la-border-subtle bg-la-surface-2 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-semibold text-la-text-muted">
                        Área de atuação
                      </dt>
                      <dd className="mt-1">
                        {getCategory(currentAgent.category)?.label}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-la-text-muted">
                        Porta de execução no Backend
                      </dt>
                      <dd className="mt-1 font-la-mono text-xs text-la-gold-light">
                        {currentAgent.targetPort}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-la-md border border-white/10 bg-black/35 p-4">
                    <div>
                      <p className="text-sm font-semibold text-la-text-primary">
                        Disponibilidade em produção
                      </p>
                      <p className="text-xs text-la-text-secondary">
                        {currentAgent.hasPublishedVersion
                          ? "Quando ativo, as funções de IA da plataforma leem a versão publicada deste agente."
                          : "Publique uma versão na aba Skill & Instruções antes de ativar."}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        isSavingMetadata ||
                        (!currentAgent.isActive &&
                          !currentAgent.hasPublishedVersion)
                      }
                      onClick={handleToggleActive}
                      className={cn(
                        "inline-flex min-h-[2.625rem] items-center gap-2 rounded-la-md border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        currentAgent.isActive
                          ? "border-red-500/35 bg-red-500/10 text-red-200 hover:bg-red-500/20"
                          : "border-la-border-gold/60 bg-la-gold-faint text-la-gold-light hover:bg-la-gold hover:text-la-text-inverse",
                        focusClass,
                      )}
                    >
                      {currentAgent.isActive ? "Desativar agente" : "Ativar agente"}
                    </button>
                  </div>

                  <div className="space-y-3 rounded-la-md border border-white/10 bg-black/35 p-4">
                    <h3 className="text-sm font-semibold text-la-text-primary">
                      Metadados operacionais (não confidenciais)
                    </h3>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-la-text-secondary">
                        Nome do agente
                      </label>
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className={cn("w-full px-3 text-sm", controlClass)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-la-text-secondary">
                        Finalidade
                      </label>
                      <textarea
                        rows={2}
                        value={descriptionInput}
                        onChange={(e) => setDescriptionInput(e.target.value)}
                        className={cn("w-full p-3 text-sm", controlClass)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-la-text-secondary">
                        Resumo da capacidade
                      </label>
                      <textarea
                        rows={2}
                        value={skillSummaryInput}
                        onChange={(e) => setSkillSummaryInput(e.target.value)}
                        className={cn("w-full p-3 text-sm", controlClass)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-la-text-secondary">
                        Modo de execução (rollout DE-06)
                      </label>
                      <select
                        value={llmModeInput}
                        onChange={(e) =>
                          setLlmModeInput(
                            e.target.value as AgentLlmExecutionMode,
                          )
                        }
                        className={cn("w-full px-3 text-sm", controlClass)}
                      >
                        <option value="stub">
                          Stub determinístico (padrão seguro antes do rollout LLM)
                        </option>
                        <option value="llm">
                          LLM real (requer LLM_EXECUTION_ENABLED=true e versão publicada)
                        </option>
                      </select>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={isSavingMetadata}
                        onClick={handleSaveMetadata}
                        className={cn(
                          "inline-flex min-h-[2.625rem] items-center gap-2 rounded-la-md bg-la-gold px-4 py-2 text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light disabled:opacity-50",
                          focusClass,
                        )}
                      >
                        {isSavingMetadata ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Save className="size-3.5" />
                        )}
                        <span>Salvar metadados</span>
                      </button>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="skill" className={detailPanelClass}>
                  {!revealed ? (
                    <div className="flex flex-col items-center justify-center rounded-la-xl border border-la-border-gold/35 bg-[#0B0F18]/90 p-8 text-center">
                      <div className="flex size-12 items-center justify-center rounded-full border border-la-border-gold/45 bg-la-gold-faint">
                        <KeyRound className="size-5 text-la-gold" />
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-la-text-primary">
                        Instruções protegidas com AES-256-GCM
                      </h3>
                      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-la-text-secondary">
                        As instruções deste agente permanecem ocultas por padrão e
                        são armazenadas criptografadas no banco. Ao revelar, o
                        servidor valida sua permissão de OWNER/ADMIN da Altaire e
                        registra o acesso na trilha de auditoria.
                      </p>
                      <button
                        type="button"
                        disabled={isRevealing}
                        onClick={handleRevealSecrets}
                        className={cn(
                          "mt-5 inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-4 py-2 text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light disabled:opacity-50",
                          focusClass,
                        )}
                      >
                        {isRevealing ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                        <span>Revelar / Editar instruções</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-la-md border border-la-border-gold/40 bg-la-gold-faint px-3.5 py-2.5 text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-la-gold-light">
                          <ShieldCheck className="size-4 text-la-gold" />
                          Modo de leitura e edição autorizado (sem cache)
                        </span>
                        <button
                          type="button"
                          onClick={handleHideSecrets}
                          className={cn(
                            "inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-la-sm border border-white/15 bg-black/50 px-2.5 py-1 text-xs font-semibold text-la-text-primary hover:border-la-gold",
                            focusClass,
                          )}
                        >
                          <EyeOff className="size-3.5" />
                          <span>Ocultar instruções</span>
                        </button>
                      </div>

                      {revealed.published ? (
                        <section className="space-y-2 rounded-la-md border border-la-border-subtle bg-la-surface-2 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-la-text-primary">
                              Versão Publicada (v
                              {revealed.published.versionNumber})
                            </h3>
                            <span className="font-la-mono text-[0.6875rem] text-la-text-muted">
                              Chave {revealed.published.keyVersion} ·{" "}
                              {formatDateTime(revealed.published.publishedAt)}
                            </span>
                          </div>
                          <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap break-words rounded-la-sm border border-white/10 bg-black/50 p-3 font-la-mono text-xs leading-relaxed text-la-text-secondary">
                            {revealed.published.instructions}
                          </pre>
                        </section>
                      ) : (
                        <div className="rounded-la-md border border-white/10 bg-black/35 p-3 text-xs text-la-text-secondary">
                          Nenhuma versão publicada ainda. Salve um rascunho abaixo
                          e publique a versão v1.
                        </div>
                      )}

                      <section className="space-y-3 rounded-la-md border border-white/12 bg-black/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-la-text-primary">
                            Rascunho de Instruções
                          </h3>
                          {currentAgent.hasDraft ? (
                            <span className="font-la-mono text-[0.6875rem] text-amber-300">
                              Rascunho pendente ·{" "}
                              {formatDateTime(currentAgent.draftUpdatedAt)}
                            </span>
                          ) : (
                            <span className="font-la-mono text-[0.6875rem] text-la-text-muted">
                              Novo rascunho
                            </span>
                          )}
                        </div>

                        <textarea
                          rows={10}
                          value={draftInstructions}
                          onChange={(e) => setDraftInstructions(e.target.value)}
                          placeholder="Escreva aqui o system prompt completo deste agente..."
                          className={cn(
                            "w-full p-3 font-la-mono text-xs leading-relaxed",
                            controlClass,
                          )}
                        />

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div className="space-y-1">
                            <label className="block text-[0.6875rem] font-medium text-la-text-secondary">
                              Modelo LLM (opcional)
                            </label>
                            <input
                              type="text"
                              value={draftModel}
                              onChange={(e) => setDraftModel(e.target.value)}
                              placeholder="ex: openai/gpt-4o-mini"
                              className={cn("w-full px-2.5 text-xs", controlClass)}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[0.6875rem] font-medium text-la-text-secondary">
                              Temperatura (0 – 2)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="2"
                              value={draftTemperature}
                              onChange={(e) =>
                                setDraftTemperature(e.target.value)
                              }
                              placeholder="0.4"
                              className={cn("w-full px-2.5 text-xs", controlClass)}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[0.6875rem] font-medium text-la-text-secondary">
                              Max Tokens
                            </label>
                            <input
                              type="number"
                              min="64"
                              max="64000"
                              value={draftMaxTokens}
                              onChange={(e) => setDraftMaxTokens(e.target.value)}
                              placeholder="4096"
                              className={cn("w-full px-2.5 text-xs", controlClass)}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <label className="block text-[0.6875rem] font-medium text-la-text-secondary">
                              Notas do rascunho (opcional)
                            </label>
                            <input
                              type="text"
                              value={draftNotes}
                              onChange={(e) => setDraftNotes(e.target.value)}
                              placeholder="Ex.: Ajuste de tom e estrutura JSON"
                              className={cn("w-full px-2.5 text-xs", controlClass)}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[0.6875rem] font-medium text-la-text-secondary">
                              Resumo para publicação (opcional)
                            </label>
                            <input
                              type="text"
                              value={publishSummary}
                              onChange={(e) => setPublishSummary(e.target.value)}
                              placeholder="Motivo da nova versão"
                              className={cn("w-full px-2.5 text-xs", controlClass)}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                          <div className="flex flex-wrap gap-2">
                            {currentAgent.hasDraft ? (
                              <button
                                type="button"
                                disabled={isDiscarding || isSavingDraft}
                                onClick={() => setConfirmDiscardOpen(true)}
                                className={cn(
                                  "inline-flex min-h-[2.625rem] items-center gap-1.5 rounded-la-md border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20 disabled:opacity-50",
                                  focusClass,
                                )}
                              >
                                <Trash2 className="size-3.5" />
                                <span>Descartar rascunho</span>
                              </button>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={
                                isSavingDraft ||
                                isPublishing ||
                                !encryptionConfigured
                              }
                              onClick={() => void handleSaveDraft()}
                              className={cn(
                                "inline-flex min-h-[2.625rem] items-center gap-1.5 rounded-la-md border border-la-border-gold/60 bg-la-gold-faint px-3.5 py-2 text-xs font-semibold text-la-gold-light hover:border-la-gold disabled:opacity-50",
                                focusClass,
                              )}
                            >
                              {isSavingDraft ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Save className="size-3.5" />
                              )}
                              <span>Salvar rascunho</span>
                            </button>

                            <button
                              type="button"
                              disabled={
                                isPublishing ||
                                isSavingDraft ||
                                !currentAgent.hasDraft ||
                                !encryptionConfigured
                              }
                              onClick={() => setConfirmPublishOpen(true)}
                              className={cn(
                                "inline-flex min-h-[2.625rem] items-center gap-1.5 rounded-la-md bg-la-gold px-4 py-2 text-xs font-bold text-la-text-inverse hover:bg-la-gold-light disabled:cursor-not-allowed disabled:opacity-50",
                                focusClass,
                              )}
                            >
                              <UploadCloud className="size-3.5" />
                              <span>Publicar versão</span>
                            </button>
                          </div>
                        </div>
                      </section>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="versoes" className={detailPanelClass}>
                  <section className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-la-text-primary">
                      Histórico imutável de versões publicadas
                    </h3>
                    {versions.length === 0 ? (
                      <p className="rounded-la-md border border-white/10 bg-black/35 p-4 text-xs text-la-text-secondary">
                        Nenhuma versão publicada até o momento.
                      </p>
                    ) : (
                      <ul className="divide-y divide-white/10 overflow-hidden rounded-la-md border border-la-border-subtle bg-la-surface-2 text-xs">
                        {versions.map((ver) => {
                          const isCurrent =
                            ver.versionNumber ===
                            currentAgent.publishedVersionNumber;
                          return (
                            <li
                              key={ver.versionNumber}
                              className="flex flex-wrap items-center justify-between gap-3 p-4"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-la-mono font-bold text-la-text-primary">
                                    v{ver.versionNumber}
                                  </span>
                                  {isCurrent ? (
                                    <span className="inline-flex items-center gap-1 rounded-la-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-la-mono text-[0.625rem] text-emerald-300">
                                      <CheckCircle2 className="size-3" />
                                      Ativa
                                    </span>
                                  ) : null}
                                  <span className="rounded-la-sm border border-white/10 bg-black/40 px-1.5 py-0.5 font-la-mono text-[0.625rem] text-la-text-muted">
                                    {ver.sourceAction === "ROLLBACK"
                                      ? `Rollback de v${ver.rolledBackFromVersion}`
                                      : "Publicação"}{" "}
                                    · chave {ver.keyVersion}
                                  </span>
                                </div>
                                {ver.changeSummary ? (
                                  <p className="text-la-text-secondary">
                                    {ver.changeSummary}
                                  </p>
                                ) : null}
                                <p className="font-la-mono text-[0.6875rem] text-la-text-muted">
                                  {ver.publishedByEmail || "Altaire Admin"} ·{" "}
                                  {formatDateTime(ver.publishedAt)}
                                </p>
                              </div>

                              {!isCurrent ? (
                                <button
                                  type="button"
                                  disabled={!encryptionConfigured}
                                  onClick={() => setRollbackTarget(ver)}
                                  className={cn(
                                    "inline-flex min-h-[2.375rem] items-center gap-1.5 rounded-la-md border border-la-border-gold/55 bg-la-gold-faint px-3 py-1.5 text-xs font-semibold text-la-gold-light hover:bg-la-gold hover:text-la-text-inverse disabled:opacity-50",
                                    focusClass,
                                  )}
                                >
                                  <RotateCcw className="size-3.5" />
                                  <span>Restaurar versão</span>
                                </button>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  <section className="space-y-2.5 pt-2">
                    <h3 className="text-sm font-semibold text-la-text-primary">
                      Trilha de auditoria administrativa
                    </h3>
                    {auditLogs.length === 0 ? (
                      <p className="rounded-la-md border border-white/10 bg-black/35 p-4 text-xs text-la-text-secondary">
                        Nenhum evento registrado ainda.
                      </p>
                    ) : (
                      <ul className="divide-y divide-white/10 overflow-hidden rounded-la-md border border-white/10 bg-black/35 text-xs">
                        {auditLogs.map((log) => (
                          <li
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                          >
                            <div>
                              <span className="font-semibold text-la-text-primary">
                                {formatAuditActionLabel(log.action)}
                              </span>
                              {log.versionNumber ? (
                                <span className="ml-2 font-la-mono text-la-gold-light">
                                  v{log.versionNumber}
                                </span>
                              ) : null}
                              <p className="text-[0.6875rem] text-la-text-muted">
                                {log.actorEmail} ({log.actorRole})
                              </p>
                            </div>
                            <span className="font-la-mono text-[0.6875rem] text-la-text-muted">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </TabsContent>
              </Tabs>
            )}

            <ConfirmActionDialog
              open={confirmPublishOpen}
              onOpenChange={setConfirmPublishOpen}
              variant="default"
              title={`Publicar nova versão de "${currentAgent.name}"?`}
              description="O rascunho atual será criptografado como uma nova versão imutável e passará a ser utilizado pelas funções de IA quando o agente estiver ativo."
              confirmLabel="Confirmar publicação"
              isLoading={isPublishing}
              onConfirm={handlePublishDraft}
            />

            <ConfirmActionDialog
              open={confirmDiscardOpen}
              onOpenChange={setConfirmDiscardOpen}
              variant="destructive"
              title="Descartar rascunho pendente?"
              description="As alterações não publicadas do rascunho serão removidas permanentemente. A versão publicada atual permanecerá intacta."
              confirmLabel="Descartar rascunho"
              isLoading={isDiscarding}
              onConfirm={handleDiscardDraft}
            />

            <ConfirmActionDialog
              open={Boolean(rollbackTarget)}
              onOpenChange={(open) => {
                if (!open) setRollbackTarget(null);
              }}
              variant="default"
              title={`Restaurar instruções da versão v${rollbackTarget?.versionNumber ?? ""}?`}
              description="Será criada uma nova versão publicada contendo exatamente as instruções criptografadas da versão selecionada, preservando o histórico imutável."
              confirmLabel="Restaurar versão"
              isLoading={isRollingBack}
              onConfirm={handleConfirmRollback}
            />
          </motion.aside>
        </Content>
      </div>
    </SheetPortal>
  );
}
