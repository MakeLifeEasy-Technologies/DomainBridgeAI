"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getApiErrorMessage } from "@/app/lib/api-error";

type LoginFormProps = {
  publicSignupEnabled: boolean;
};

function getChallengeId(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("challengeId" in data)) {
    return null;
  }

  return typeof data.challengeId === "string" ? data.challengeId : null;
}

export default function LoginForm({ publicSignupEnabled }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [isPackage1, setIsPackage1] = useState(false);
  const [signupDisabledNotice, setSignupDisabledNotice] = useState(false);
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    setIsPackage1(searchParams.get("package") === "package1");
    setSignupDisabledNotice(!publicSignupEnabled && searchParams.get("signup") === "disabled");
  }, [publicSignupEnabled]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");
    setIsSubmitting(true);

    try {
      const awaitingCode = Boolean(challengeId);
      const response = await fetch(awaitingCode ? "/api/auth/verify-code" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(awaitingCode
          ? { challengeId, code: verificationCode }
          : { email, password, package: isPackage1 ? "package1" : "free" }),
      });
      const data: unknown = await response.json();

      if (!awaitingCode && response.status === 202) {
        const nextChallengeId = getChallengeId(data);
        if (!nextChallengeId) {
          setError("The sign-in service returned an invalid verification request.");
          return;
        }

        setChallengeId(nextChallengeId);
        setVerificationCode("");
        setPassword("");
        setStatusMessage("A six-digit sign-in code was sent to your email.");
        return;
      }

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

  const handleResendCode = async () => {
    setError("");
    setStatusMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId }),
      });
      const data: unknown = await response.json();

      if (!response.ok) {
        setError(getApiErrorMessage(data, "Unable to send a new code. Please try again."));
        return;
      }

      setVerificationCode("");
      setStatusMessage("A new sign-in code was sent to your email.");
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartOver = () => {
    setChallengeId("");
    setVerificationCode("");
    setPassword("");
    setError("");
    setStatusMessage("");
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
            <h2>{challengeId ? "Check your email" : isPackage1 ? "Continue to Package 1" : "Welcome back"}</h2>
            <p>
              {challengeId
                ? `Enter the six-digit code sent to ${email}. It expires in 10 minutes.`
                : isPackage1 ? "Enter the Package 1 username and password." : "Sign in to continue to your workspace."}
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {challengeId ? (
              <>
                <label htmlFor="login-code">Email verification code</label>
                <input
                  autoComplete="one-time-code"
                  autoFocus
                  id="login-code"
                  inputMode="numeric"
                  maxLength={6}
                  name="code"
                  onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  pattern="[0-9]{6}"
                  placeholder="Enter your 6-digit code"
                  required
                  type="text"
                  value={verificationCode}
                />
              </>
            ) : (
              <>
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
              </>
            )}

            {error && <p aria-live="polite" className="login-error" role="alert">{error}</p>}
            {statusMessage && <p aria-live="polite" className="login-status">{statusMessage}</p>}

            <button className="login-submit" disabled={isSubmitting} type="submit">
              {isSubmitting
                ? challengeId ? "Verifying..." : "Signing in..."
                : challengeId ? "Verify code" : isPackage1 ? "Sign in to Package 1" : "Sign in to workspace"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {challengeId && (
            <div className="login-secondary-actions">
              <button disabled={isSubmitting} onClick={handleResendCode} type="button">Resend code</button>
              <button disabled={isSubmitting} onClick={handleStartOver} type="button">Use a different account</button>
            </div>
          )}

          {!challengeId && !isPackage1 && publicSignupEnabled && (
            <p className="login-account-link">
              New to DomainBridge AI? <a href="/register">Create a free account</a>
            </p>
          )}

          <div className="login-security-note">
            <span aria-hidden="true">↗</span>
            <p>
              {challengeId
                ? "Codes are sent from info@makelifeeasy.co.in. Never share your sign-in code."
                : signupDisabledNotice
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
