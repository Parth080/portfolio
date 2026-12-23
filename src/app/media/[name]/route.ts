import { readLocalImage } from "@/server/media";

/** Serves images uploaded while running without Vercel Blob. */
export async function GET(
  _: Request,
  { params }: RouteContext<"/media/[name]">,
) {
  const image = await readLocalImage((await params).name);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
