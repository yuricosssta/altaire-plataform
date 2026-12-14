"use client";

import React, { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { clsx } from "clsx";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  apiGetBrandStory,
  apiUpsertBrandStory,
} from "@/lib/services/brandService";
import type { IBrand, IUsableStory } from "@/types/company";

interface BrandStoryModalProps {
  brand: IBrand | null;
  open: boolean;
  readOnly?: boolean;
  onClose: () => void;
}

type StorySectionTab = "origem" | "marcos" | "historias";

interface UsableStoryDraft {
  title: string;
  content: string;
  tagsText: string;
}

function StringListEditor({
  label,
  placeholder,
  items,
  readOnly,
  onChange,
}: {
  readonly label: string;
  readonly placeholder: string;
  readonly items: string[];
  readonly readOnly?: boolean;
  readonly onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  const handleAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    onChange([...items, clean]);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
        {label}
      </span>

      {!readOnly ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={placeholder}
            className="min-h-[2.75rem] flex-1 rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-xs text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-la-md border border-la-border-gold/55 bg-la-gold-faint px-3.5 font-la-sans text-xs font-semibold text-la-gold-light transition-colors hover:border-la-gold hover:bg-la-gold hover:text-la-text-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar</span>
          </button>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {items.map((item, idx) => (
            <li
              key={`${label}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-la-md border border-white/10 bg-black/40 px-3 py-2 font-la-sans text-xs text-la-text-primary"
            >
              <span className="break-words">{item}</span>
              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  aria-label="Remover item"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-la-md text-la-text-muted transition-colors hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-la-sans text-xs text-la-text-muted">
          Nenhum item registrado.
        </p>
      )}
    </div>
  );
}

export function BrandStoryModal({
  brand,
  open,
  readOnly = false,
  onClose,
}: BrandStoryModalProps) {
  const [activeSection, setActiveSection] = useState<StorySectionTab>("origem");
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [originStory, setOriginStory] = useState("");
  const [lifestyle, setLifestyle] = useState("");
  const [keyTurnarounds, setKeyTurnarounds] = useState<string[]>([]);
  const [failures, setFailures] = useState<string[]>([]);
  const [achievements, setAchievements] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>([]);
  const [usableStories, setUsableStories] = useState<UsableStoryDraft[]>([]);

  const loadBrandStory = useCallback(async () => {
    if (!brand?._id) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const story = await apiGetBrandStory(brand._id);
      setOriginStory(story?.originStory || "");
      setLifestyle(story?.lifestyle || "");
      setKeyTurnarounds(
        Array.isArray(story?.keyTurnarounds) ? story.keyTurnarounds : []
      );
      setFailures(Array.isArray(story?.failures) ? story.failures : []);
      setAchievements(
        Array.isArray(story?.achievements) ? story.achievements : []
      );
      setValues(Array.isArray(story?.values) ? story.values : []);
      setUsableStories(
        Array.isArray(story?.usableStories)
          ? story.usableStories.map((s: IUsableStory) => ({
              title: s.title || "",
              content: s.content || "",
              tagsText: Array.isArray(s.tags) ? s.tags.join(", ") : "",
            }))
          : []
      );
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 404) {
        setOriginStory("");
        setLifestyle("");
        setKeyTurnarounds([]);
        setFailures([]);
        setAchievements([]);
        setValues([]);
        setUsableStories([]);
      } else {
        setLoadError(
          "Não foi possível carregar o Brand Story desta marca. Tente novamente antes de editar para não sobrescrever dados existentes."
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [brand?._id]);

  useEffect(() => {
    if (!open || !brand?._id) return;
    setActiveSection("origem");
    void loadBrandStory();
  }, [open, brand?._id, loadBrandStory]);

  const sectionCounts = useMemo(
    () => ({
      origem: [originStory.trim(), lifestyle.trim()].filter(Boolean).length,
      marcos:
        keyTurnarounds.length +
        achievements.length +
        failures.length +
        values.length,
      historias: usableStories.length,
    }),
    [
      originStory,
      lifestyle,
      keyTurnarounds.length,
      achievements.length,
      failures.length,
      values.length,
      usableStories.length,
    ]
  );

  if (!brand) return null;

  const handleAddUsableStory = () => {
    setUsableStories((prev) => [
      ...prev,
      { title: "", content: "", tagsText: "" },
    ]);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (readOnly || loadError) return;

    try {
      setIsSaving(true);
      const formattedStories: IUsableStory[] = usableStories
        .map((s) => ({
          title: s.title.trim(),
          content: s.content.trim(),
          tags: s.tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }))
        .filter((s) => s.title || s.content);

      await apiUpsertBrandStory(brand._id, {
        originStory: originStory.trim(),
        lifestyle: lifestyle.trim(),
        keyTurnarounds,
        failures,
        achievements,
        values,
        usableStories: formattedStories,
      });
      toast.success(`Brand Story de "${brand.name}" atualizado com sucesso.`);
      onClose();
    } catch (err: unknown) {
      const msg =
        (
          err as {
            response?: { data?: { error?: { message?: string }; message?: string } };
            message?: string;
          }
        )?.response?.data?.error?.message ||
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        "Não foi possível salvar o Brand Story.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onClose();
      }}
    >
      <DialogContent
        data-la-surface="dark"
        className="z-[200] flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-la-xl border border-la-border-gold/55 bg-[#090C14] p-0 text-la-text-primary shadow-2xl [&>button]:top-3.5 [&>button]:right-4 [&>button]:flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-la-md [&>button]:text-la-text-muted [&>button]:hover:bg-white/[0.06] [&>button]:hover:text-la-text-primary [&>button]:focus-visible:ring-la-gold"
      >
        <DialogHeader className="border-b border-white/10 px-6 py-4 pr-16 text-left">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0 text-la-gold" />
            <DialogTitle className="font-la-sans text-base font-bold text-la-text-primary">
              Brand Story — {brand.name}
            </DialogTitle>
          </div>
          <DialogDescription className="font-la-sans text-xs text-la-text-muted">
            Narrativa compartilhada entre os projetos editoriais desta marca.
          </DialogDescription>

          <nav
            aria-label="Etapas do Brand Story"
            className="mt-3 flex flex-wrap gap-2 pt-2"
          >
            {(
              [
                {
                  id: "origem",
                  label: "1. Origem e Cultura",
                  count: sectionCounts.origem,
                },
                {
                  id: "marcos",
                  label: "2. Marcos e Valores",
                  count: sectionCounts.marcos,
                },
                {
                  id: "historias",
                  label: "3. Histórias Utilizáveis",
                  count: sectionCounts.historias,
                },
              ] as const
            ).map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={clsx(
                    "inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md border px-3.5 py-1.5 font-la-sans text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                    active
                      ? "border-la-border-gold/70 bg-la-gold-faint text-la-gold-light"
                      : "border-white/10 bg-black/40 text-la-text-secondary hover:border-white/20 hover:text-la-text-primary"
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-la-full border border-white/15 bg-black/50 px-1.5 py-0.5 font-la-mono text-[0.625rem]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </DialogHeader>

        {isLoading ? (
          <div className="flex min-h-[18rem] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-la-gold" />
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-4 p-10 text-center">
            <AlertTriangle className="h-8 w-8 text-amber-300" />
            <p className="max-w-md font-la-sans text-sm text-la-text-secondary">
              {loadError}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[2.75rem] rounded-la-md border border-white/15 px-4 font-la-sans text-xs font-semibold text-la-text-secondary hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => void loadBrandStory()}
                className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-4 font-la-sans text-xs font-bold text-la-text-inverse hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Tentar novamente</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {activeSection === "origem" ? (
                <div className="space-y-5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      História de Origem
                    </span>
                    <textarea
                      rows={5}
                      disabled={readOnly}
                      placeholder="Como a marca nasceu, qual dor motivou sua criação e qual tese sustenta o posicionamento..."
                      value={originStory}
                      onChange={(e) => setOriginStory(e.target.value)}
                      className="rounded-la-md border border-white/12 bg-black/50 p-3.5 font-la-sans text-sm leading-relaxed text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
                      Estilo de Vida / Cultura da Marca
                    </span>
                    <textarea
                      rows={4}
                      disabled={readOnly}
                      placeholder="Rotina, estética, rituais e valores vividos na prática..."
                      value={lifestyle}
                      onChange={(e) => setLifestyle(e.target.value)}
                      className="rounded-la-md border border-white/12 bg-black/50 p-3.5 font-la-sans text-sm leading-relaxed text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
                    />
                  </label>
                </div>
              ) : null}

              {activeSection === "marcos" ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <StringListEditor
                    label="Pontos de Virada"
                    placeholder="Ex.: Transição para atendimento consultivo"
                    items={keyTurnarounds}
                    readOnly={readOnly}
                    onChange={setKeyTurnarounds}
                  />
                  <StringListEditor
                    label="Conquistas e Provas"
                    placeholder="Ex.: +120 operações estruturadas"
                    items={achievements}
                    readOnly={readOnly}
                    onChange={setAchievements}
                  />
                  <StringListEditor
                    label="Erros / Aprendizados"
                    placeholder="Ex.: Escalar sem processo editorial definido"
                    items={failures}
                    readOnly={readOnly}
                    onChange={setFailures}
                  />
                  <StringListEditor
                    label="Valores Inegociáveis"
                    placeholder="Ex.: Clareza estratégica antes de volume"
                    items={values}
                    readOnly={readOnly}
                    onChange={setValues}
                  />
                </div>
              ) : null}

              {activeSection === "historias" ? (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-la-sans text-sm font-bold text-la-text-primary">
                        Histórias Utilizáveis em Roteiros
                      </h3>
                      <p className="font-la-sans text-xs text-la-text-muted">
                        Casos reais e episódios que os roteiros podem referenciar.
                      </p>
                    </div>
                    {!readOnly ? (
                      <button
                        type="button"
                        onClick={handleAddUsableStory}
                        className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-la-md border border-la-border-gold/55 bg-la-gold-faint px-3.5 font-la-sans text-xs font-semibold text-la-gold-light transition-colors hover:border-la-gold hover:bg-la-gold hover:text-la-text-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Nova História</span>
                      </button>
                    ) : null}
                  </div>

                  {usableStories.length === 0 ? (
                    <p className="rounded-la-md border border-dashed border-white/15 bg-black/35 p-6 text-center font-la-sans text-xs text-la-text-muted">
                      Nenhuma história utilizável cadastrada ainda.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {usableStories.map((story, idx) => (
                        <div
                          key={`usable-story-${idx}`}
                          className="flex flex-col gap-3 rounded-la-lg border border-white/10 bg-black/45 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              disabled={readOnly}
                              placeholder="Título da história"
                              value={story.title}
                              onChange={(e) => {
                                const next = [...usableStories];
                                next[idx] = { ...story, title: e.target.value };
                                setUsableStories(next);
                              }}
                              className="min-h-[2.75rem] flex-1 rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-xs font-semibold text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
                            />
                            {!readOnly ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setUsableStories((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                aria-label="Remover história"
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-la-md border border-white/10 text-la-text-muted transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>

                          <textarea
                            rows={3}
                            disabled={readOnly}
                            placeholder="Narrativa completa ou resumo estruturado da história..."
                            value={story.content}
                            onChange={(e) => {
                              const next = [...usableStories];
                              next[idx] = { ...story, content: e.target.value };
                              setUsableStories(next);
                            }}
                            className="rounded-la-md border border-white/12 bg-black/50 p-3 font-la-sans text-xs text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
                          />

                          <input
                            type="text"
                            disabled={readOnly}
                            placeholder="Tags separadas por vírgula (ex.: autoridade, bastidor, venda)"
                            value={story.tagsText}
                            onChange={(e) => {
                              const next = [...usableStories];
                              next[idx] = {
                                ...story,
                                tagsText: e.target.value,
                              };
                              setUsableStories(next);
                            }}
                            className="min-h-[2.75rem] rounded-la-md border border-white/12 bg-black/50 px-3 font-la-mono text-xs text-la-text-secondary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-60"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-white/10 px-6 py-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="min-h-[2.75rem] rounded-la-md border border-white/12 px-4 font-la-sans text-xs font-semibold text-la-text-secondary hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
              >
                Fechar
              </button>
              {!readOnly ? (
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-5 font-la-sans text-xs font-bold text-la-text-inverse hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Salvar Brand Story</span>
                </button>
              ) : null}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
