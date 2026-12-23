import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import sharp from "sharp";

/** Vercel refuses request bodies over 4.5 MB, so stop a little short of that everywhere. */
export const MAX_UPLOAD = 4 * 1024 * 1024;

const FOLDER = path.join(process.cwd(), "data", "uploads");
const NAME = /^[0-9a-f-]{36}\.webp$/;

/** A problem the person uploading can fix; the message is shown to them. */
export class UploadError extends Error {}

/** Re-encodes an image and stores it. Returns the address to use in `src`. */
export async function storeImage(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD)
    throw new UploadError(
      "That image is over 4 MB. Export a smaller one and try again.",
    );
  let image: Buffer;
  try {
    // Decoding decides what counts as an image; the browser's file type is only a claim.
    image = await sharp(Buffer.from(await file.arrayBuffer()), {
      animated: true,
      limitInputPixels: 60_000_000,
    })
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
  } catch {
    throw new UploadError(
      "That file isn’t an image this site can read. Use PNG, JPEG, WebP, AVIF or GIF.",
    );
  }
  const name = `${randomUUID()}.webp`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`projects/${name}`, image, {
      access: "public",
      contentType: "image/webp",
    });
    return blob.url;
  }
  if (process.env.VERCEL) {
    throw new UploadError(
      "Uploads need a Vercel Blob store on this deployment. Connect one in the Vercel dashboard.",
    );
  }
  await mkdir(FOLDER, { recursive: true });
  await writeFile(path.join(FOLDER, name), image);
  return `/media/${name}`;
}

/** Reads back an image stored on this machine, or null. */
export async function readLocalImage(name: string) {
  if (!NAME.test(name)) return null;
  try {
    return await readFile(path.join(FOLDER, name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
