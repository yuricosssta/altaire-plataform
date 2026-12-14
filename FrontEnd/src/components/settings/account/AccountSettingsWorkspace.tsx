"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  Bell,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Save,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { clsx } from "clsx";
import { toast } from "sonner";
import { AppDispatch, RootState } from "@/lib/redux/store";
import { logout } from "@/lib/redux/slices/authSlice";
import { clearCompanyState } from "@/lib/redux/slices/companySlice";
import {
  clearOrganizationState,
  selectCurrentOrg,
} from "@/lib/redux/slices/organizationSlice";
import { fetchUserProfile } from "@/lib/redux/slices/userSlice";
import { ROUTES } from "@/lib/constants/routes";
import { userService } from "@/lib/services/userService";

export type AccountTabId = "perfil" | "seguranca" | "preferencias";

type StartRouteOption = "/dashboard/editorial" | "/dashboard";
type ScriptModeOption = "TECNICO" | "CONEXAO";

interface UserPreferences {
  preferredStartRoute: StartRouteOption;
  defaultScriptMode: ScriptModeOption;
  defaultRetinaBalance: boolean;
  notifyDailyBriefing: boolean;
  notifySlotGaps: boolean;
  notifyAiSuggestions: boolean;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  preferredStartRoute: "/dashboard/editorial",
  defaultScriptMode: "TECNICO",
  defaultRetinaBalance: true,
  notifyDailyBriefing: true,
  notifySlotGaps: true,
  notifyAiSuggestions: true,
};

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

export function AccountSettingsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();

  const authUser = useSelector((state: RootState) => state.auth?.user);
  const profile = useSelector((state: RootState) => state.user?.profile);
  const currentOrg = useSelector(selectCurrentOrg);

  const profileRecord = (profile as unknown as Record<string, unknown>) || null;
  const normalizedRole = String(
    currentOrg?.role || authUser?.role || profileRecord?.role || "MEMBER"
  ).toUpperCase();
  const isRestrictedRole =
    normalizedRole === "CLIENT" || normalizedRole === "EXTERNAL";

  const visibleTabs = useMemo(
    () =>
      [
        { id: "perfil" as const, label: "Perfil", icon: User },
        { id: "seguranca" as const, label: "Segurança", icon: KeyRound },
        ...(!isRestrictedRole
          ? [
              {
                id: "preferencias" as const,
                label: "Preferências",
                icon: Sparkles,
              },
            ]
          : []),
      ] as const,
    [isRestrictedRole]
  );

  const tabParam = searchParams?.get("tab") as AccountTabId | null;
  const [activeTab, setActiveTab] = useState<AccountTabId>("perfil");

  useEffect(() => {
    if (!tabParam) return;
    if (tabParam === "preferencias" && isRestrictedRole) {
      setActiveTab("perfil");
      return;
    }
    if (["perfil", "seguranca", "preferencias"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam, isRestrictedRole]);

  const handleSelectTab = (tab: AccountTabId) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("tab", tab);
    router.replace(`/dashboard/conta?${params.toString()}`, { scroll: false });
  };

  /* Estado carregado do perfil */
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [fullName, setFullName] = useState<string>(
    (typeof profileRecord?.name === "string" && profileRecord.name) ||
      authUser?.fullName ||
      ""
  );
  const [displayRole, setDisplayRole] = useState<string>(
    typeof profileRecord?.displayRole === "string"
      ? profileRecord.displayRole
      : ""
  );
  const [editorialBio, setEditorialBio] = useState<string>(
    typeof profileRecord?.editorialBio === "string"
      ? profileRecord.editorialBio
      : ""
  );
  const [savedProfileSnapshot, setSavedProfileSnapshot] = useState({
    fullName: "",
    displayRole: "",
    editorialBio: "",
  });

  const [email, setEmail] = useState<string>(
    (typeof profileRecord?.email === "string" && profileRecord.email) ||
      authUser?.email ||
      ""
  );
  const [authProvider, setAuthProvider] = useState<"local" | "google">("local");

  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  /* Segurança */
  const [profileErrors, setProfileErrors] = useState<{ fullName?: string }>({});
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [passwordErrors, setPasswordErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(false);
  const [isUpdating2FA, setIsUpdating2FA] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  /* Preferências */
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [savingPreferenceKey, setSavingPreferenceKey] = useState<string | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    setIsLoadingProfile(true);
    userService
      .getProfile()
      .then((prof) => {
        if (cancelled || !prof) return;
        const resolvedName = String(prof.name || prof.fullName || "");
        const resolvedDisplayRole =
          typeof prof.displayRole === "string" ? prof.displayRole : "";
        const resolvedBio =
          typeof prof.editorialBio === "string" ? prof.editorialBio : "";

        setFullName(resolvedName);
        setDisplayRole(resolvedDisplayRole);
        setEditorialBio(resolvedBio);
        setSavedProfileSnapshot({
          fullName: resolvedName,
          displayRole: resolvedDisplayRole,
          editorialBio: resolvedBio,
        });

        if (prof.email) setEmail(String(prof.email));
        setAuthProvider(
          prof.authProvider === "google" || Boolean(prof.googleId)
            ? "google"
            : "local"
        );
        if (typeof prof.twoFactorEnabled === "boolean") {
          setTwoFactorEnabled(prof.twoFactorEnabled);
        }

        const prefs = prof.preferences as Record<string, unknown> | undefined;
        if (prefs) {
          setPreferences({
            preferredStartRoute:
              prefs.preferredStartRoute === "/dashboard"
                ? "/dashboard"
                : "/dashboard/editorial",
            defaultScriptMode:
              prefs.defaultScriptMode === "CONEXAO" ? "CONEXAO" : "TECNICO",
            defaultRetinaBalance:
              typeof prefs.defaultRetinaBalance === "boolean"
                ? prefs.defaultRetinaBalance
                : true,
            notifyDailyBriefing:
              typeof prefs.notifyDailyBriefing === "boolean"
                ? prefs.notifyDailyBriefing
                : true,
            notifySlotGaps:
              typeof prefs.notifySlotGaps === "boolean"
                ? prefs.notifySlotGaps
                : true,
            notifyAiSuggestions:
              typeof prefs.notifyAiSuggestions === "boolean"
                ? prefs.notifyAiSuggestions
                : true,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Não foi possível carregar os dados da sua conta.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hasProfileChanges =
    fullName !== savedProfileSnapshot.fullName ||
    displayRole !== savedProfileSnapshot.displayRole ||
    editorialBio !== savedProfileSnapshot.editorialBio;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      const msg = "Informe seu nome completo.";
      setProfileErrors({ fullName: msg });
      toast.error(msg);
      return;
    }
    setProfileErrors({});

    try {
      setIsSavingProfile(true);
      await userService.updateProfile({
        name: fullName.trim(),
        displayRole: displayRole.trim(),
        editorialBio: editorialBio.trim(),
      });
      setSavedProfileSnapshot({
        fullName: fullName.trim(),
        displayRole: displayRole.trim(),
        editorialBio: editorialBio.trim(),
      });
      setFullName(fullName.trim());
      setDisplayRole(displayRole.trim());
      setEditorialBio(editorialBio.trim());
      dispatch(fetchUserProfile());
      toast.success("Dados do perfil atualizados com sucesso.");
    } catch (err) {
      toast.error(extractErrorMessage(err, "Erro ao salvar alterações do perfil."));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { current?: string; next?: string; confirm?: string } = {};
    if (!currentPassword.trim()) {
      errors.current = "Informe sua senha atual.";
    }
    if (newPassword.trim().length < 8) {
      errors.next = "A nova senha deve ter no mínimo 8 caracteres.";
    }
    if (!confirmPassword || newPassword !== confirmPassword) {
      errors.confirm = "A confirmação da nova senha não coincide.";
    }
    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      toast.error(
        errors.current || errors.next || errors.confirm || "Verifique os campos."
      );
      return;
    }
    setPasswordErrors({});

    try {
      setIsChangingPassword(true);
      await userService.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      toast.success("Senha atualizada com sucesso.");
    } catch (err) {
      const msg = extractErrorMessage(
        err,
        "Erro ao atualizar senha. Verifique a senha atual."
      );
      setPasswordErrors({ current: msg });
      toast.error(msg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleToggle2FA = async () => {
    if (isUpdating2FA) return;
    const previous = twoFactorEnabled;
    const nextValue = !previous;
    setTwoFactorEnabled(nextValue);
    setIsUpdating2FA(true);
    try {
      await userService.updateProfile({ twoFactorEnabled: nextValue });
      dispatch(fetchUserProfile());
      toast.success(
        nextValue
          ? "Autenticação em dois fatores ativada."
          : "Autenticação em dois fatores desativada."
      );
    } catch (err) {
      setTwoFactorEnabled(previous);
      toast.error(
        extractErrorMessage(err, "Não foi possível atualizar o status de 2FA.")
      );
    } finally {
      setIsUpdating2FA(false);
    }
  };

  const handleUpdatePreference = async <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    const previous = preferences;
    const nextPrefs: UserPreferences = { ...preferences, [key]: value };
    setPreferences(nextPrefs);
    setSavingPreferenceKey(String(key));
    try {
      await userService.updateProfile({
        preferences: { ...nextPrefs },
      });
      dispatch(fetchUserProfile());
      toast.success("Preferência salva.");
    } catch (err) {
      setPreferences(previous);
      toast.error(
        extractErrorMessage(err, "Erro ao salvar preferência da conta.")
      );
    } finally {
      setSavingPreferenceKey(null);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    try {
      window.localStorage.removeItem("token");
      window.localStorage.removeItem("la-session-active");
      document.cookie = "active_company_id=; path=/; max-age=0";
    } catch {
      /* Ignora bloqueio de storage */
    }
    dispatch(clearCompanyState());
    dispatch(clearOrganizationState());
    dispatch(logout());
    window.location.replace(ROUTES.login);
  };

  const userInitials = useMemo(() => {
    const clean = fullName.trim();
    if (!clean) return "LA";
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? "L"}${parts[parts.length - 1][0] ?? "A"}`.toUpperCase();
  }, [fullName]);

  return (
    <div
      data-la-surface="dark"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-24 text-la-text-primary"
    >
      <header className="relative overflow-hidden rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[image:var(--la-gradient-border-gold-top)]"
        />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-la-full border border-la-border-gold/45 bg-la-gold-faint px-3 py-1 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
              <User className="h-3.5 w-3.5 text-la-gold" />
              <span>Conta de Usuário · {normalizedRole}</span>
            </div>

            <h1 className="mt-2.5 font-la-sans text-2xl font-bold tracking-tight text-la-text-primary sm:text-[1.75rem]">
              Minha Conta
            </h1>
            <p className="mt-1 max-w-2xl font-la-sans text-sm text-la-text-secondary">
              Gerencie sua identidade pessoal, senha de acesso, proteção de
              sessão e preferências individuais de trabalho.
            </p>
          </div>
        </div>

        <nav
          aria-label="Seções da Conta de Usuário"
          className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-4"
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={clsx(
                  "inline-flex min-h-[2.75rem] items-center gap-2.5 rounded-la-lg border px-4 py-2 font-la-sans text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                  isActive
                    ? "border-la-border-gold/70 bg-la-gold-faint text-la-gold-light shadow-[0_0_20px_rgba(207,169,101,0.16)]"
                    : "border-white/10 bg-black/35 text-la-text-secondary hover:border-white/20 hover:text-la-text-primary"
                )}
              >
                <Icon
                  className={clsx(
                    "h-4 w-4",
                    isActive ? "text-la-gold" : "text-la-text-muted"
                  )}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {isLoadingProfile ? (
        <div className="flex min-h-[16rem] items-center justify-center rounded-la-xl border border-white/10 bg-[#0B0F18]/90">
          <Loader2 className="h-7 w-7 animate-spin text-la-gold" />
        </div>
      ) : null}

      {!isLoadingProfile && activeTab === "perfil" ? (
        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-la-xl border border-la-gold/60 bg-la-gold font-la-mono text-xl font-bold text-la-text-inverse shadow-[0_0_24px_rgba(207,169,101,0.3)]">
                {userInitials}
              </div>
              <div>
                <span className="font-la-mono text-[0.6875rem] uppercase tracking-[0.08em] text-la-gold-light">
                  Identidade Pessoal
                </span>
                <h2 className="font-la-sans text-lg font-bold text-la-text-primary">
                  {fullName || "Usuário"}
                </h2>
                <p className="font-la-mono text-xs text-la-text-muted">
                  {email}
                </p>
              </div>
            </div>

            <span className="rounded-la-full border border-white/15 bg-black/45 px-3 py-1 font-la-mono text-[0.6875rem] font-semibold uppercase text-la-text-secondary">
              {authProvider === "google" ? "Login via Google" : "E-mail e senha"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                Nome Completo / Assinatura *
              </span>
              <input
                type="text"
                required
                aria-invalid={Boolean(profileErrors.fullName)}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (profileErrors.fullName) setProfileErrors({});
                }}
                className={clsx(
                  "min-h-[2.75rem] rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                  profileErrors.fullName ? "border-red-500/70" : "border-white/12"
                )}
              />
              {profileErrors.fullName ? (
                <span className="font-la-sans text-xs text-red-300">
                  {profileErrors.fullName}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                Cargo / Posicionamento Principal
              </span>
              <input
                type="text"
                placeholder="Ex.: Estrategista de Conteúdo"
                value={displayRole}
                onChange={(e) => setDisplayRole(e.target.value)}
                className="min-h-[2.75rem] rounded-la-md border border-white/12 bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                E-mail de Autenticação (Somente Leitura)
              </span>
              <span className="inline-flex items-center gap-1 font-la-mono text-[0.625rem] text-la-text-muted">
                <Lock className="h-3 w-3" />
                <span>Chave única da conta</span>
              </span>
            </div>
            <div className="flex min-h-[2.75rem] items-center gap-2 rounded-la-md border border-white/10 bg-black/30 px-3.5 text-la-text-muted">
              <Mail className="h-4 w-4 text-la-gold/80" />
              <span className="font-la-mono text-sm">{email || "—"}</span>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              Síntese de Autoridade (Contexto do Especialista)
            </span>
            <textarea
              rows={4}
              placeholder="Descreva sua experiência e contexto profissional..."
              value={editorialBio}
              onChange={(e) => setEditorialBio(e.target.value)}
              className="rounded-la-md border border-white/12 bg-black/50 p-3.5 font-la-sans text-sm leading-relaxed text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
            />
          </label>

          <div className="flex items-center justify-end border-t border-white/10 pt-4">
            <button
              type="submit"
              disabled={isSavingProfile || !hasProfileChanges}
              className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-5 py-2 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSavingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Salvar alterações</span>
            </button>
          </div>
        </form>
      ) : null}

      {!isLoadingProfile && activeTab === "seguranca" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 lg:col-span-7">
            <form
              onSubmit={handlePasswordUpdate}
              className="flex flex-col gap-4"
            >
              <div className="flex items-center gap-2 border-b border-white/10 pb-3.5">
                <KeyRound className="h-4 w-4 text-la-gold" />
                <h2 className="font-la-sans text-base font-bold text-la-text-primary">
                  Alteração de Senha
                </h2>
              </div>

              {authProvider === "google" ? (
                <p className="rounded-la-md border border-la-border-gold/40 bg-la-gold-faint px-3.5 py-2.5 font-la-sans text-xs text-la-gold-light">
                  Esta conta utiliza autenticação Google. Caso deseje definir ou
                  atualizar uma senha local, informe sua senha atual se já
                  possuir uma configurada.
                </p>
              ) : null}

              <label className="flex flex-col gap-1.5">
                <span className="font-la-mono text-[0.6875rem] uppercase text-la-text-secondary">
                  Senha Atual
                </span>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  aria-invalid={Boolean(passwordErrors.current)}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordErrors.current) {
                      setPasswordErrors((prev) => ({ ...prev, current: undefined }));
                    }
                  }}
                  className={clsx(
                    "min-h-[2.75rem] rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                    passwordErrors.current ? "border-red-500/70" : "border-white/12"
                  )}
                />
                {passwordErrors.current ? (
                  <span className="font-la-sans text-xs text-red-300">
                    {passwordErrors.current}
                  </span>
                ) : null}
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] uppercase text-la-text-secondary">
                    Nova Senha (Mín. 8 caracteres)
                  </span>
                  <input
                    type="password"
                    placeholder="Nova senha de acesso"
                    aria-invalid={Boolean(passwordErrors.next)}
                    value={newPassword}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPassword(val);
                      setPasswordErrors((prev) => ({
                        ...prev,
                        next:
                          val.length > 0 && val.trim().length < 8
                            ? "Mínimo de 8 caracteres."
                            : undefined,
                        confirm:
                          confirmPassword && val !== confirmPassword
                            ? "As senhas não coincidem."
                            : undefined,
                      }));
                    }}
                    className={clsx(
                      "min-h-[2.75rem] rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                      passwordErrors.next ? "border-red-500/70" : "border-white/12"
                    )}
                  />
                  {passwordErrors.next ? (
                    <span className="font-la-sans text-xs text-red-300">
                      {passwordErrors.next}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-la-mono text-[0.6875rem] uppercase text-la-text-secondary">
                    Confirmar Nova Senha
                  </span>
                  <input
                    type="password"
                    placeholder="Repita a nova senha"
                    aria-invalid={Boolean(passwordErrors.confirm)}
                    value={confirmPassword}
                    onChange={(e) => {
                      const val = e.target.value;
                      setConfirmPassword(val);
                      setPasswordErrors((prev) => ({
                        ...prev,
                        confirm:
                          val.length > 0 && val !== newPassword
                            ? "As senhas não coincidem."
                            : undefined,
                      }));
                    }}
                    className={clsx(
                      "min-h-[2.75rem] rounded-la-md border bg-black/50 px-3.5 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                      passwordErrors.confirm ? "border-red-500/70" : "border-white/12"
                    )}
                  />
                  {passwordErrors.confirm ? (
                    <span className="font-la-sans text-xs text-red-300">
                      {passwordErrors.confirm}
                    </span>
                  ) : null}
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-5 py-2 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
                >
                  {isChangingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>Atualizar Senha de Acesso</span>
                </button>
              </div>
            </form>
          </section>

          <section className="flex flex-col justify-between gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 lg:col-span-5">
            <div className="rounded-la-lg border border-white/10 bg-black/45 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-la-mono text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
                    Proteção de Sessão (2FA)
                  </span>
                  <h3 className="mt-0.5 font-la-sans text-sm font-semibold text-la-text-primary">
                    Autenticação em Dois Fatores
                  </h3>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  disabled={isUpdating2FA}
                  onClick={handleToggle2FA}
                  className={clsx(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-la-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60",
                    twoFactorEnabled
                      ? "border-la-gold bg-la-gold/30"
                      : "border-white/20 bg-white/10"
                  )}
                >
                  <span
                    className={clsx(
                      "inline-block h-4 w-4 transform rounded-la-full bg-la-gold transition-transform",
                      twoFactorEnabled ? "translate-x-5" : "translate-x-1"
                    )}
                  />
                </button>
              </div>
              <p className="mt-2 font-la-sans text-xs leading-relaxed text-la-text-secondary">
                Exige verificação adicional ao autenticar em novos dispositivos,
                reforçando a segurança da sua conta pessoal.
              </p>
            </div>

            <div className="rounded-la-lg border border-red-500/25 bg-red-500/5 p-4">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-red-300" />
                <h3 className="font-la-sans text-sm font-semibold text-la-text-primary">
                  Sessão Atual
                </h3>
              </div>
              <p className="mt-1.5 font-la-sans text-xs text-la-text-secondary">
                Encerre sua sessão autenticada neste navegador com limpeza
                segura dos tokens locais.
              </p>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="mt-3 inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md border border-red-500/35 bg-red-500/15 px-4 py-1.5 font-la-sans text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
              >
                {isLoggingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                <span>{isLoggingOut ? "Encerrando..." : "Encerrar Sessão"}</span>
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {!isLoadingProfile && activeTab === "preferencias" && !isRestrictedRole ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="flex flex-col gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 lg:col-span-7">
            <div className="border-b border-white/10 pb-3.5">
              <h2 className="font-la-sans text-lg font-bold text-la-text-primary">
                Comportamento do Workspace Editorial
              </h2>
              <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
                Defina sua tela inicial padrão pós-login e o modo inicial do
                studio de roteirização.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-gold-light">
                1. Tela Inicial Padrão Pós-Login
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    route: "/dashboard/editorial" as const,
                    title: "Central Estratégica (Projetos)",
                    desc: "Abre a visão geral dos Projetos Editoriais e status das funções.",
                  },
                  {
                    route: "/dashboard" as const,
                    title: "Painel do Dia (Execução Diária)",
                    desc: "Abre diretamente a prioridade do dia, slots de hoje e tarefas.",
                  },
                ].map((opt) => {
                  const selected =
                    preferences.preferredStartRoute === opt.route;
                  return (
                    <button
                      key={opt.route}
                      type="button"
                      disabled={savingPreferenceKey === "preferredStartRoute"}
                      onClick={() =>
                        handleUpdatePreference("preferredStartRoute", opt.route)
                      }
                      className={clsx(
                        "flex flex-col items-start rounded-la-lg border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                        selected
                          ? "border-la-gold bg-la-gold-faint shadow-[0_0_20px_rgba(207,169,101,0.14)]"
                          : "border-white/10 bg-black/40 hover:border-white/20"
                      )}
                    >
                      <span className="font-la-sans text-sm font-bold text-la-text-primary">
                        {opt.title}
                      </span>
                      <span className="mt-1 font-la-sans text-xs text-la-text-secondary">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-gold-light">
                2. Modo Padrão do Studio de Roteirização (Função 03)
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    mode: "TECNICO" as const,
                    title: "Modo Roteiro Técnico (Teleprompter)",
                    desc: "Texto integral palavra por palavra com marcações de ênfase e direção visual.",
                  },
                  {
                    mode: "CONEXAO" as const,
                    title: "Modo Conexão (Tópicos e Improviso Guiado)",
                    desc: "Blocos de retenção, ganchos e bullets estratégicos para fala natural.",
                  },
                ].map((opt) => {
                  const selected = preferences.defaultScriptMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      disabled={savingPreferenceKey === "defaultScriptMode"}
                      onClick={() =>
                        handleUpdatePreference("defaultScriptMode", opt.mode)
                      }
                      className={clsx(
                        "flex flex-col items-start rounded-la-lg border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                        selected
                          ? "border-la-gold bg-la-gold-faint shadow-[0_0_20px_rgba(207,169,101,0.14)]"
                          : "border-white/10 bg-black/40 hover:border-white/20"
                      )}
                    >
                      <span className="font-la-sans text-sm font-bold text-la-text-primary">
                        {opt.title}
                      </span>
                      <span className="mt-1 font-la-sans text-xs text-la-text-secondary">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3.5">
              <Bell className="h-4 w-4 text-la-gold" />
              <h3 className="font-la-sans text-base font-bold text-la-text-primary">
                Alertas e Inteligência Editorial
              </h3>
            </div>

            {(
              [
                {
                  key: "defaultRetinaBalance",
                  title: "Auditoria Automática de Equilíbrio RETINA",
                  desc: "Sinaliza quando o calendário acumula muitos conteúdos de vendas sem base de relacionamento/autoridade.",
                },
                {
                  key: "notifyDailyBriefing",
                  title: "Resumo Diário do Painel do Dia",
                  desc: "Destaca logo cedo os slots agendados para gravação ou publicação nas próximas 48 horas.",
                },
                {
                  key: "notifySlotGaps",
                  title: "Alerta de Slots Sem Tema Vinculado",
                  desc: "Notifica quando houver janelas abertas na semana sem pauta ou roteiro pronto.",
                },
                {
                  key: "notifyAiSuggestions",
                  title: "Sugestões Explicáveis de Reaproveitamento",
                  desc: "Permite sugestões para duplicar e adaptar roteiros campeões entre projetos.",
                },
              ] as const
            ).map((item) => {
              const checked = preferences[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-la-lg border border-white/10 bg-black/40 p-3.5"
                >
                  <div>
                    <h4 className="font-la-sans text-xs font-bold text-la-text-primary">
                      {item.title}
                    </h4>
                    <p className="mt-1 font-la-sans text-xs text-la-text-secondary">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    disabled={savingPreferenceKey === item.key}
                    onClick={() => handleUpdatePreference(item.key, !checked)}
                    className={clsx(
                      "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-la-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60",
                      checked
                        ? "border-la-gold bg-la-gold/30"
                        : "border-white/20 bg-white/10"
                    )}
                  >
                    <span
                      className={clsx(
                        "inline-block h-4 w-4 transform rounded-la-full bg-la-gold transition-transform",
                        checked ? "translate-x-5" : "translate-x-1"
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </section>
        </div>
      ) : null}
    </div>
  );
}
