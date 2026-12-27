"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "").trim();

    try {
      const result =
        mode === "signin"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ email, password, name });

      if (result.error) {
        setError(result.error.message ?? "Unable to authenticate. Please try again.");
        return;
      }

      if (mode === "signup") {
        setMessage("Check your email to verify your account before signing in.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("Authentication request failed.", error);
      setError("The sign-in service is unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">{mode === "signin" ? "Welcome back" : "Get started"}</p>
      <h2>{mode === "signin" ? "Sign in to ClinicOS" : "Create your account"}</h2>
      <p className="auth-subtitle">
        {mode === "signin"
          ? "Enter your details to access your clinic workspace."
          : "Use your work email to set up your clinic workspace."}
      </p>
      <form onSubmit={submit}>
        {mode === "signup" && (
          <label className="field">
            Full name
            <input name="name" autoComplete="name" required maxLength={120} />
          </label>
        )}
        <label className="field">
          Work email
          <input name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <label className="field">
          Password
          <input
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={12}
            maxLength={128}
            required
          />
          {mode === "signup" && (
            <span style={{ color: "var(--muted)", fontSize: 11 }}>
              Use at least 12 characters.
            </span>
          )}
        </label>
        {error && <p className="notice" role="alert">{error}</p>}
        {message && <p className="success-notice" role="status">{message}</p>}
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
      <p className="auth-toggle">
        {mode === "signin" ? "New to ClinicOS? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => {
            setError("");
            setMessage("");
            setMode(mode === "signin" ? "signup" : "signin");
          }}
        >
          {mode === "signin" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </>
  );
}
