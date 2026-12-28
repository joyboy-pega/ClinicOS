"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
    } catch (failure) {
      console.error("Organization setup request failed.", failure);
      setError("The clinic setup service is unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="onboarding-form grid gap-3" onSubmit={submit}>
      <label className="field">
        <span>
          Clinic or organization name
          <span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span>
        </span>
        <Input
          name="organizationName"
          placeholder="e.g. City Care Clinic"
          required
          minLength={2}
          maxLength={120}
        />
      </label>
      <label className="field">
        <span>
          First branch name
          <span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span>
        </span>
        <Input
          name="branchName"
          placeholder="e.g. Indiranagar"
          required
          minLength={2}
          maxLength={120}
        />
      </label>
      {error && <Alert variant="danger" role="alert">{error}</Alert>}
      <Button type="submit" disabled={busy} className="mt-1 w-full">
        {busy ? "Setting up…" : "Create clinic workspace"}
      </Button>
    </form>
  );
}
