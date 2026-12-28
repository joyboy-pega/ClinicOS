"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { AlertIcon, CheckIcon } from "@/components/workspace/icons";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const showDevCreds = process.env.NODE_ENV !== "production";

  function switchMode(nextMode: "signin" | "signup") {
    setError("");
    setMessage("");
    setMode(nextMode);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    const data = new FormData(event.currentTarget);
    const submitEmail = String(data.get("email") ?? "").trim();
    const submitPassword = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "").trim();

    try {
      const result =
        mode === "signin"
          ? await authClient.signIn.email({ email: submitEmail, password: submitPassword })
          : await authClient.signUp.email({ email: submitEmail, password: submitPassword, name });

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
    } catch (failure) {
      console.error("Authentication request failed.", failure);
      setError("The sign-in service is unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="auth-mode-switch" role="group" aria-label="Authentication mode">
        <button
          type="button"
          className="auth-mode-tab"
          aria-pressed={mode === "signin"}
          onClick={() => switchMode("signin")}
        >
          Sign in
        </button>
        <button
          type="button"
          className="auth-mode-tab"
          aria-pressed={mode === "signup"}
          onClick={() => switchMode("signup")}
        >
          Create account
        </button>
      </div>
      <h2>{mode === "signin" ? "Welcome back" : "Set up your account"}</h2>
      <p className="auth-subtitle">
        {mode === "signin"
          ? "Enter your details to open your clinic workspace."
          : "Use your work email to register your clinic owner account."}
      </p>
      <form onSubmit={submit}>
        {mode === "signup" && (
          <label className="field">
            Full name
            <input
              name="name"
              autoComplete="name"
              placeholder="Dr. Ananya Rao"
              required
              maxLength={120}
            />
          </label>
        )}
        <label className="field">
          Work email
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@clinic.org"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="field">
          Password
          <input
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            placeholder={mode === "signup" ? "Minimum 12 characters" : "Enter your password"}
            minLength={12}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {mode === "signup" && (
            <span className="field-hint">Use at least 12 characters for account security.</span>
          )}
        </label>
        {error && (
          <div className="notice" role="alert">
            <span className="notice-content">
              <AlertIcon />
              <span>{error}</span>
            </span>
          </div>
        )}
        {message && (
          <div className="success-notice" role="status">
            <span className="notice-content">
              <CheckIcon />
              <span>{message}</span>
            </span>
          </div>
        )}
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in to workspace" : "Create account"}
        </button>
      </form>
      {showDevCreds && mode === "signin" && (
        <div className="demo-creds-box">
          <div className="demo-creds-header">
            <span className="demo-creds-label">Local demo credentials</span>
          </div>
          <div className="demo-creds-row">
            <span>Email</span>
            <code>admin@clinicos.local</code>
          </div>
          <div className="demo-creds-row">
            <span>Password</span>
            <code>ClinicOS@2026!</code>
          </div>
          <button
            type="button"
            className="demo-fill-btn"
            onClick={() => {
              setEmail("admin@clinicos.local");
              setPassword("ClinicOS@2026!");
              setError("");
            }}
          >
            Use demo credentials
          </button>
        </div>
      )}
      <p className="auth-toggle">
        {mode === "signin" ? "New to ClinicOS? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </>
  );
}
