"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/account/actions";

/** Shared sign-in / sign-up form. Plain <form action>, so it works without JS too. */
export function AuthForm({ mode, next }: { mode: "signin" | "signup"; next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "signin" ? signIn : signUp,
    {},
  );
  const other = mode === "signin" ? "/signup" : "/login";
  const nextQs = next !== "/" ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className="space-y-3 rounded-xl border border-line bg-surface p-5">
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted">Username</span>
        <input
          name="username"
          defaultValue={state.username}
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          className="field w-full"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted">Password</span>
        <input
          name="password"
          type="password"
          required
          minLength={mode === "signup" ? 8 : undefined}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          className="field w-full"
        />
      </label>
      {mode === "signup" && (
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted">Confirm password</span>
          <input name="confirm" type="password" required autoComplete="new-password" className="field w-full" />
        </label>
      )}

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>

      <p className="text-center text-xs text-muted">
        {mode === "signin" ? "No account yet? " : "Already have one? "}
        <Link href={`${other}${nextQs}`} className="text-accent hover:underline">
          {mode === "signin" ? "Create one" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
