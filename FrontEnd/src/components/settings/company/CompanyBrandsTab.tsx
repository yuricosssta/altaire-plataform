"use client";

import Image from "next/image";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  BookOpen,
  Loader2,
  Pencil,
  Plus,
  Tag,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { BrandFormModal } from "@/components/company/BrandFormModal";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { AppDispatch } from "@/lib/redux/store";
import {
  removeBrandFromList,
  selectCompanyBrands,
  selectCurrentCompany,
  updateBrandInList,
} from "@/lib/redux/slices/companySlice";
import { apiDeleteBrand, apiUpdateBrand } from "@/lib/services/brandService";
import { uploadFileToR2 } from "@/lib/services/storageService";
import { validateImageUploadFile } from "@/lib/utils/imageUpload";
import type { IBrand } from "@/types/company";
import { BrandStoryModal } from "./BrandStoryModal";

export function CompanyBrandsTab() {
  const dispatch = useDispatch<AppDispatch>();
  const currentCompany = useSelector(selectCurrentCompany);
  const brands = useSelector(selectCompanyBrands);

  const [brandModal, setBrandModal] = useState<{
    open: boolean;
    mode: "create" | "edit";
    brand: IBrand | null;
  }>({ open: false, mode: "create", brand: null });

  const [brandStoryTarget, setBrandStoryTarget] = useState<IBrand | null>(null);
  const [brandPendingDelete, setBrandPendingDelete] = useState<IBrand | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [uploadingBrandId, setUploadingBrandId] = useState<string | null>(null);

  if (!currentCompany) return null;

  const canManage = Boolean(currentCompany.isCompanyManager);

  const handleLogoUpload = async (
    brand: IBrand,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file || !canManage) return;

    const validationError = validateImageUploadFile(file);
    if (validationError) {
      toast.error(validationError);
      event.target.value = "";
      return;
    }

    try {
      setUploadingBrandId(brand._id);
      const logoUrl = await uploadFileToR2(file);
      const updated = await apiUpdateBrand(brand._id, { logoUrl });
      dispatch(updateBrandInList(updated));
      toast.success(`Logo da marca "${brand.name}" atualizada.`);
    } catch (err: unknown) {
      const msg =
        (err as { message?: string })?.message ||
        "Não foi possível enviar a logomarca.";
      toast.error(msg);
    } finally {
      setUploadingBrandId(null);
      event.target.value = "";
    }
  };

  const handleConfirmDelete = async () => {
    if (!brandPendingDelete) return;
    try {
      setIsDeleting(true);
      await apiDeleteBrand(brandPendingDelete._id);
      dispatch(removeBrandFromList(brandPendingDelete._id));
      toast.success(`Marca "${brandPendingDelete.name}" removida.`);
      setBrandPendingDelete(null);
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
        "Não foi possível excluir a marca.";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-la-sans text-lg font-bold text-la-text-primary">
            Marcas de {currentCompany.name}
          </h2>
          <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
            Cada marca possui logomarca, nicho, posicionamento e Brand Story
            próprios, herdando o papel timbrado padrão da empresa.
          </p>
        </div>

        {canManage ? (
          <button
            type="button"
            onClick={() =>
              setBrandModal({ open: true, mode: "create", brand: null })
            }
            className="inline-flex min-h-[2.75rem] shrink-0 items-center gap-2 rounded-la-md bg-la-gold px-4 py-2 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Marca</span>
          </button>
        ) : null}
      </div>

      {brands.length === 0 ? (
        <div className="rounded-la-lg border border-dashed border-white/15 bg-black/35 p-10 text-center">
          <Tag className="mx-auto mb-2.5 h-7 w-7 text-la-gold" />
          <h3 className="font-la-sans text-sm font-bold text-la-text-primary">
            Nenhuma marca cadastrada nesta empresa
          </h3>
          <p className="mt-1 font-la-sans text-xs text-la-text-muted">
            Crie a primeira marca para organizar projetos editoriais e seu
            Brand Story.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {brands.map((brand) => {
            const isUploadingLogo = uploadingBrandId === brand._id;
            return (
              <article
                key={brand._id}
                className="flex flex-col justify-between gap-4 rounded-la-lg border border-white/10 bg-black/40 p-5 transition-colors hover:border-white/20"
              >
                <div className="flex items-start gap-4">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-la-lg border border-la-border-gold/45 bg-la-gold-faint">
                    {isUploadingLogo ? (
                      <Loader2 className="h-5 w-5 animate-spin text-la-gold" />
                    ) : brand.logoUrl ? (
                      <Image
                        src={brand.logoUrl}
                        alt={brand.name}
                        fill
                        className="object-contain p-1.5"
                        unoptimized
                      />
                    ) : (
                      <span className="font-la-mono text-sm font-bold text-la-gold-light">
                        {brand.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-la-sans text-base font-bold text-la-text-primary">
                        {brand.name}
                      </h3>
                      {brand.niche ? (
                        <span className="rounded-la-full border border-la-border-gold/40 bg-la-gold-faint px-2 py-0.5 font-la-mono text-[0.625rem] text-la-gold-light">
                          {brand.niche}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 font-la-sans text-xs leading-relaxed text-la-text-secondary">
                      {brand.description ||
                        "Sem descrição de posicionamento cadastrada."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBrandStoryTarget(brand)}
                      className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-la-md border border-la-border-gold/55 bg-la-gold-faint px-3.5 font-la-sans text-xs font-semibold text-la-gold-light transition-colors hover:border-la-gold hover:bg-la-gold hover:text-la-text-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Brand Story</span>
                    </button>

                    {canManage ? (
                      <label className="inline-flex min-h-[2.75rem] cursor-pointer items-center gap-1.5 rounded-la-md border border-white/12 bg-white/[0.03] px-3.5 font-la-sans text-xs font-medium text-la-text-secondary transition-colors hover:border-white/25 hover:text-la-text-primary focus-within:ring-2 focus-within:ring-la-gold">
                        <UploadCloud className="h-3.5 w-3.5 text-la-gold" />
                        <span>{brand.logoUrl ? "Trocar Logo" : "Logo"}</span>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/webp"
                          disabled={isUploadingLogo}
                          className="sr-only"
                          onChange={(e) => handleLogoUpload(brand, e)}
                        />
                      </label>
                    ) : null}
                  </div>

                  {canManage ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setBrandModal({ open: true, mode: "edit", brand })
                        }
                        title="Editar marca"
                        aria-label={`Editar marca ${brand.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-la-md border border-white/10 bg-white/[0.03] text-la-text-secondary transition-colors hover:border-la-border-gold/55 hover:text-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold sm:h-10 sm:w-10"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrandPendingDelete(brand)}
                        title="Excluir marca"
                        aria-label={`Excluir marca ${brand.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-la-md border border-white/10 bg-white/[0.03] text-la-text-muted transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold sm:h-10 sm:w-10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BrandFormModal
        open={brandModal.open}
        mode={brandModal.mode}
        companyId={currentCompany._id}
        brand={brandModal.brand}
        onClose={() =>
          setBrandModal({ open: false, mode: "create", brand: null })
        }
      />

      <BrandStoryModal
        open={Boolean(brandStoryTarget)}
        brand={brandStoryTarget}
        onClose={() => setBrandStoryTarget(null)}
      />

      <ConfirmActionDialog
        open={Boolean(brandPendingDelete)}
        onOpenChange={(open) => {
          if (!open) setBrandPendingDelete(null);
        }}
        title={`Excluir marca "${brandPendingDelete?.name || ""}"?`}
        description="Esta ação remove a marca da empresa. Só é possível excluir marcas que não possuem projetos editoriais ativos."
        confirmLabel="Excluir Marca"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
