export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;

export function validateImageUploadFile(
  file: File,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES
): string | null {
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return "Formato inválido. Envie uma imagem PNG, JPG ou WebP.";
  }

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return `A imagem excede o limite de ${maxMb} MB. Escolha um arquivo menor.`;
  }

  return null;
}
