"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  ShieldAlert,
  Tag,
  Trash2,
  UserPlus,
} from "lucide-react";
import { clsx } from "clsx";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  selectAllCompanies,
  selectCompanyBrands,
  selectCurrentCompany,
} from "@/lib/redux/slices/companySlice";
import { RootState } from "@/lib/redux/store";
import {
  apiAddCompanyMember,
  apiCreateCompanyFunction,
  apiDeleteCompanyFunction,
  apiGetCompanyFunctions,
  apiGetCompanyMembers,
  apiRemoveCompanyMember,
  apiUpdateCompanyFunction,
  apiUpdateCompanyMember,
} from "@/lib/services/companyService";
import { editorialService } from "@/lib/services/editorialService";
import { ICompanyFunction, ICompanyMember } from "@/types/company";
import { RoleLabels, RoleType } from "@/types/organization";

interface ProjectOption {
  id: string;
  name: string;
}

type CompanyMemberRole = "MEMBER" | "CLIENT" | "EXTERNAL";
type MemberRoleFilter = "TODOS" | RoleType;

const ROLE_FILTER_OPTIONS: readonly {
  readonly value: MemberRoleFilter;
  readonly label: string;
}[] = [
  { value: "TODOS", label: "Todos os perfis" },
  { value: "OWNER", label: "Proprietário" },
  { value: "ADMIN", label: "Administrador" },
  { value: "MEMBER", label: "Membro" },
  { value: "CLIENT", label: "Cliente" },
  { value: "EXTERNAL", label: "Membro Externo" },
] as const;

function extractErrorMessage(error: unknown, fallback: string): string {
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

export function OrganizationPeople() {
  const allCompanies = useSelector(selectAllCompanies);
  const currentCompany = useSelector(selectCurrentCompany);
  const brands = useSelector(selectCompanyBrands);
  const token = useSelector((state: RootState) => state.auth.token);
  const loggedUser = useSelector((state: RootState) => state.auth.user);
  const loggedUserId =
    loggedUser?.sub ||
    (loggedUser as { _id?: string } | null | undefined)?._id;

  const companyId = currentCompany?._id;
  const canManageCompany = Boolean(currentCompany?.isCompanyManager);
  const otherManagedCompanies = useMemo(
    () =>
      allCompanies.filter(
        (c) => c.isCompanyManager && String(c._id) !== String(companyId)
      ),
    [allCompanies, companyId]
  );

  const [members, setMembers] = useState<ICompanyMember[]>([]);
  const [companyFunctions, setCompanyFunctions] = useState<ICompanyFunction[]>(
    []
  );
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [auxLoadWarning, setAuxLoadWarning] = useState<string | null>(null);

  /* Filtros da tabela */
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<MemberRoleFilter>("TODOS");

  /* Modal de adicionar membro */
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createErrors, setCreateErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    password: string;
    role: CompanyMemberRole;
    brandIds: string[];
    allowedProjects: string[];
    functionId: string;
    additionalCompanyIds: string[];
  }>({
    name: "",
    email: "",
    password: "",
    role: "MEMBER",
    brandIds: [],
    allowedProjects: [],
    functionId: "",
    additionalCompanyIds: [],
  });

  /* Modal de edição do membro */
  const [editingMember, setEditingMember] = useState<ICompanyMember | null>(
    null
  );
  const [editRole, setEditRole] = useState<CompanyMemberRole>("MEMBER");
  const [editBrandIds, setEditBrandIds] = useState<string[]>([]);
  const [editAllowedProjects, setEditAllowedProjects] = useState<string[]>([]);
  const [editFunctionId, setEditFunctionId] = useState<string>("");
  const [isUpdatingAction, setIsUpdatingAction] = useState(false);
  const [confirmRemoveMemberOpen, setConfirmRemoveMemberOpen] = useState(false);

  /* Modal de funções internas */
  const [isFunctionsModalOpen, setIsFunctionsModalOpen] = useState(false);
  const [functionForm, setFunctionForm] = useState({
    name: "",
    description: "",
  });
  const [editingFunctionId, setEditingFunctionId] = useState<string | null>(
    null
  );
  const [isSavingFunction, setIsSavingFunction] = useState(false);
  const [deletingFunctionId, setDeletingFunctionId] = useState<string | null>(
    null
  );
  const [functionPendingDelete, setFunctionPendingDelete] =
    useState<ICompanyFunction | null>(null);
  const [functionFeedback, setFunctionFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!companyId || !canManageCompany) {
      setMembers([]);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const data = await apiGetCompanyMembers(companyId);
      setMembers(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Erro ao buscar membros da empresa.")
      );
    } finally {
      setIsLoading(false);
    }
  }, [companyId, canManageCompany]);

  const fetchAuxiliaryData = useCallback(async () => {
    if (!companyId) return;
    const warnings: string[] = [];

    const [fnsResult, projectsResult] = await Promise.allSettled([
      apiGetCompanyFunctions(companyId),
      editorialService.listProjects(),
    ]);

    if (fnsResult.status === "fulfilled") {
      setCompanyFunctions(Array.isArray(fnsResult.value) ? fnsResult.value : []);
    } else {
      warnings.push("catálogo de funções");
    }

    if (projectsResult.status === "fulfilled") {
      const list = projectsResult.value;
      setProjects(
        (list || []).map((p) => ({
          id: String(p.id),
          name: String(p.name || "Projeto Editorial"),
        }))
      );
    } else {
      warnings.push("lista de projetos");
    }

    setAuxLoadWarning(
      warnings.length > 0
        ? `Não foi possível carregar: ${warnings.join(" e ")}. Tente reabrir ou recarregar.`
        : null
    );
  }, [companyId]);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      brandIds: [],
      allowedProjects: [],
      functionId: "",
      additionalCompanyIds: [],
    }));
  }, [companyId]);

  useEffect(() => {
    if (token && companyId) {
      void fetchMembers();
      void fetchAuxiliaryData();
    } else {
      setIsLoading(false);
    }
  }, [token, companyId, fetchMembers, fetchAuxiliaryData]);

  const selectedCreateFunction = useMemo(
    () =>
      companyFunctions.find((fn) => fn._id === formData.functionId) || null,
    [companyFunctions, formData.functionId]
  );

  const selectedEditFunction = useMemo(
    () => companyFunctions.find((fn) => fn._id === editFunctionId) || null,
    [companyFunctions, editFunctionId]
  );

  const filteredMembers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return members.filter((member) => {
      const roleKey = String(member.role || "MEMBER").toUpperCase() as RoleType;
      if (roleFilter !== "TODOS" && roleKey !== roleFilter) {
        return false;
      }
      if (!query) return true;
      return (
        member.name?.toLowerCase().includes(query) ||
        member.email?.toLowerCase().includes(query) ||
        member.membership.customFunction?.name?.toLowerCase().includes(query)
      );
    });
  }, [members, roleFilter, searchTerm]);

  const toggleInList = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const resetCreateModal = () => {
    setFormData({
      name: "",
      email: "",
      password: "",
      role: "MEMBER",
      brandIds: [],
      allowedProjects: [],
      functionId: "",
      additionalCompanyIds: [],
    });
    setCreateErrors({});
    setShowCreatePassword(false);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;

    const errors: { name?: string; email?: string; password?: string } = {};
    if (formData.name.trim().length < 2) {
      errors.name = "Informe o nome completo (mínimo de 2 caracteres).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = "Informe um e-mail válido.";
    }
    if (formData.password.trim().length > 0 && formData.password.trim().length < 6) {
      errors.password = "A senha provisória deve ter pelo menos 6 caracteres.";
    }

    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      toast.error(
        errors.name || errors.email || errors.password || "Verifique os campos."
      );
      return;
    }
    setCreateErrors({});

    try {
      setIsSubmitting(true);
      const res = await apiAddCompanyMember(companyId, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        ...(formData.password.trim()
          ? { password: formData.password.trim() }
          : {}),
        role: formData.role,
        brandIds: formData.role === "MEMBER" ? formData.brandIds : [],
        allowedProjects:
          formData.role === "CLIENT" || formData.role === "EXTERNAL"
            ? formData.allowedProjects
            : [],
        functionId: formData.functionId || null,
        additionalCompanyIds: formData.additionalCompanyIds,
      });

      resetCreateModal();
      setIsAddMemberOpen(false);
      await fetchMembers();
      toast.success(
        res?.message || "Membro adicionado à empresa com sucesso!"
      );
    } catch (error) {
      toast.error(extractErrorMessage(error, "Erro ao adicionar membro."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateMember = async () => {
    if (!editingMember || !companyId) return;
    try {
      setIsUpdatingAction(true);
      const isGlobalAdmin =
        editingMember.role === "OWNER" || editingMember.role === "ADMIN";
      await apiUpdateCompanyMember(companyId, editingMember._id, {
        ...(!isGlobalAdmin ? { role: editRole } : {}),
        brandIds: editRole === "MEMBER" ? editBrandIds : [],
        allowedProjects:
          editRole === "CLIENT" || editRole === "EXTERNAL"
            ? editAllowedProjects
            : [],
        functionId: editFunctionId || null,
      });
      setEditingMember(null);
      await fetchMembers();
      toast.success("Vínculo e permissões atualizados!");
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Erro ao atualizar vínculo e função.")
      );
    } finally {
      setIsUpdatingAction(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!editingMember || !companyId) return;

    try {
      setIsUpdatingAction(true);
      await apiRemoveCompanyMember(companyId, editingMember._id);
      setConfirmRemoveMemberOpen(false);
      setEditingMember(null);
      await fetchMembers();
      toast.success("Membro removido da empresa.");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Erro ao remover usuário."));
    } finally {
      setIsUpdatingAction(false);
    }
  };

  const resetFunctionForm = () => {
    setFunctionForm({ name: "", description: "" });
    setEditingFunctionId(null);
  };

  const handleSaveFunction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !functionForm.name.trim() || !functionForm.description.trim())
      return;

    try {
      setIsSavingFunction(true);
      setFunctionFeedback(null);

      if (editingFunctionId) {
        await apiUpdateCompanyFunction(companyId, editingFunctionId, {
          name: functionForm.name.trim(),
          description: functionForm.description.trim(),
        });
        const msg = "Função atualizada com sucesso.";
        setFunctionFeedback({ type: "success", text: msg });
        toast.success(msg);
      } else {
        await apiCreateCompanyFunction(companyId, {
          name: functionForm.name.trim(),
          description: functionForm.description.trim(),
        });
        const msg = "Função cadastrada com sucesso.";
        setFunctionFeedback({ type: "success", text: msg });
        toast.success(msg);
      }

      resetFunctionForm();
      await Promise.all([fetchAuxiliaryData(), fetchMembers()]);
    } catch (error) {
      const msg = extractErrorMessage(error, "Erro ao salvar função.");
      setFunctionFeedback({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setIsSavingFunction(false);
    }
  };

  const handleConfirmDeleteFunction = async () => {
    if (!companyId || !functionPendingDelete) return;
    const fn = functionPendingDelete;

    try {
      setDeletingFunctionId(fn._id);
      setFunctionFeedback(null);
      await apiDeleteCompanyFunction(companyId, fn._id);
      if (editingFunctionId === fn._id) {
        resetFunctionForm();
      }
      const msg = `Função "${fn.name}" removida com sucesso.`;
      setFunctionFeedback({ type: "success", text: msg });
      toast.success(msg);
      setFunctionPendingDelete(null);
      await fetchAuxiliaryData();
    } catch (error) {
      const msg = extractErrorMessage(
        error,
        "Não foi possível excluir esta função."
      );
      setFunctionFeedback({ type: "error", text: msg });
      toast.error(msg);
      setFunctionPendingDelete(null);
    } finally {
      setDeletingFunctionId(null);
    }
  };

  if (!currentCompany) {
    return (
      <div className="rounded-la-lg border border-white/10 bg-black/40 p-8 text-center text-la-text-primary">
        <Building2 className="mx-auto mb-3 h-8 w-8 text-la-gold" />
        <h2 className="font-la-sans text-lg font-bold">
          Nenhuma empresa selecionada
        </h2>
        <p className="mt-1 font-la-sans text-sm text-la-text-secondary">
          Selecione ou crie uma empresa na barra lateral para gerenciar membros
          e funções.
        </p>
      </div>
    );
  }

  if (!canManageCompany) {
    return (
      <div className="rounded-la-lg border border-white/10 bg-black/40 p-6 text-la-text-primary">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-la-gold" />
          <div>
            <h2 className="font-la-sans text-base font-bold">
              Gestão restrita em {currentCompany.name}
            </h2>
            <p className="mt-1 font-la-sans text-sm text-la-text-secondary">
              Apenas o criador da empresa com plano PRO ativo ou administradores
              da organização Altaire podem pré-cadastrar usuários, atribuir
              marcas e gerenciar o catálogo de funções.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isCreateRoleProjectScoped =
    formData.role === "CLIENT" || formData.role === "EXTERNAL";
  const isEditRoleProjectScoped =
    editRole === "CLIENT" || editRole === "EXTERNAL";
  const isEditingCreatorOrAltaireAdmin = Boolean(
    editingMember &&
      (editingMember._id === currentCompany.createdBy ||
        editingMember.role === "OWNER" ||
        editingMember.role === "ADMIN")
  );

  return (
    <div className="flex w-full flex-col gap-6 text-la-text-primary">
      {/* Cabeçalho da seção */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-la-sans text-lg font-bold tracking-tight text-la-text-primary">
            Membros, Marcas e Funções — {currentCompany.name}
          </h2>
          <p className="mt-1 font-la-sans text-xs text-la-text-secondary">
            Gerencie os acessos por marca ou projeto e organize os cargos
            internos particulares desta empresa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFunctionFeedback(null);
              resetFunctionForm();
              setIsFunctionsModalOpen(true);
            }}
            className="inline-flex min-h-[2.75rem] shrink-0 items-center justify-center gap-2 rounded-la-md border border-white/15 bg-black/45 px-4 font-la-sans text-xs font-semibold text-la-text-primary transition-colors hover:border-la-border-gold/60 hover:text-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            <Briefcase className="h-4 w-4 text-la-gold" />
            <span>Gerenciar Funções</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetCreateModal();
              setIsAddMemberOpen(true);
            }}
            className="inline-flex min-h-[2.75rem] shrink-0 items-center justify-center gap-2 rounded-la-md bg-la-gold px-4 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            <UserPlus className="h-4 w-4" />
            <span>Adicionar Membro</span>
          </button>
        </div>
      </div>

      {auxLoadWarning ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-la-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{auxLoadWarning}</span>
          </span>
          <button
            type="button"
            onClick={() => void fetchAuxiliaryData()}
            className="min-h-[2.25rem] rounded-la-md border border-amber-400/40 bg-black/40 px-3 font-la-mono text-[0.6875rem] font-semibold text-amber-100 hover:border-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      {/* Barra de busca e filtro acima da tabela */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-la-sans text-sm font-bold text-la-text-primary">
            Membros Vinculados
          </h3>
          <span className="rounded-la-full border border-white/12 bg-black/45 px-2.5 py-0.5 font-la-mono text-[0.6875rem] text-la-gold-light">
            {filteredMembers.length}
            {filteredMembers.length !== members.length
              ? ` de ${members.length}`
              : ""}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-la-text-muted" />
            <input
              type="text"
              placeholder="Buscar nome, e-mail ou função..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 py-2 pr-3 pl-9 font-la-sans text-xs text-la-text-primary placeholder:text-la-text-muted focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
            />
          </div>

          <select
            aria-label="Filtrar membros por perfil"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as MemberRoleFilter)}
            className="min-h-[2.75rem] cursor-pointer rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-xs font-medium text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            {ROLE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabela de Membros */}
      <div className="overflow-hidden rounded-la-lg border border-white/10 bg-black/35">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-black/55 font-la-mono text-[0.6875rem] uppercase tracking-[0.06em] text-la-text-muted">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Usuário</th>
                <th className="hidden px-4 py-3.5 font-semibold sm:table-cell">
                  E-mail
                </th>
                <th className="px-4 py-3.5 font-semibold">Perfil</th>
                <th className="hidden px-4 py-3.5 font-semibold md:table-cell">
                  Função Interna
                </th>
                <th className="hidden px-4 py-3.5 font-semibold lg:table-cell">
                  Escopo na Empresa
                </th>
                <th className="px-4 py-3.5 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={`skeleton-member-${idx}`}>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 animate-pulse rounded-la-full bg-white/10" />
                        <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
                      </div>
                    </td>
                    <td className="hidden px-4 py-4 sm:table-cell">
                      <div className="h-4 w-44 animate-pulse rounded bg-white/10" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-20 animate-pulse rounded bg-white/10" />
                    </td>
                    <td className="hidden px-4 py-4 md:table-cell">
                      <div className="h-6 w-28 animate-pulse rounded bg-white/10" />
                    </td>
                    <td className="hidden px-4 py-4 lg:table-cell">
                      <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="ml-auto h-9 w-24 animate-pulse rounded bg-white/10" />
                    </td>
                  </tr>
                ))
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center font-la-sans text-xs text-la-text-muted"
                  >
                    {members.length === 0
                      ? "Nenhum membro vinculado a esta empresa."
                      : "Nenhum membro encontrado para o filtro informado."}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const roleKey = String(
                    member.role || "MEMBER"
                  ).toUpperCase() as RoleType;
                  const roleLabel = RoleLabels[roleKey] || roleKey;
                  const isCreator = member._id === currentCompany.createdBy;
                  const isGlobalAdmin =
                    roleKey === "OWNER" || roleKey === "ADMIN";
                  const customFn = member.membership.customFunction;
                  const brandsCount = member.membership.brandIds?.length || 0;
                  const allowedCount =
                    member.membership.allowedProjects?.length || 0;

                  const scopeLabel =
                    isCreator || isGlobalAdmin
                      ? "Acesso total à empresa"
                      : roleKey === "CLIENT" || roleKey === "EXTERNAL"
                        ? `${allowedCount} projeto(s) permitido(s)`
                        : `${brandsCount} marca(s) vinculada(s)`;

                  return (
                    <tr
                      key={member._id}
                      className="transition-colors hover:bg-white/[0.025]"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-la-full border border-la-border-gold/45 bg-la-gold-faint font-la-mono text-xs font-bold text-la-gold-light">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="block font-la-sans text-sm font-semibold text-la-text-primary">
                              {member.name}
                              {member._id === loggedUserId ? " (Você)" : ""}
                              {isCreator ? " · Criador" : ""}
                            </span>
                            <span className="block font-la-mono text-[0.6875rem] text-la-text-muted sm:hidden">
                              {member.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3.5 font-la-mono text-xs text-la-text-muted sm:table-cell">
                        {member.email}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={clsx(
                            "inline-flex items-center rounded-la-md border px-2.5 py-0.5 font-la-mono text-[0.6875rem] font-bold",
                            isGlobalAdmin
                              ? "border-la-border-gold/55 bg-la-gold-faint text-la-gold-light"
                              : "border-white/12 bg-black/45 text-la-text-secondary"
                          )}
                        >
                          {roleLabel}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3.5 md:table-cell">
                        {customFn ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="inline-flex w-fit items-center gap-1.5 rounded-la-md border border-white/12 bg-black/50 px-2.5 py-0.5 font-la-sans text-xs font-medium text-la-text-primary">
                              <Briefcase className="h-3 w-3 text-la-gold" />
                              {customFn.name}
                            </span>
                            {customFn.description ? (
                              <span className="line-clamp-1 max-w-[14rem] font-la-sans text-[0.6875rem] text-la-text-muted">
                                {customFn.description}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="font-la-mono text-xs text-la-text-muted">
                            —
                          </span>
                        )}
                      </td>
                      <td className="hidden px-4 py-3.5 font-la-sans text-xs text-la-text-secondary lg:table-cell">
                        {scopeLabel}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(member);
                            setEditRole(
                              roleKey === "CLIENT" || roleKey === "EXTERNAL"
                                ? roleKey
                                : "MEMBER"
                            );
                            setEditBrandIds(member.membership.brandIds || []);
                            setEditAllowedProjects(
                              member.membership.allowedProjects || []
                            );
                            setEditFunctionId(
                              member.membership.functionId || ""
                            );
                          }}
                          className="ml-auto inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md border border-la-border-gold/45 bg-la-gold-faint px-3 font-la-sans text-xs font-semibold text-la-gold-light transition-colors hover:border-la-gold hover:bg-la-gold hover:text-la-text-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                        >
                          <Settings className="h-3.5 w-3.5" />
                          <span>Gerenciar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1: Adicionar / Pré-cadastrar Membro */}
      <Dialog
        open={isAddMemberOpen}
        onOpenChange={(next) => {
          if (!next && !isSubmitting) setIsAddMemberOpen(false);
        }}
      >
        <DialogContent
          data-la-surface="dark"
          className="z-[200] flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-la-xl border border-la-border-gold/55 bg-[#090C14] p-0 text-la-text-primary shadow-2xl [&>button]:top-3.5 [&>button]:right-4 [&>button]:flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-la-md [&>button]:text-la-text-muted [&>button]:hover:bg-white/[0.06] [&>button]:hover:text-la-text-primary [&>button]:focus-visible:ring-la-gold"
        >
          <DialogHeader className="border-b border-white/10 px-6 py-4 pr-16 text-left">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-la-gold" />
              <DialogTitle className="font-la-sans text-base font-bold text-la-text-primary">
                Pré-cadastrar ou Vincular Usuário
              </DialogTitle>
            </div>
            <DialogDescription className="font-la-sans text-xs text-la-text-muted">
              Se o e-mail já possuir cadastro, ele será vinculado imediatamente.
              Caso contrário, a senha provisória é opcional (mín. 6 caracteres)
              ou o usuário pode concluir via /cadastro ou Google.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleCreateUser}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <fieldset
              disabled={isSubmitting}
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    Nome Completo *
                  </span>
                  <input
                    type="text"
                    required
                    aria-invalid={Boolean(createErrors.name)}
                    placeholder="Ex.: Mariana Silva"
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (createErrors.name) {
                        setCreateErrors((prev) => ({ ...prev, name: undefined }));
                      }
                    }}
                    className={clsx(
                      "min-h-[2.75rem] w-full rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                      createErrors.name ? "border-red-500/70" : "border-white/12"
                    )}
                  />
                  {createErrors.name ? (
                    <span className="font-la-sans text-xs text-red-300">
                      {createErrors.name}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    E-mail de Acesso *
                  </span>
                  <input
                    type="email"
                    required
                    aria-invalid={Boolean(createErrors.email)}
                    placeholder="mariana@empresa.com.br"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (createErrors.email) {
                        setCreateErrors((prev) => ({
                          ...prev,
                          email: undefined,
                        }));
                      }
                    }}
                    className={clsx(
                      "min-h-[2.75rem] w-full rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                      createErrors.email ? "border-red-500/70" : "border-white/12"
                    )}
                  />
                  {createErrors.email ? (
                    <span className="font-la-sans text-xs text-red-300">
                      {createErrors.email}
                    </span>
                  ) : null}
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="create-member-password"
                    className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary"
                  >
                    Senha Provisória (Opcional)
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="create-member-password"
                      type={showCreatePassword ? "text" : "password"}
                      minLength={6}
                      aria-invalid={Boolean(createErrors.password)}
                      placeholder="Mín. 6 caracteres"
                      value={formData.password}
                      onChange={(e) => {
                        setFormData({ ...formData, password: e.target.value });
                        if (createErrors.password) {
                          setCreateErrors((prev) => ({
                            ...prev,
                            password: undefined,
                          }));
                        }
                      }}
                      className={clsx(
                        "min-h-[2.75rem] w-full rounded-la-md border bg-black/50 py-2 pr-11 pl-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                        createErrors.password
                          ? "border-red-500/70"
                          : "border-white/12"
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword((prev) => !prev)}
                      aria-label={
                        showCreatePassword
                          ? "Ocultar senha provisória"
                          : "Mostrar senha provisória"
                      }
                      className="absolute right-0.5 inline-flex h-10 w-10 items-center justify-center rounded-la-md text-la-text-muted hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                    >
                      {showCreatePassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {createErrors.password ? (
                    <span className="font-la-sans text-xs text-red-300">
                      {createErrors.password}
                    </span>
                  ) : null}
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    Perfil de Sistema
                  </span>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        role: e.target.value as CompanyMemberRole,
                      })
                    }
                    className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                  >
                    <option value="MEMBER">Membro</option>
                    <option value="CLIENT">Cliente</option>
                    <option value="EXTERNAL">Membro Externo (Editor)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    Função Interna (Opcional)
                  </span>
                  <select
                    value={formData.functionId}
                    onChange={(e) =>
                      setFormData({ ...formData, functionId: e.target.value })
                    }
                    className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                  >
                    <option value="">Sem função específica</option>
                    {companyFunctions.map((fn) => (
                      <option key={fn._id} value={fn._id}>
                        {fn.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {selectedCreateFunction ? (
                <div className="flex items-start gap-2 rounded-la-md border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-la-text-secondary">
                  <Briefcase className="mt-0.5 h-3.5 w-3.5 shrink-0 text-la-gold" />
                  <div>
                    <span className="font-semibold text-la-text-primary">
                      Atividades ({selectedCreateFunction.name}):{" "}
                    </span>
                    {selectedCreateFunction.description}
                  </div>
                </div>
              ) : null}

              {formData.role === "MEMBER" ? (
                <div className="border-t border-white/10 pt-4">
                  <span className="mb-2 flex items-center gap-1.5 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    <Tag className="h-3.5 w-3.5 text-la-gold" />
                    Marcas Acessíveis ({formData.brandIds.length})
                  </span>
                  {brands.length === 0 ? (
                    <p className="rounded-la-md border border-dashed border-white/15 bg-black/35 px-3.5 py-2.5 font-la-sans text-xs text-la-text-muted">
                      Nenhuma marca cadastrada nesta empresa ainda. Você poderá
                      vincular marcas depois na aba Marcas.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {brands.map((brand) => {
                        const selected = formData.brandIds.includes(brand._id);
                        return (
                          <button
                            key={brand._id}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                brandIds: toggleInList(
                                  prev.brandIds,
                                  brand._id
                                ),
                              }))
                            }
                            className={clsx(
                              "min-h-[2.75rem] rounded-la-md border px-3.5 py-2 font-la-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                              selected
                                ? "border-la-border-gold bg-la-gold-faint text-la-gold-light"
                                : "border-white/12 bg-black/45 text-la-text-secondary hover:text-la-text-primary"
                            )}
                          >
                            {brand.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {isCreateRoleProjectScoped ? (
                <div className="border-t border-white/10 pt-4">
                  <span className="mb-2 flex items-center gap-1.5 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    <FolderKanban className="h-3.5 w-3.5 text-la-gold" />
                    Projetos Liberados para este{" "}
                    {formData.role === "CLIENT" ? "Cliente" : "Membro Externo"} (
                    {formData.allowedProjects.length})
                  </span>
                  {projects.length === 0 ? (
                    <p className="rounded-la-md border border-dashed border-white/15 bg-black/35 px-3.5 py-2.5 font-la-sans text-xs text-la-text-muted">
                      Nenhum projeto editorial cadastrado nesta empresa ainda.
                      Crie um projeto editorial para liberar acesso específico.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {projects.map((proj) => {
                        const selected = formData.allowedProjects.includes(
                          proj.id
                        );
                        return (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                allowedProjects: toggleInList(
                                  prev.allowedProjects,
                                  proj.id
                                ),
                              }))
                            }
                            className={clsx(
                              "min-h-[2.75rem] rounded-la-md border px-3.5 py-2 font-la-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                              selected
                                ? "border-la-border-gold bg-la-gold-faint text-la-gold-light"
                                : "border-white/12 bg-black/45 text-la-text-secondary hover:text-la-text-primary"
                            )}
                          >
                            {proj.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {otherManagedCompanies.length > 0 ? (
                <div className="border-t border-white/10 pt-4">
                  <span className="mb-2 flex items-center gap-1.5 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                    <Building2 className="h-3.5 w-3.5 text-la-gold" />
                    Empresas vinculadas neste cadastro (
                    {1 + formData.additionalCompanyIds.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex min-h-[2.75rem] items-center rounded-la-md border border-la-border-gold bg-la-gold-faint px-3.5 py-2 font-la-sans text-xs font-semibold text-la-gold-light">
                      {currentCompany.name} (Ativa)
                    </span>
                    {otherManagedCompanies.map((company) => {
                      const selected = formData.additionalCompanyIds.includes(
                        company._id
                      );
                      return (
                        <button
                          key={company._id}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              additionalCompanyIds: toggleInList(
                                prev.additionalCompanyIds,
                                company._id
                              ),
                            }))
                          }
                          className={clsx(
                            "min-h-[2.75rem] rounded-la-md border px-3.5 py-2 font-la-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                            selected
                              ? "border-la-border-gold bg-la-gold-faint text-la-gold-light"
                              : "border-white/12 bg-black/45 text-la-text-secondary hover:text-la-text-primary"
                          )}
                        >
                          {company.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </fieldset>

            <div className="flex items-center justify-end gap-2.5 border-t border-white/10 px-6 py-4">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsAddMemberOpen(false)}
                className="min-h-[2.75rem] rounded-la-md border border-white/12 px-4 font-la-sans text-xs font-semibold text-la-text-secondary hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-5 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Salvar Usuário</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Gestão do Membro */}
      <Dialog
        open={Boolean(editingMember)}
        onOpenChange={(next) => {
          if (!next && !isUpdatingAction) setEditingMember(null);
        }}
      >
        <DialogContent
          data-la-surface="dark"
          className="z-[200] flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-la-xl border border-la-border-gold/55 bg-[#090C14] p-0 text-la-text-primary shadow-2xl [&>button]:top-3.5 [&>button]:right-3.5 [&>button]:flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-la-md [&>button]:text-la-text-muted [&>button]:hover:bg-white/[0.06] [&>button]:hover:text-la-text-primary [&>button]:focus-visible:ring-la-gold"
        >
          <DialogHeader className="border-b border-white/10 px-6 py-4 pr-14 text-left">
            <DialogTitle className="font-la-sans text-base font-bold text-la-text-primary">
              Gerenciar Vínculo e Função
            </DialogTitle>
            <DialogDescription className="font-la-mono text-xs text-la-text-muted">
              {editingMember?.name} · {editingMember?.email}
            </DialogDescription>
          </DialogHeader>

          {editingMember ? (
            <div className="space-y-5 overflow-y-auto p-6">
              <div className="space-y-4">
                {!isEditingCreatorOrAltaireAdmin ? (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      Perfil de Sistema
                    </span>
                    <select
                      value={editRole}
                      onChange={(e) =>
                        setEditRole(e.target.value as CompanyMemberRole)
                      }
                      className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                    >
                      <option value="MEMBER">Membro</option>
                      <option value="CLIENT">Cliente (Tela Exclusiva)</option>
                      <option value="EXTERNAL">
                        Membro Externo / Editor (Tela Exclusiva)
                      </option>
                    </select>
                  </label>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      Função Interna (Opcional)
                    </span>
                    <select
                      value={editFunctionId}
                      onChange={(e) => setEditFunctionId(e.target.value)}
                      className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                    >
                      <option value="">Sem função específica</option>
                      {companyFunctions.map((fn) => (
                        <option key={fn._id} value={fn._id}>
                          {fn.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedEditFunction ? (
                    <p className="rounded-la-md border border-white/10 bg-black/40 p-2.5 font-la-sans text-xs text-la-text-secondary">
                      <span className="font-semibold text-la-text-primary">
                        Atividades:{" "}
                      </span>
                      {selectedEditFunction.description}
                    </p>
                  ) : null}
                </div>

                {!isEditingCreatorOrAltaireAdmin && editRole === "MEMBER" ? (
                  <div className="space-y-1.5 pt-1">
                    <span className="block font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      Marcas Permitidas ({editBrandIds.length})
                    </span>
                    {brands.length === 0 ? (
                      <p className="rounded-la-md border border-dashed border-white/15 bg-black/35 p-3 font-la-sans text-xs text-la-text-muted">
                        Nenhuma marca cadastrada nesta empresa.
                      </p>
                    ) : (
                      <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-la-md border border-white/10 bg-black/40 p-2.5">
                        {brands.map((brand) => {
                          const selected = editBrandIds.includes(brand._id);
                          return (
                            <button
                              key={brand._id}
                              type="button"
                              onClick={() =>
                                setEditBrandIds((prev) =>
                                  toggleInList(prev, brand._id)
                                )
                              }
                              className={clsx(
                                "min-h-[2.75rem] rounded-la-md border px-3.5 py-2 font-la-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                                selected
                                  ? "border-la-border-gold bg-la-gold-faint text-la-gold-light"
                                  : "border-white/12 bg-black/50 text-la-text-secondary hover:text-la-text-primary"
                              )}
                            >
                              {brand.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}

                {!isEditingCreatorOrAltaireAdmin && isEditRoleProjectScoped ? (
                  <div className="space-y-1.5 pt-1">
                    <span className="block font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      Projetos Permitidos ({editAllowedProjects.length})
                    </span>
                    {projects.length === 0 ? (
                      <p className="rounded-la-md border border-dashed border-white/15 bg-black/35 p-3 font-la-sans text-xs text-la-text-muted">
                        Nenhum projeto editorial cadastrado nesta empresa.
                      </p>
                    ) : (
                      <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-la-md border border-white/10 bg-black/40 p-2.5">
                        {projects.map((proj) => {
                          const selected = editAllowedProjects.includes(
                            proj.id
                          );
                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() =>
                                setEditAllowedProjects((prev) =>
                                  toggleInList(prev, proj.id)
                                )
                              }
                              className={clsx(
                                "min-h-[2.75rem] rounded-la-md border px-3.5 py-2 font-la-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                                selected
                                  ? "border-la-border-gold bg-la-gold-faint text-la-gold-light"
                                  : "border-white/12 bg-black/50 text-la-text-secondary hover:text-la-text-primary"
                              )}
                            >
                              {proj.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={handleUpdateMember}
                  disabled={isUpdatingAction}
                  className="mt-2 inline-flex min-h-[2.75rem] w-full items-center justify-center gap-2 rounded-la-md bg-la-gold px-4 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
                >
                  {isUpdatingAction ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Salvar Alterações</span>
                </button>
              </div>

              {!isEditingCreatorOrAltaireAdmin ? (
                <div className="border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveMemberOpen(true)}
                    disabled={isUpdatingAction}
                    className="flex min-h-[2.75rem] w-full items-center justify-center gap-2 rounded-la-md border border-red-500/35 bg-red-500/10 px-4 font-la-sans text-xs font-bold text-red-200 transition-colors hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Remover da Empresa</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Modal 3: Catálogo de Funções */}
      <Dialog
        open={isFunctionsModalOpen}
        onOpenChange={(next) => {
          if (!next && !isSavingFunction && !deletingFunctionId) {
            setIsFunctionsModalOpen(false);
          }
        }}
      >
        <DialogContent
          data-la-surface="dark"
          className="z-[200] flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-la-xl border border-la-border-gold/55 bg-[#090C14] p-0 text-la-text-primary shadow-2xl [&>button]:top-3.5 [&>button]:right-4 [&>button]:flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-la-md [&>button]:text-la-text-muted [&>button]:hover:bg-white/[0.06] [&>button]:hover:text-la-text-primary [&>button]:focus-visible:ring-la-gold"
        >
          <DialogHeader className="border-b border-white/10 px-6 py-4 pr-16 text-left">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-la-gold" />
              <DialogTitle className="font-la-sans text-base font-bold text-la-text-primary">
                Funções Internas — {currentCompany.name}
              </DialogTitle>
            </div>
            <DialogDescription className="font-la-sans text-xs text-la-text-muted">
              Cadastre cargos particulares desta empresa (ex.: Editor de Reels,
              Copywriter). Eles organizam o time internamente sem alterar
              permissões do sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 overflow-y-auto p-6">
            {functionFeedback ? (
              <div
                role={functionFeedback.type === "error" ? "alert" : "status"}
                className={clsx(
                  "rounded-la-md border px-3.5 py-2.5 font-la-sans text-xs font-medium",
                  functionFeedback.type === "error"
                    ? "border-red-500/40 bg-red-500/10 text-red-200"
                    : "border-la-border-gold/55 bg-la-gold-faint text-la-gold-light"
                )}
              >
                {functionFeedback.text}
              </div>
            ) : null}

            <form
              onSubmit={handleSaveFunction}
              className="space-y-4 rounded-la-lg border border-white/10 bg-black/40 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-la-mono text-xs font-bold uppercase tracking-wider text-la-gold-light">
                  {editingFunctionId
                    ? "Editar Função Selecionada"
                    : "Nova Função / Cargo"}
                </h4>
                {editingFunctionId ? (
                  <button
                    type="button"
                    onClick={resetFunctionForm}
                    className="min-h-[2.25rem] rounded-la-md px-2.5 font-la-sans text-xs text-la-text-secondary hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                  >
                    Cancelar edição
                  </button>
                ) : null}
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                  Nome da Função *
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Ex.: Editor de Vídeo Sênior"
                  value={functionForm.name}
                  onChange={(e) =>
                    setFunctionForm({ ...functionForm, name: e.target.value })
                  }
                  className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                  Descrição das Atividades *
                </span>
                <textarea
                  required
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  placeholder="Descreva as responsabilidades desta função..."
                  value={functionForm.description}
                  onChange={(e) =>
                    setFunctionForm({
                      ...functionForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-la-md border border-white/12 bg-black/50 p-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingFunction}
                  className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-4 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
                >
                  {isSavingFunction ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingFunctionId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>
                    {editingFunctionId ? "Atualizar Função" : "Cadastrar Função"}
                  </span>
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              <h4 className="font-la-mono text-xs font-bold uppercase tracking-wider text-la-text-muted">
                Funções Cadastradas ({companyFunctions.length})
              </h4>

              {companyFunctions.length === 0 ? (
                <div className="rounded-la-lg border border-dashed border-white/15 bg-black/35 p-6 text-center font-la-sans text-xs text-la-text-muted">
                  Nenhuma função cadastrada nesta empresa.
                </div>
              ) : (
                <div className="divide-y divide-white/10 rounded-la-lg border border-white/10 bg-black/35">
                  {companyFunctions.map((fn) => (
                    <div
                      key={fn._id}
                      className="flex items-start justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-la-sans text-sm font-semibold text-la-text-primary">
                          {fn.name}
                        </p>
                        <p className="font-la-sans text-xs leading-relaxed text-la-text-secondary">
                          {fn.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFunctionId(fn._id);
                            setFunctionForm({
                              name: fn.name,
                              description: fn.description,
                            });
                            setFunctionFeedback(null);
                          }}
                          title="Editar função"
                          aria-label={`Editar função ${fn.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-la-md border border-white/10 bg-white/[0.03] text-la-text-secondary transition-colors hover:border-la-border-gold/55 hover:text-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold sm:h-10 sm:w-10"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingFunctionId === fn._id}
                          onClick={() => setFunctionPendingDelete(fn)}
                          title="Excluir função"
                          aria-label={`Excluir função ${fn.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-la-md border border-white/10 bg-white/[0.03] text-la-text-muted transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50 sm:h-10 sm:w-10"
                        >
                          {deletingFunctionId === fn._id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={confirmRemoveMemberOpen}
        onOpenChange={setConfirmRemoveMemberOpen}
        title={`Remover ${editingMember?.name || "membro"} da empresa?`}
        description="Ele perderá imediatamente o acesso às marcas, projetos e arquivos desta empresa."
        confirmLabel="Remover da Empresa"
        isLoading={isUpdatingAction}
        onConfirm={handleRemoveMember}
      />

      <ConfirmActionDialog
        open={Boolean(functionPendingDelete)}
        onOpenChange={(open) => {
          if (!open) setFunctionPendingDelete(null);
        }}
        title={`Excluir função "${functionPendingDelete?.name || ""}"?`}
        description="Não é possível excluir funções que ainda possuem membros vinculados."
        confirmLabel="Excluir Função"
        isLoading={Boolean(deletingFunctionId)}
        onConfirm={handleConfirmDeleteFunction}
      />
    </div>
  );
}
