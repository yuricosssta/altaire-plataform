"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Crown, Loader2, Search, ShieldAlert, Users } from "lucide-react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { selectCurrentOrg } from "@/lib/redux/slices/organizationSlice";
import { RootState } from "@/lib/redux/store";
import {
  apiListAllUsersAdmin,
  apiUpdateUserPlanAdmin,
} from "@/lib/services/userService";
import type { IUser, UserPlanType } from "@/types/user";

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

export function AltaireUsersAdmin() {
  const token = useSelector((state: RootState) => state.auth.token);
  const authUser = useSelector((state: RootState) => state.auth?.user);
  const profile = useSelector((state: RootState) => state.user?.profile);
  const userStatus = useSelector((state: RootState) => state.user?.status);
  const currentOrg = useSelector(selectCurrentOrg);

  const profileRecord = (profile as unknown as Record<string, unknown>) || null;
  const normalizedRole = String(
    currentOrg?.role || authUser?.role || "member"
  ).toUpperCase();
  const authUserRole = String(authUser?.role || "").toUpperCase();
  const isAltaireAdmin =
    normalizedRole === "OWNER" ||
    normalizedRole === "ADMIN" ||
    authUserRole === "OWNER" ||
    authUserRole === "ADMIN" ||
    Boolean(profileRecord?.isAdmin);
  const isUserProfileSettled =
    userStatus === "succeeded" || userStatus === "failed";

  const [users, setUsers] = useState<IUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingUserPlanChange, setPendingUserPlanChange] = useState<{
    user: IUser;
    plan: UserPlanType;
  } | null>(null);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    if (!isAltaireAdmin) {
      if (isUserProfileSettled) setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const usersRes = await apiListAllUsersAdmin();
      setUsers(Array.isArray(usersRes) ? usersRes : []);
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Acesso negado ou erro ao buscar usuários.")
      );
    } finally {
      setIsLoading(false);
    }
  }, [token, isAltaireAdmin, isUserProfileSettled]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleConfirmUserPlanChange = async () => {
    if (!pendingUserPlanChange) return;
    const { user, plan } = pendingUserPlanChange;
    const userId = String(user._id || user.id);

    try {
      setIsUpdatingPlan(true);
      await apiUpdateUserPlanAdmin(userId, plan);
      setUsers((prev) =>
        prev.map((item) =>
          String(item._id || item.id) === userId ? { ...item, plan } : item
        )
      );
      toast.success(`Plano de ${user.email} atualizado para ${plan}.`);
      setPendingUserPlanChange(null);
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Erro ao atualizar plano do usuário.")
      );
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  const normalizedTerm = searchTerm.trim().toLowerCase();
  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.name?.toLowerCase().includes(normalizedTerm) ||
          u.email?.toLowerCase().includes(normalizedTerm)
      ),
    [users, normalizedTerm]
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[18rem] items-center justify-center rounded-la-xl border border-white/10 bg-[#0B0F18]/90">
        <Loader2 className="h-7 w-7 animate-spin text-la-gold" />
      </div>
    );
  }

  if (!isAltaireAdmin && isUserProfileSettled) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-la-xl border border-red-500/30 bg-red-500/5 p-10 text-center">
        <ShieldAlert className="h-7 w-7 text-red-300" />
        <h2 className="font-la-sans text-base font-bold text-la-text-primary">
          Acesso Restrito à Plataforma Altaire
        </h2>
        <p className="font-la-sans text-xs text-la-text-secondary">
          Somente administradores e owners da Altaire podem gerenciar planos de
          usuários.
        </p>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 md:flex-row md:items-center">
        <div className="flex items-center gap-2.5">
          <Users className="h-4 w-4 text-la-gold" />
          <div>
            <h2 className="font-la-sans text-lg font-bold text-la-text-primary">
              Usuários e Planos ({users.length})
            </h2>
            <p className="font-la-sans text-xs text-la-text-secondary">
              Gerencie os níveis de acesso (FREE / PRO / ENTERPRISE) dos
              usuários para criação de empresas e gestão de equipe.
            </p>
          </div>
        </div>

        <div className="relative w-full md:max-w-xs">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-la-text-muted" />
          <input
            type="text"
            placeholder="Buscar nome ou e-mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 py-2 pr-3 pl-9 font-la-sans text-xs text-la-text-primary placeholder:text-la-text-muted focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-la-lg border border-white/10 bg-black/35">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-black/55 font-la-mono text-[0.6875rem] uppercase tracking-[0.06em] text-la-text-muted">
              <tr>
                <th className="px-5 py-3.5">Usuário</th>
                <th className="px-5 py-3.5">Papel</th>
                <th className="px-5 py-3.5">Plano Atual</th>
                <th className="px-5 py-3.5 text-right">Alterar Plano</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredUsers.map((user) => {
                const userId = String(user._id || user.id);
                const plan = (user.plan || "FREE") as UserPlanType;
                const role = String(user.role || "MEMBER").toUpperCase();
                const isProOrEnterprise =
                  plan === "PRO" || plan === "ENTERPRISE";

                return (
                  <tr
                    key={userId}
                    className="transition-colors hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-la-sans text-sm font-semibold text-la-text-primary">
                          {user.name}
                        </span>
                        {user.preRegistered ? (
                          <span className="rounded-la-md border border-white/12 bg-black/50 px-2 py-0.5 font-la-mono text-[0.625rem] font-medium text-la-text-muted">
                            Pré-cadastro
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 font-la-mono text-xs text-la-text-muted">
                        {user.email}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center rounded-la-md border border-white/12 bg-black/45 px-2.5 py-0.5 font-la-mono text-[0.6875rem] font-semibold text-la-text-secondary">
                        {role}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-la-md border px-2.5 py-1 font-la-mono text-[0.6875rem] font-bold uppercase tracking-wider ${
                          isProOrEnterprise
                            ? "border-la-border-gold/60 bg-la-gold-faint text-la-gold-light"
                            : "border-white/12 bg-black/45 text-la-text-muted"
                        }`}
                      >
                        {isProOrEnterprise ? (
                          <Crown className="h-3 w-3 text-la-gold" />
                        ) : null}
                        {plan}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <select
                        aria-label={`Alterar plano de ${user.email}`}
                        value={plan}
                        onChange={(e) => {
                          const nextPlan = e.target.value as UserPlanType;
                          if (nextPlan !== plan) {
                            setPendingUserPlanChange({
                              user,
                              plan: nextPlan,
                            });
                          }
                        }}
                        className="min-h-[2.75rem] cursor-pointer rounded-la-md border border-white/15 bg-black/60 px-3 font-la-mono text-xs font-semibold text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                      >
                        <option value="FREE">FREE</option>
                        <option value="PRO">PRO</option>
                        <option value="ENTERPRISE">ENTERPRISE</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-8 text-center font-la-sans text-xs text-la-text-muted">
            Nenhum usuário encontrado para a busca informada.
          </div>
        ) : null}
      </div>

      <ConfirmActionDialog
        open={Boolean(pendingUserPlanChange)}
        onOpenChange={(open) => {
          if (!open) setPendingUserPlanChange(null);
        }}
        variant={pendingUserPlanChange?.plan === "FREE" ? "destructive" : "default"}
        title={`Alterar plano de ${pendingUserPlanChange?.user.name || "usuário"} para ${pendingUserPlanChange?.plan || ""}?`}
        description={
          pendingUserPlanChange?.plan === "FREE"
            ? `O usuário (${pendingUserPlanChange.user.email}) perderá a permissão de criar novas empresas e a gestão administrativa das empresas existentes até reativar o plano PRO.`
            : `O usuário (${pendingUserPlanChange?.user.email || ""}) passará a ter permissão para criar empresas e pré-cadastrar membros.`
        }
        confirmLabel="Confirmar Alteração"
        isLoading={isUpdatingPlan}
        onConfirm={handleConfirmUserPlanChange}
      />
    </section>
  );
}
