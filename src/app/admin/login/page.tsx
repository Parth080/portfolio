import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { Mark } from "@/components/icons";
import { hasOwner } from "@/server/admin-queries";
import { getAdmin } from "@/server/session";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-svh place-items-center px-5 py-14">
      <div className="w-full max-w-[23rem]">
        <Link
          href="/"
          aria-label="Back to the site"
          className="-ml-2 inline-block rounded-lg p-2"
        >
          <Mark />
        </Link>
        <h1 className="display mt-5 text-title">Sign in</h1>
        <LoginForm />
        <Suspense fallback={null}>
          <Visitor />
        </Suspense>
      </div>
    </main>
  );
}

async function Visitor() {
  if (await getAdmin()) redirect("/admin");
  if (await hasOwner()) return null;
  return (
    <p className="mt-8 rounded-xl bg-raised p-4 leading-snug">
      There’s no account yet. In the project folder, run{" "}
      <code className="font-mono text-[0.9375rem] font-semibold">
        pnpm admin
      </code>{" "}
      to create one.
    </p>
  );
}
