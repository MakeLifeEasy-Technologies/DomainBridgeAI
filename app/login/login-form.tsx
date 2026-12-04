"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getApiErrorMessage } from "@/app/lib/api-error";

type LoginFormProps = {
  publicSignupEnabled: boolean;
};

export default function LoginForm({ publicSignupEnabled }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [isPackage1, setIsPackage1] = useState(false);
  const [signupDisabledNotice, setSignupDisabledNotice] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    setIsPackage1(searchParams.get("package") === "package1");
    setSignupDisabledNotice(!publicSignupEnabled && searchParams.get("signup") === "disabled");
  }, [publicSignupEnabled]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, package: isPackage1 ? "package1" : "free" }),
      });
      const data: unknown = await response.json();

      if (!response.ok) {
        setError(getApiErrorMessage(data, "Unable to sign in. Please try again."));
        return;
      }

      const next = new URLSearchParams(window.location.search).get("next");
      window.location.assign(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <header className="login-brandbar">
        <a aria-label="MakeLifeEasy home" className="login-brand" href="https://www.makelifeeasy.co.in/">
          <span aria-hidden="true">m</span>
          <strong>make<span>life</span>easy</strong>
        </a>
        <span className="login-product-label">DOMAINBRIDGE AI <i /> BUSINESS WORKSPACE</span>
      </header>

      <section aria-labelledby="login-title" className="login-layout">
        <div className="login-intro">
          <p className="login-eyebrow">{isPackage1 ? "PACKAGE 1 · APPLY TO YOUR WORKSPACE" : "A MORE THOUGHTFUL WAY TO WORK"}</p>
          <h1 id="login-title">{isPackage1 ? "Your work deserves a clearer way forward." : "Good work starts with the right context."}</h1>
          <p className="login-description">
            {isPackage1
              ? "Sign in with your Package 1 account to continue to the DomainBridge AI workspace."
              : "A focused workspace for procurement teams to review purchase orders, understand supplier risk, and prepare clear follow-ups."}
          </p>
          <div className="login-feature-list">
            <div><span>01</span><p>Bring purchase-order and supplier context together.</p></div>
            <div><span>02</span><p>Spot delivery risks and follow-up priorities.</p></div>
            <div><span>03</span><p>Keep people in control of every supplier message.</p></div>
          </div>
          <a className="login-back-link" href="/packages">
            Explore model access options <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="login-card">
          <div className="login-card-heading">
            <p className="login-eyebrow">{isPackage1 ? "PACKAGE 1" : "DOMAINBRIDGE AI"}</p>
            <h2>{isPackage1 ? "Continue to Package 1" : "Welcome back"}</h2>
            <p>{isPackage1 ? "Enter the Package 1 username and password." : "Sign in to continue to your workspace."}</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">{isPackage1 ? "Package 1 username" : "Work email or admin username"}</label>
            <input
              autoComplete="username"
              id="login-email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder={isPackage1 ? "Enter your Package 1 username" : "Enter your email or username"}
              required
              type="text"
              value={email}
            />

            <div className="login-password-label">
              <label htmlFor="login-password">Password</label>
              <span>Secure sign-in</span>
            </div>
            <input
              autoComplete="current-password"
              id="login-password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
              type="password"
              value={password}
            />

            {error && <p aria-live="polite" className="login-error" role="alert">{error}</p>}

            <button className="login-submit" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Signing in..." : isPackage1 ? "Sign in to Package 1" : "Sign in to workspace"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {!isPackage1 && publicSignupEnabled && (
            <p className="login-account-link">
              New to DomainBridge AI? <a href="/register">Create a free account</a>
            </p>
          )}

          <div className="login-security-note">
            <span aria-hidden="true">↗</span>
            <p>
              {signupDisabledNotice
                ? "Free account signup is currently closed. Contact the workspace administrator for access."
                : "Your workspace is private. Sign-in access is managed by your administrator."}
            </p>
          </div>
        </div>
      </section>

      <footer className="login-footer">
        <span><a href="/packages">View packages</a> · © MakeLifeEasy</span>
        <span>DOMAINBRIDGE AI <i /> PROCUREMENT WORKSPACE</span>
      </footer>
    </main>
  );
}
