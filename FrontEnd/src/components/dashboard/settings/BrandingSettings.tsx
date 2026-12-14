"use client";

import Image from "next/image";
import React, { useEffect, useState } from "react";
import { Building2, CheckCircle, Loader2, UploadCloud } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { AppDispatch } from "@/lib/redux/store";
import {
  selectCurrentCompany,
  updateCurrentCompanySettings,
} from "@/lib/redux/slices/companySlice";
import { apiUpdateCompanySettings } from "@/lib/services/companyService";
import { uploadFileToR2 } from "@/lib/services/storageService";
import { validateImageUploadFile } from "@/lib/utils/imageUpload";

export function BrandingSettings() {
  const dispatch = useDispatch<AppDispatch>();
  const currentCompany = useSelector(selectCurrentCompany);

  const companyId = currentCompany?._id;
  const canManage = Boolean(currentCompany?.isCompanyManager);

  const [isLoading, setIsLoading] = useState<{ [key: string]: boolean }>({});
  const [successMsg, setSuccessMsg] = useState("");
  const [images, setImages] = useState({
    logoUrl: currentCompany?.settings?.logoUrl || "",
    headerUrl: currentCompany?.settings?.headerUrl || "",
    footerUrl: currentCompany?.settings?.footerUrl || "",
  });

  useEffect(() => {
    setImages({
      logoUrl: currentCompany?.settings?.logoUrl || "",
      headerUrl: currentCompany?.settings?.headerUrl || "",
      footerUrl: currentCompany?.settings?.footerUrl || "",
    });
    setSuccessMsg("");
  }, [
    currentCompany?._id,
    currentCompany?.settings?.logoUrl,
    currentCompany?.settings?.headerUrl,
    currentCompany?.settings?.footerUrl,
  ]);

  if (!currentCompany) {
    return (
      <div className="w-full max-w-4xl rounded-la-xl border border-white/10 bg-black/40 p-8 text-center text-la-text-primary">
        <Building2 className="mx-auto mb-3 h-8 w-8 text-la-gold" />
        <h3 className="font-la-sans font-bold">Nenhuma empresa selecionada</h3>
        <p className="mt-1 font-la-sans text-sm text-la-text-secondary">
          Selecione uma empresa para personalizar sua identidade visual.
        </p>
      </div>
    );
  }

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    fieldName: "logoUrl" | "headerUrl" | "footerUrl"
  ) => {
    const file = event.target.files?.[0];
    if (!file || !companyId || !canManage) return;

    const validationError = validateImageUploadFile(file);
    if (validationError) {
      toast.error(validationError);
      event.target.value = "";
      return;
    }

    try {
      setIsLoading((prev) => ({ ...prev, [fieldName]: true }));
      setSuccessMsg("");

      const fileUrl = await uploadFileToR2(file);
      const updatedSettings = {
        ...images,
        [fieldName]: fileUrl,
      };

      await apiUpdateCompanySettings(companyId, updatedSettings);

      setImages(updatedSettings);
      dispatch(updateCurrentCompanySettings(updatedSettings));
      setSuccessMsg("Imagem atualizada com sucesso na empresa!");
      toast.success("Identidade visual atualizada!");
    } catch (error: any) {
      toast.error(error?.message || "Falha ao fazer upload da imagem.");
    } finally {
      setIsLoading((prev) => ({ ...prev, [fieldName]: false }));
      event.target.value = "";
    }
  };

  const renderUploadBox = (
    title: string,
    description: string,
    fieldName: "logoUrl" | "headerUrl" | "footerUrl",
    aspectRatio: string
  ) => {
    const currentImage = images[fieldName];
    const loading = isLoading[fieldName];

    return (
      <div className="flex flex-col gap-3 rounded-la-lg border border-white/10 bg-black/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="font-la-sans text-sm font-bold text-la-text-primary">
              {title}
            </h3>
            <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
              {description}
            </p>
          </div>

          {currentImage && canManage && !loading ? (
            <label className="inline-flex min-h-[2.75rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-la-md border border-la-border-gold/55 bg-la-gold-faint px-3.5 font-la-sans text-xs font-semibold text-la-gold-light transition-colors hover:border-la-gold hover:bg-la-gold hover:text-la-text-inverse focus-within:ring-2 focus-within:ring-la-gold">
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Trocar Imagem</span>
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e, fieldName)}
              />
            </label>
          ) : null}
        </div>

        <div
          className={`group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-la-md border-2 border-dashed border-white/15 bg-black/35 transition-colors hover:border-la-border-gold/50 ${aspectRatio}`}
        >
          {loading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-la-gold" />
              <span className="font-la-mono text-xs font-semibold text-la-text-secondary">
                Enviando...
              </span>
            </div>
          ) : currentImage ? (
            <>
              <Image
                src={currentImage}
                alt={title}
                fill
                className="object-contain p-2"
                unoptimized
              />
              {canManage ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/65 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <label className="inline-flex min-h-[2.75rem] cursor-pointer items-center rounded-la-md bg-la-gold px-4 py-2 font-la-sans text-xs font-bold text-la-text-inverse shadow-md focus-within:ring-2 focus-within:ring-la-gold-light">
                    Trocar Imagem
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      className="sr-only"
                      onChange={(e) => handleFileUpload(e, fieldName)}
                    />
                  </label>
                </div>
              ) : null}
            </>
          ) : canManage ? (
            <label className="flex h-full min-h-[5rem] w-full cursor-pointer flex-col items-center justify-center p-4 text-center focus-within:ring-2 focus-within:ring-la-gold">
              <UploadCloud className="mb-2 h-8 w-8 text-la-text-muted" />
              <span className="font-la-sans text-xs font-semibold text-la-gold-light">
                Clique para anexar
              </span>
              <span className="mt-1 font-la-mono text-[0.6875rem] text-la-text-muted">
                PNG, JPG ou WebP (Máx. 2MB)
              </span>
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                className="sr-only"
                onChange={(e) => handleFileUpload(e, fieldName)}
              />
            </label>
          ) : (
            <span className="font-la-sans text-xs text-la-text-muted">
              Nenhuma imagem configurada.
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="border-b border-white/10 pb-4">
        <h2 className="font-la-sans text-lg font-bold tracking-tight text-la-text-primary">
          Identidade Visual e Papel Timbrado — {currentCompany.name}
        </h2>
        <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
          Personalize a logomarca padrão e o papel timbrado utilizado nos
          relatórios e documentos gerados para esta empresa e suas marcas.
        </p>
      </div>

      {successMsg ? (
        <div className="flex items-center gap-2 rounded-la-md border border-emerald-500/35 bg-emerald-500/10 p-3 font-la-sans text-xs font-semibold text-emerald-300">
          <CheckCircle className="h-4 w-4" /> {successMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {renderUploadBox(
          "Logomarca Oficial",
          "Utilizada nos documentos e materiais quando o papel timbrado não for configurado.",
          "logoUrl",
          "aspect-video max-h-48"
        )}
        {renderUploadBox(
          "Cabeçalho do Relatório (Header)",
          "Imagem panorâmica que ocupará o topo da folha A4. Recomendado: 2480 x 350 pixels.",
          "headerUrl",
          "aspect-[6/1] max-h-32"
        )}

        <div className="md:col-span-2">
          {renderUploadBox(
            "Rodapé do Relatório (Footer)",
            "Imagem panorâmica que ocupará a base da folha A4. Recomendado: 2480 x 250 pixels.",
            "footerUrl",
            "aspect-[8/1] max-h-24"
          )}
        </div>
      </div>
    </div>
  );
}
