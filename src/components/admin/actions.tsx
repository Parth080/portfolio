"use server";

import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { Markdown } from "@/components/markdown";
import { deleteProject } from "@/server/project-actions";
import { getAdmin } from "@/server/session";

export type Rendered =
  { ok: true; view: ReactNode } | { ok: false; problem: string };

/** Renders a write-up exactly as the public page will, without saving it. */
export async function renderWriteUp(source: string): Promise<Rendered> {
  if (!(await getAdmin()))
    return {
      ok: false,
      problem:
        "You’re signed out. Sign in again in a new tab, then try the preview here.",
    };
  const text = z.string().max(60_000).safeParse(source);
  if (!text.success)
    return { ok: false, problem: "The write-up is over 60,000 characters." };
  return { ok: true, view: <Markdown source={text.data} /> };
}

export async function deleteAndLeave(id: string) {
  await deleteProject(id);
  redirect("/admin");
}
