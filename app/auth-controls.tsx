"use client";

import { useEffect, useState } from "react";
import type { UserRole } from "@/app/lib/auth";

type Account = { email: string; role: UserRole; package?: "free" | "package1" };

export default function AuthControls() {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not load account details.");
        }
        setAccount(await response.json() as Account);
      })
      .catch(() => setError("Account details unavailable."));
  }, []);

  const signOut = async () => {
    setIsSigningOut(true);
    setError("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("Sign-out failed.");
      }
      window.location.assign("/login");
    } catch {
      setError("Unable to sign out. Please try again.");
      setIsSigningOut(false);
    }
  };

  return (
    <div className="workspace-account">
      <div aria-live="polite" className="workspace-account-copy">
        <strong>{account?.email ?? "Workspace account"}</strong>
        <span>{account
          ? account.package === "package1" ? "Package 1 access" : account.role === "super_admin" ? "super admin access" : `${account.role} access`
          : error || "Loading account..."}</span>
      </div>
      {(account?.role === "admin" || account?.role === "super_admin") && (
        <a className="super-admin-link" href="/admin/users">User directory</a>
      )}
      {account?.role === "super_admin" && <a className="super-admin-link" href="/super-admin">Platform console</a>}
      <button disabled={isSigningOut} onClick={signOut} type="button">
        {isSigningOut ? "Signing out..." : "Sign out"}
      </button>
    </div>
  );
}
