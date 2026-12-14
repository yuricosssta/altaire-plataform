"use client";

import React, { useEffect, useState, type FormEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  AlertTriangle,
  Building2,
  FolderKanban,
  HardDrive,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import {
  removeCompanyFromList,
  selectCompanyBrands,
  selectCurrentCompany,
  updateCompanyInList,
} from "@/lib/redux/slices/companySlice";
import { AppDispatch } from "@/lib/redux/store";
import {
  apiDeleteCompany,
  apiUpdateCompany,
} from "@/lib/services/companyService";
import { editorialService } from "@/lib/services/editorialService";
import { scriptsService } from "@/lib/services/scriptsService";
import { storageService } from "@/lib/services/storageService";
import { formatCnpjInput } from "@/lib/utils";

function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  const error = err as {
    response?: { data?: { error?: { message?: string }; message?: string } };
    message?: string;
  };
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export function CompanyGeneralTab() {
  const dispatch = useDispatch<AppDispatch>();
  const currentCompany = useSelector(selectCurrentCompany);
  const brands = useSelector(selectCompanyBrands);

  const [name, setName] = useState("");
  const [acronym, setAcronym] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [projectsCount, setProjectsCount] = useState(0);
  const [publicationsCount, setPublicationsCount] = useState(0);
  const [storageUsedBytes, setStorageUsedBytes] = useState(0);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);

  useEffect(() => {
    if (currentCompany) {
      setName(currentCompany.name || "");
      setAcronym(currentCompany.acronym || "");
      setCnpj(formatCnpjInput(currentCompany.cnpj || ""));
    }
  }, [currentCompany]);

  useEffect(() => {
    if (!currentCompany?._id) return;
    let cancelled = false;
    setIsLoadingMetrics(true);
    Promise.all([
      editorialService.listProjects().catch(() => []),
      scriptsService.listPublications().catch(() => []),
      storageService.getAssets().catch(() => ({ storageUsed: 0 })),
    ])
      .then(([projs, pubs, storage]) => {
        if (cancelled) return;
        setProjectsCount(Array.isArray(projs) ? projs.length : 0);
        setPublicationsCount(Array.isArray(pubs) ? pubs.length : 0);
        setStorageUsedBytes(
          Number(storage?.storageUsed ?? currentCompany.storageUsed ?? 0)
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMetrics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentCompany?._id, currentCompany?.storageUsed]);

  if (!currentCompany) return null;

  const canManage = Boolean(currentCompany.isCompanyManager);
  const hasChanges =
    name.trim() !== (currentCompany.name || "").trim() ||
    acronym.trim().toUpperCase() !==
      (currentCompany.acronym || "").trim().toUpperCase() ||
    cnpj.trim() !== formatCnpjInput(currentCompany.cnpj || "").trim();

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;

    if (name.trim().length < 2) {
      toast.error("O nome da empresa deve ter pelo menos 2 caracteres.");
      return;
    }

    try {
      setIsSaving(true);
      const updated = await apiUpdateCompany(currentCompany._id, {
        name: name.trim(),
        acronym: acronym.trim().toUpperCase(),
        cnpj: cnpj.trim(),
      });
      dispatch(updateCompanyInList({ ...updated, _id: currentCompany._id }));
      toast.success("Dados da empresa atualizados com sucesso.");
    } catch (err) {
      toast.error(extractErrorMessage(err, "Erro ao atualizar empresa."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDeleteCompany = async () => {
    if (!canManage) return;

    try {
      setIsDeleting(true);
      await apiDeleteCompany(currentCompany._id);
      dispatch(removeCompanyFromList(currentCompany._id));
      toast.success(`Empresa "${currentCompany.name}" removida com sucesso.`);
      setConfirmDeleteOpen(false);
    } catch (err) {
      toast.error(
        extractErrorMessage(err, "Não foi possível excluir a empresa.")
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="flex flex-col gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <div>
              <h2 className="font-la-sans text-base font-bold text-la-text-primary">
                Dados Cadastrais da Empresa
              </h2>
              <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
                {canManage
                  ? "Atualize o nome, sigla e CNPJ utilizados na operação e nos relatórios."
                  : "Visualização somente leitura. Apenas gestores da empresa podem editar."}
              </p>
            </div>
            <Building2 className="h-4 w-4 shrink-0 text-la-gold" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                Nome da Empresa *
              </span>
              <input
                type="text"
                required
                minLength={2}
                disabled={!canManage}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[2.75rem] rounded-la-md border border-white/12 bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:cursor-not-allowed disabled:opacity-60"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                Sigla *
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={4}
                disabled={!canManage}
                value={acronym}
                onChange={(e) => setAcronym(e.target.value.toUpperCase())}
                className="min-h-[2.75rem] rounded-la-md border border-white/12 bg-black/50 px-3.5 font-la-mono text-sm uppercase text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:cursor-not-allowed disabled:opacity-60"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              CNPJ (Opcional)
            </span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="00.000.000/0001-00"
              disabled={!canManage}
              value={cnpj}
              onChange={(e) => setCnpj(formatCnpjInput(e.target.value))}
              className="min-h-[2.75rem] rounded-la-md border border-white/12 bg-black/50 px-3.5 font-la-mono text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:cursor-not-allowed disabled:opacity-60"
            />
            <span className="font-la-sans text-xs text-la-text-muted">
              Aceita números ou formato 00.000.000/0001-00. Deixe vazio para
              remover.
            </span>
          </label>

          {canManage ? (
            <div className="flex justify-end border-t border-white/10 pt-4">
              <button
                type="submit"
                disabled={isSaving || !hasChanges}
                className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-5 py-2 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Salvar alterações</span>
              </button>
            </div>
          ) : null}
        </form>

        <section className="flex flex-col justify-between gap-5 rounded-la-xl border border-la-border-gold/45 bg-[#0B0F18]/95 p-6 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-la-full border border-la-gold/55 bg-la-gold-faint px-3 py-0.5 font-la-mono text-[0.6875rem] font-semibold uppercase text-la-gold-light">
                <Sparkles className="h-3 w-3 text-la-gold" />
                <span>Plano {currentCompany.plan || "FREE"}</span>
              </span>
              <span className="font-la-mono text-xs text-emerald-400">
                ● {currentCompany.status === "active" ? "Empresa ativa" : currentCompany.status}
              </span>
            </div>

            <h3 className="mt-3 font-la-sans text-base font-bold text-la-text-primary">
              Resumo da Operação
            </h3>
            <p className="mt-1 font-la-sans text-xs leading-relaxed text-la-text-secondary">
              Indicadores atuais de marcas, projetos editoriais e armazenamento
              vinculados a {currentCompany.name}.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-la-lg border border-white/10 bg-black/45 p-3.5">
                <span className="font-la-mono text-[0.625rem] uppercase text-la-text-muted">
                  Marcas Cadastradas
                </span>
                <p className="mt-1 font-la-mono text-base font-bold text-la-gold-light">
                  {brands.length}
                </p>
              </div>
              <div className="rounded-la-lg border border-white/10 bg-black/45 p-3.5">
                <span className="inline-flex items-center gap-1 font-la-mono text-[0.625rem] uppercase text-la-text-muted">
                  <FolderKanban className="h-3 w-3" />
                  <span>Projetos Ativos</span>
                </span>
                {isLoadingMetrics ? (
                  <div
                    aria-label="Carregando projetos ativos"
                    className="mt-1.5 h-5 w-12 animate-pulse rounded bg-white/10"
                  />
                ) : (
                  <p className="mt-1 font-la-mono text-base font-bold text-la-gold-light">
                    {projectsCount}
                  </p>
                )}
              </div>
              <div className="rounded-la-lg border border-white/10 bg-black/45 p-3.5">
                <span className="font-la-mono text-[0.625rem] uppercase text-la-text-muted">
                  Roteiros e Ativos
                </span>
                {isLoadingMetrics ? (
                  <div
                    aria-label="Carregando roteiros e ativos"
                    className="mt-1.5 h-5 w-12 animate-pulse rounded bg-white/10"
                  />
                ) : (
                  <p className="mt-1 font-la-mono text-base font-bold text-la-gold-light">
                    {publicationsCount}
                  </p>
                )}
              </div>
              <div className="rounded-la-lg border border-white/10 bg-black/45 p-3.5">
                <span className="inline-flex items-center gap-1 font-la-mono text-[0.625rem] uppercase text-la-text-muted">
                  <HardDrive className="h-3 w-3" />
                  <span>Acervo em Disco</span>
                </span>
                {isLoadingMetrics ? (
                  <div
                    aria-label="Carregando armazenamento em disco"
                    className="mt-1.5 h-5 w-16 animate-pulse rounded bg-white/10"
                  />
                ) : (
                  <p className="mt-1 font-la-mono text-base font-bold text-la-gold-light">
                    {formatStorageBytes(storageUsedBytes)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <p className="rounded-la-md border border-white/8 bg-black/35 px-3.5 py-2.5 font-la-sans text-xs text-la-text-muted">
            O plano e o provisionamento desta empresa são gerenciados pela
            equipe Altaire junto ao titular responsável.
          </p>
        </section>
      </div>

      {canManage ? (
        <section className="rounded-la-xl border border-red-500/30 bg-red-500/5 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="flex items-center gap-2 font-la-sans text-sm font-bold text-red-200">
                <AlertTriangle className="h-4 w-4 text-red-400" />
                <span>Zona de Risco — Encerramento da Empresa</span>
              </h3>
              <p className="mt-1 font-la-sans text-xs text-la-text-secondary">
                A exclusão remove o acesso de todos os membros a{" "}
                <strong className="text-la-text-primary">
                  {currentCompany.name}
                </strong>
                . Empresas com marcas ativas não podem ser excluídas.
              </p>
            </div>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex min-h-[2.75rem] shrink-0 items-center justify-center rounded-la-md border border-red-500/40 bg-red-500/20 px-4 py-2 font-la-sans text-xs font-bold text-red-100 transition-colors hover:bg-red-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
            >
              {isDeleting ? "Excluindo..." : "Excluir Empresa"}
            </button>
          </div>

          <ConfirmActionDialog
            open={confirmDeleteOpen}
            onOpenChange={setConfirmDeleteOpen}
            title={`Excluir "${currentCompany.name}"?`}
            description="A exclusão remove o acesso de todos os membros desta empresa. Empresas que ainda possuem marcas ativas não podem ser excluídas."
            confirmLabel="Excluir Empresa"
            isLoading={isDeleting}
            onConfirm={handleConfirmDeleteCompany}
          />
        </section>
      ) : null}
    </div>
  );
}
