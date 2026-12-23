/** Same limit as src/server/media.ts, checked here so a big file fails before it is sent. */
const MAX_UPLOAD = 4 * 1024 * 1024;

/** Naming the types makes iPhones convert their HEIC photos to JPEG. */
export const IMAGE_TYPES =
  "image/png,image/jpeg,image/webp,image/avif,image/gif";

/** Large screenshots and photos are scaled down here. The server keeps at most 2000 px of width anyway. */
async function scaleDown(file: File): Promise<Blob> {
  // Redrawing would freeze an animation on its first frame.
  if (file.size <= MAX_UPLOAD || file.type === "image/gif") return file;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return file;
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  // Browsers that can't write WebP hand back a PNG instead, which may still be too big.
  return (
    (await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/webp", 0.92),
    )) ?? file
  );
}

/** Sends an image to the server and returns its address. Every error it throws can be shown as it is. */
export async function uploadImage(file: File): Promise<string> {
  const image = await scaleDown(file);
  if (image.size > MAX_UPLOAD)
    throw new Error(
      "That image is over 4 MB. Export a smaller one and try again.",
    );
  const body = new FormData();
  body.set("file", image, file.name);
  const res = await fetch("/api/admin/media", { method: "POST", body }).catch(
    () => null,
  );
  if (!res)
    throw new Error(
      "The server didn’t answer. Check your connection and try again.",
    );
  const answer: { url?: string; error?: string } | null = await res
    .json()
    .catch(() => null);
  if (res.ok && answer?.url) return answer.url;
  if (res.status === 401)
    throw new Error(
      "You’re signed out. Sign in again in a new tab, then retry the upload here.",
    );
  throw new Error(
    answer?.error ?? `The upload failed with error ${res.status}.`,
  );
}
