/**
 * Opening pictures in the browser, and keeping the customer's originals in their private storage
 * folder (Supabase bucket "artwork", see supabase/migrations/0002).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Artwork } from "./types";

/** Largest side, in pixels, of the copy used on screen. The original is kept for printing. */
const SCREEN_COPY_MAX_PX = 2400;

/**
 * Makes a smaller copy of a big photo for the preview, so dragging and zooming stay smooth.
 * Small images are used as they are.
 */
async function makeScreenCopy(image: HTMLImageElement): Promise<string> {
  const scale = SCREEN_COPY_MAX_PX / Math.max(image.naturalWidth, image.naturalHeight);
  if (scale >= 1) return image.src;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return image.src;
  context.fillStyle = "#ffffff"; // transparent parts of a PNG print as white paper
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return blob ? URL.createObjectURL(blob) : image.src;
}

/** Opens a picture file (or a stored original) for the designer. Throws if it isn't a readable image. */
export async function openPicture(file: Blob, name: string, storagePath: string | null = null): Promise<Artwork> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return {
      url,
      previewUrl: await makeScreenCopy(image),
      widthPx: image.naturalWidth,
      heightPx: image.naturalHeight,
      name,
      isSample: false,
      storagePath,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Uploads the original picture into the customer's own folder and returns where it's kept. */
export async function uploadPicture(supabase: SupabaseClient, userId: string, artwork: Artwork): Promise<string> {
  const original = await (await fetch(artwork.url)).blob();
  const extension = original.type === "image/png" ? "png" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("artwork").upload(path, original, { contentType: original.type });
  if (error) throw new Error("We couldn't upload your picture. Please check your connection and try again.");
  return path;
}

/** Downloads a stored original and opens it, for reopening a saved design. */
export async function downloadPicture(
  supabase: SupabaseClient,
  stored: { path: string; name: string },
): Promise<Artwork> {
  const { data, error } = await supabase.storage.from("artwork").download(stored.path);
  if (error || !data) throw new Error("We couldn't find this design's picture. You can upload it again.");
  return openPicture(data, stored.name, stored.path);
}
