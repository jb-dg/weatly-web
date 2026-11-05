import { supabase } from "./supabase";

const MEDIA_BUCKET = "media";
const JPEG_EXTENSION = "jpg";
const JPEG_CONTENT_TYPE = "image/jpeg";
const JPEG_QUALITY = 0.86;

type PickAndUploadImageOptions = {
  pathPrefix: string;
  fileNamePrefix: string;
  aspect?: [number, number];
};

/** Ouvre le sélecteur de fichiers du navigateur ; null si l'utilisateur annule. */
const pickImageFile = (): Promise<File | null> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";

    const finish = (file: File | null) => {
      input.remove();
      resolve(file);
    };

    input.addEventListener("change", () => finish(input.files?.[0] ?? null), {
      once: true,
    });
    input.addEventListener("cancel", () => finish(null), { once: true });

    document.body.appendChild(input);
    input.click();
  });

/** Convertit l'image choisie (PNG, WebP, etc.) en JPEG, comme l'app. */
const toJpegBytes = async (file: File): Promise<ArrayBuffer> => {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("empty-image-file");
    }
    // Fond blanc : un PNG transparent ne doit pas devenir noir en JPEG.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, JPEG_CONTENT_TYPE, JPEG_QUALITY),
    );
    const bytes = blob ? await blob.arrayBuffer() : new ArrayBuffer(0);
    if (bytes.byteLength === 0) {
      throw new Error("empty-image-file");
    }
    return bytes;
  } finally {
    bitmap.close();
  }
};

export const pickAndUploadImage = async ({
  pathPrefix,
  fileNamePrefix,
}: PickAndUploadImageOptions): Promise<string | null> => {
  const file = await pickImageFile();
  if (!file) {
    return null;
  }

  const bytes = await toJpegBytes(file);
  const safePrefix = pathPrefix.replace(/^\/+|\/+$/g, "");
  const path = `${safePrefix}/${fileNamePrefix}-${Date.now()}.${JPEG_EXTENSION}`;

  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, bytes, {
      contentType: JPEG_CONTENT_TYPE,
      upsert: true,
    });

  if (error) {
    if (error.message.toLowerCase().includes("bucket not found")) {
      throw new Error("media-bucket-not-found");
    }
    throw error;
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};
