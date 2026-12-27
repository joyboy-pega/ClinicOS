"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState(false);

  async function signOut() {
    setError(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError(true);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch (failure) {
      console.error("Sign-out request failed.", failure);
      setError(true);
    }
  }

  return (
    <button className="signout" onClick={signOut} aria-label={error ? "Sign out failed" : "Sign out"}>
      {error ? "Try again" : "Sign out"}
    </button>
  );
}
