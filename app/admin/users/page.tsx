"use client";

import { useEffect, useState } from "react";
import type { UserDirectoryEntry } from "@/app/lib/user-store";

function isUserDirectoryEntry(value: unknown): value is UserDirectoryEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.email === "string"
    && (record.role === "admin" || record.role === "super_admin" || record.role === "user")
    && (record.package === "free" || record.package === "package1")
    && (record.createdAt === null || typeof record.createdAt === "string");
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserDirectoryEntry[]>([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/users", { signal: controller.signal })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok) {
          const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
            ? data.error
            : "Unable to load accounts.";
          throw new Error(message);
        }

        if (
          typeof data !== "object"
          || data === null
          || !("users" in data)
          || !Array.isArray(data.users)
          || !data.users.every(isUserDirectoryEntry)
        ) {
          throw new Error("The account directory returned an invalid response.");
        }
        setUsers(data.users);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name !== "AbortError") {
          setError(loadError.message);
        }
      })
      .finally(() => setIsLoading(false));

    return () => controller.abort();
  }, []);

  return (
    <main className="directory-page">
      <header className="directory-topbar">
        <a className="directory-brand" href="/">MakeLifeEasy <span>/</span> DomainBridge AI</a>
        <nav aria-label="Workspace navigation">
          <a href="/">Workspace</a>
        </nav>
      </header>

      <section className="directory-intro">
        <p>ADMINISTRATION · ACCOUNT ACCESS</p>
        <h1>User directory</h1>
        <span>Review workspace accounts and their assigned roles. Passwords and password hashes are never returned.</span>
      </section>

      <section aria-label="Workspace accounts" className="directory-card">
        <div className="directory-card-heading">
          <div>
            <p>ACCOUNTS</p>
            <h2>{isLoading ? "Loading accounts" : `${users.length} accounts`}</h2>
          </div>
        </div>

        {error ? (
          <p aria-live="polite" className="directory-error" role="alert">{error}</p>
        ) : isLoading ? (
          <p className="directory-empty">Loading accounts...</p>
        ) : users.length === 0 ? (
          <p className="directory-empty">No accounts have been registered yet.</p>
        ) : (
          <div className="directory-table-wrap">
            <table className="directory-table">
              <thead>
                <tr><th>Account</th><th>Role</th><th>Package</th><th>Created</th></tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={`${user.email}-${user.package}`}>
                    <td>{user.email}</td>
                    <td>{user.role.replace("_", " ")}</td>
                    <td>{user.package === "package1" ? "Package 1" : "Free"}</td>
                    <td>{user.createdAt ? new Date(user.createdAt).toLocaleString() : "Environment account"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="directory-note">
          Account and procurement database integration is still pending. Do not use this prototype for
          sensitive production data until the deployment's data-handling controls have been reviewed.
        </p>
      </section>
    </main>
  );
}
