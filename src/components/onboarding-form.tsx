"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function OnboardingForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("organizationName") ?? ""),
          branchName: String(form.get("branchName") ?? ""),
        }),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "The clinic workspace could not be created.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("Organization setup request failed.", error);
      setError("The clinic setup service is unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="onboarding-form" onSubmit={submit}>
      <label className="field">
        Clinic or organization name
        <input name="organizationName" required minLength={2} maxLength={120} />
      </label>
      <label className="field">
        First branch name
        <input name="branchName" required minLength={2} maxLength={120} />
      </label>
      {error && <p className="notice" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy}>
        {busy ? "Setting up..." : "Create clinic workspace"}
      </button>
    </form>
  );
}
