import { storeImage, UploadError } from "@/server/media";
import { getAdmin } from "@/server/session";

export async function POST(request: Request) {
  if (!(await getAdmin()))
    return Response.json(
      { error: "Sign in again to upload." },
      { status: 401 },
    );
  const file = (await request.formData()).get("file");
  if (!(file instanceof File))
    return Response.json({ error: "No file was sent." }, { status: 400 });
  try {
    return Response.json({ url: await storeImage(file) });
  } catch (error) {
    if (error instanceof UploadError)
      return Response.json({ error: error.message }, { status: 422 });
    console.error("Image upload failed", error);
    return Response.json(
      { error: "The image could not be saved. The server log has the reason." },
      { status: 500 },
    );
  }
}
