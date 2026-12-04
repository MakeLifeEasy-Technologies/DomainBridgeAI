"use client";

import { useState, type FormEvent } from "react";
import { getApiErrorMessage } from "@/app/lib/api-error";

function getChallengeId(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("challengeId" in data)) {
    return null;
  }

  return typeof data.challengeId === "string" ? data.challengeId : null;
}

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");

    const awaitingCode = Boolean(challengeId);
    if (!awaitingCode && password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(awaitingCode ? "/api/auth/verify-code" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(awaitingCode
          ? { challengeId, code: verificationCode }
          : { email, password }),
      });
      const data: unknown = await response.json();

      if (!awaitingCode && response.status === 202) {
        const nextChallengeId = getChallengeId(data);
        if (!nextChallengeId) {
          setError("The registration service returned an invalid verification request.");
          return;
        }

        setChallengeId(nextChallengeId);
        setVerificationCode("");
        setPassword("");
        setConfirmPassword("");
        setStatusMessage("A six-digit verification code was sent to your email.");
        return;
      }

      if (!response.ok) {
        setError(getApiErrorMessage(data, "Unable to create your account."));
        return;
      }

      window.location.assign("/");
    } catch {
      setError("Unable to reach the registration service. Check your connection and try again.");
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
      setStatusMessage("A new verification code was sent to your email.");
    } catch {
      setError("Unable to reach the registration service. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartOver = () => {
    setChallengeId("");
    setVerificationCode("");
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
        <span className="login-product-label">DOMAINBRIDGE AI <i /> FREE WORKSPACE</span>
      </header>

      <section aria-labelledby="register-title" className="login-layout">
        <div className="login-intro">
          <p className="login-eyebrow">START WITH THE FREE PACKAGE</p>
          <h1 id="register-title">A clearer view of your procurement work.</h1>
          <p className="login-description">
            Create an account to explore purchase-order and supplier workflows, review follow-up drafts,
            and see which domain-model connections are available.
          </p>
          <div className="login-feature-list">
            <div><span>01</span><p>Bring purchase-order and supplier context together.</p></div>
            <div><span>02</span><p>Prepare follow-ups for your team to review.</p></div>
            <div><span>03</span><p>Keep a person in control before messages are sent.</p></div>
          </div>
          <a className="login-back-link" href="/packages">
            Review packages <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="login-card">
          <div className="login-card-heading">
            <p className="login-eyebrow">FREE PACKAGE</p>
            <h2>{challengeId ? "Check your email" : "Create your account"}</h2>
            <p>
              {challengeId
                ? `Enter the six-digit code sent to ${email}. It expires in 10 minutes.`
                : "Your account is assigned the User role and Free package."}
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {challengeId ? (
              <>
                <label htmlFor="register-code">Email verification code</label>
                <input
                  autoComplete="one-time-code"
                  autoFocus
                  id="register-code"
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
                <label htmlFor="register-email">Email address</label>
                <input
                  autoComplete="email"
                  id="register-email"
                  maxLength={254}
                  name="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  type="email"
                  value={email}
                />

                <label htmlFor="register-password">Password</label>
                <input
                  autoComplete="new-password"
                  id="register-password"
                  maxLength={128}
                  minLength={12}
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 12 characters"
                  required
                  type="password"
                  value={password}
                />

                <label htmlFor="register-confirm-password">Confirm password</label>
                <input
                  autoComplete="new-password"
                  id="register-confirm-password"
                  maxLength={128}
                  minLength={12}
                  name="confirm-password"
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter your password again"
                  required
                  type="password"
                  value={confirmPassword}
                />
              </>
            )}

            {error && <p aria-live="polite" className="login-error" role="alert">{error}</p>}
            {statusMessage && <p aria-live="polite" className="login-status">{statusMessage}</p>}

            <button className="login-submit" disabled={isSubmitting} type="submit">
              {isSubmitting
                ? challengeId ? "Verifying..." : "Creating account..."
                : challengeId ? "Verify code" : "Create free account"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {challengeId ? (
            <div className="login-secondary-actions">
              <button disabled={isSubmitting} onClick={handleResendCode} type="button">Resend code</button>
              <button disabled={isSubmitting} onClick={handleStartOver} type="button">Change email or password</button>
            </div>
          ) : (
            <p className="login-account-link">Already registered? <a href="/login?package=free">Sign in</a></p>
          )}
        </div>
      </section>

      <footer className="login-footer">
        <span><a href="/packages">View packages</a> · © MakeLifeEasy</span>
        <span>DOMAINBRIDGE AI <i /> PROCUREMENT WORKSPACE</span>
      </footer>
    </main>
  );
}
