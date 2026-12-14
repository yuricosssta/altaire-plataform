"use client";

import Image from "next/image";
import React, { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import { Loader2, Sparkles, Tag, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppDispatch } from "@/lib/redux/store";
import {
  addBrand,
  setSelectedBrandId,
  updateBrandInList,
} from "@/lib/redux/slices/companySlice";
import {
  apiCreateCompanyBrand,
  apiUpdateBrand,
} from "@/lib/services/brandService";
import { uploadFileToR2 } from "@/lib/services/storageService";
import { validateImageUploadFile } from "@/lib/utils/imageUpload";
import { IBrand } from "@/types/company";

interface BrandFormModalProps {
  mode: "create" | "edit";
  companyId: string;
  brand?: IBrand | null;
  open: boolean;
  onClose: () => void;
  onSaved?: (brand: IBrand) => void;
}

export function BrandFormModal({
  mode,
  companyId,
  brand,
  open,
  onClose,
  onSaved,
}: BrandFormModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [name, setName] = useState("");
  const [niche, setNiche] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (mode === "edit" && brand) {
      setName(brand.name || "");
      setNiche(brand.niche || "");
      setDescription(brand.description || "");
      setLogoUrl(brand.logoUrl || "");
    } else {
      setName("");
      setNiche("");
      setDescription("");
      setLogoUrl("");
    }
  }, [open, mode, brand]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateImageUploadFile(file);
    if (validationError) {
      setErrorMsg(validationError);
      toast.error(validationError);
      e.target.value = "";
      return;
    }

    try {
      setErrorMsg(null);
      setIsUploadingLogo(true);
      const uploadedUrl = await uploadFileToR2(file);
      setLogoUrl(uploadedUrl);
      toast.success("Logomarca enviada.");
    } catch (err: any) {
      const msg = err?.message || "Falha ao enviar logomarca.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg("Informe um nome com pelo menos 2 caracteres.");
      return;
    }

    try {
      setIsSubmitting(true);
      if (mode === "edit" && brand) {
        const updated = await apiUpdateBrand(brand._id, {
          name: name.trim(),
          niche: niche.trim() || undefined,
          description: description.trim() || undefined,
          logoUrl: logoUrl.trim() || undefined,
        });
        dispatch(updateBrandInList(updated));
        toast.success(`Marca "${updated.name}" atualizada com sucesso.`);
        onSaved?.(updated);
      } else {
        const created = await apiCreateCompanyBrand(companyId, {
          name: name.trim(),
          niche: niche.trim() || undefined,
          description: description.trim() || undefined,
          logoUrl: logoUrl.trim() || undefined,
        });
        dispatch(addBrand(created));
        dispatch(setSelectedBrandId(created._id));
        toast.success(`Marca "${created.name}" criada com sucesso.`);
        onSaved?.(created);
      }
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Não foi possível salvar a marca.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSubmitting && !isUploadingLogo) onClose();
      }}
    >
      <DialogContent
        data-la-surface="dark"
        className="z-[200] w-[calc(100vw-2rem)] max-w-md gap-0 rounded-la-xl border border-la-border-gold/55 bg-[#090C14] p-6 text-la-text-primary shadow-2xl [&>button]:top-3.5 [&>button]:right-3.5 [&>button]:flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-la-md [&>button]:text-la-text-muted [&>button]:hover:bg-white/[0.06] [&>button]:hover:text-la-text-primary [&>button]:focus-visible:ring-la-gold"
      >
        <DialogHeader className="border-b border-white/10 pb-3.5 pr-10 text-left">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-la-gold" />
            <DialogTitle className="font-la-sans text-base font-bold text-la-text-primary">
              {mode === "edit" ? "Editar Marca" : "Nova Marca da Empresa"}
            </DialogTitle>
          </div>
          <DialogDescription className="font-la-sans text-xs text-la-text-muted">
            Defina a identidade básica e o posicionamento desta marca.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-la-md border border-red-500/40 bg-red-500/10 px-3 py-2 font-la-sans text-xs text-red-200"
            >
              {errorMsg}
            </div>
          ) : null}

          <label className="flex flex-col gap-1.5">
            <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              Nome da Marca *
            </span>
            <input
              type="text"
              required
              minLength={2}
              placeholder="Ex.: Altaire Academy"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              Nicho Principal (Opcional)
            </span>
            <input
              type="text"
              placeholder="Ex.: Educação Corporativa"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="min-h-[2.75rem] w-full rounded-la-md border border-white/12 bg-black/50 px-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              Descrição / Posicionamento (Opcional)
            </span>
            <textarea
              rows={3}
              placeholder="Resumo do posicionamento desta marca..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-la-md border border-white/12 bg-black/50 p-3 font-la-sans text-sm text-la-text-primary focus:border-la-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-la-text-secondary">
              Logomarca da Marca (PNG/JPG/WebP, máx. 2MB)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-la-md border border-la-border-gold/45 bg-la-gold-faint">
                {isUploadingLogo ? (
                  <Loader2 className="h-4 w-4 animate-spin text-la-gold" />
                ) : logoUrl ? (
                  <Image
                    src={logoUrl}
                    alt="Preview da logomarca"
                    fill
                    className="object-contain p-1"
                    unoptimized
                  />
                ) : (
                  <Tag className="h-4 w-4 text-la-gold" />
                )}
              </div>
              <label className="inline-flex min-h-[2.75rem] cursor-pointer items-center gap-2 rounded-la-md border border-white/15 bg-black/50 px-3.5 font-la-sans text-xs font-semibold text-la-text-primary transition-colors hover:border-la-border-gold focus-within:ring-2 focus-within:ring-la-gold">
                <UploadCloud className="h-3.5 w-3.5 text-la-gold" />
                <span>{logoUrl ? "Trocar Logo" : "Enviar Logo"}</span>
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  disabled={isUploadingLogo}
                  className="sr-only"
                  onChange={handleLogoUpload}
                />
              </label>
              {logoUrl ? (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="inline-flex min-h-[2.75rem] items-center rounded-la-md border border-white/10 px-3 font-la-sans text-xs font-medium text-la-text-muted transition-colors hover:border-red-500/40 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                >
                  Remover
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={isSubmitting || isUploadingLogo}
              onClick={onClose}
              className="min-h-[2.75rem] rounded-la-md border border-white/12 px-4 font-la-sans text-xs font-semibold text-la-text-secondary transition-colors hover:text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingLogo}
              className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-la-md bg-la-gold px-4 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {mode === "edit" ? "Salvar Marca" : "Criar Marca"}
              </span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
