"use client";

import { useActionState, useEffect, useRef } from "react";
import { errorText } from "./styles";
import { TextField } from "./text-field";

type Failure = { email: string; problem: string };

/** Where to go afterwards. Only ever somewhere in the admin. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/admin(\/[\w/-]*)?$/.test(next) ? next : "/admin";
}

async function explain(res: Response) {
  if (res.status === 401) return "That email and password don’t match.";
  if (res.status === 400) return "Check the email address.";
  if (res.status === 429) {
    const minutes = Math.ceil(
      Number(res.headers.get("X-Retry-After") ?? 300) / 60,
    );
    return `Too many tries. Wait ${minutes === 1 ? "a minute" : `${minutes} minutes`}, then try again.`;
  }
  return `Signing in failed with error ${res.status}. The server log has the reason.`;
}

async function signIn(_: Failure | null, data: FormData): Promise<Failure> {
  const email = String(data.get("email")).trim();
  const res = await fetch("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: data.get("password") }),
  }).catch(() => null);
  if (!res?.ok)
    return {
      email,
      problem: res
        ? await explain(res)
        : "The server didn’t answer. Check your connection and try again.",
    };
  // A full page load, and Back won't return to this form.
  window.location.replace(destination());
  // Stay busy until the next page arrives.
  return new Promise(() => {});
}

export function LoginForm() {
  const [failure, action, busy] = useActionState(signIn, null);
  const password = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (failure) password.current?.focus();
  }, [failure]);

  return (
    // With a function as its action, React holds on to a form sent before this page's scripts are ready
    // and handles it once they are. A plain form would put the password in the address bar.
    <form action={action} className="mt-8 grid gap-5">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        defaultValue={failure?.email}
        required
      />
      <TextField
        ref={password}
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {failure && !busy && (
        <p role="alert" className={`${errorText} mt-0!`}>
          {failure.problem}
        </p>
      )}
      <button
        type="submit"
        className="button button-solid mt-1"
        disabled={busy}
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
