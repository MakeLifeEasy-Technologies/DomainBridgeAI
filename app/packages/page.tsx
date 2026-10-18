const accessOptions = [
  {
    name: "FREE ACCESS",
    title: "Start with the essentials.",
    description: "Create an account and use DomainBridge-provided model/API access when the hosted service is connected.",
    price: "0",
    priceDetail: "using DomainBridge-hosted access",
    features: [
      "Free account and procurement workspace",
      "Domain catalog for five specialist areas",
      "Human-reviewed follow-up drafts",
      "Hosted model access when deployment is available",
    ],
    href: "/register",
    action: "Create a Free account",
    actionStyle: "package-cta-secondary",
    note: "The hosted model service is not connected in this app yet.",
    className: "package-card-free",
  },
  {
    name: "PACKAGE 1 · BRING YOUR OWN",
    title: "Use your model or API key.",
    description: "For teams that want to bring a compatible model or provider API key to their workspace.",
    price: "999",
    priceDetail: "billing basis and terms to be confirmed",
    features: [
      "Bring a compatible model or provider key",
      "Use your existing model-provider relationship",
      "Keep supplier follow-ups under human review",
      "Integration and key-handling design still required",
    ],
    href: "/login?package=package1",
    action: "Existing Package 1 sign-in",
    actionStyle: "package-cta-primary",
    note: "Requires credentials from the workspace owner. BYO model/key access is not enabled yet.",
    className: "package-card-one",
  },
  {
    name: "PRIVATE MODEL ACCESS",
    title: "A more secure model setup.",
    description: "A planned option for teams that need their own model connected with additional isolation and security controls.",
    price: "1,999",
    priceDetail: "scope and billing terms to be confirmed",
    features: [
      "Designed around an organization-approved model",
      "Security, isolation, and key-storage review",
      "Procurement-team validation before operational use",
      "Availability depends on technical implementation",
    ],
    href: "/login?package=package1",
    action: "Existing Package 1 sign-in",
    actionStyle: "package-cta-secondary",
    note: "Ask the workspace owner about this planned option. Sign-in does not activate private deployment or checkout.",
    className: "package-card-private",
  },
];

export default function PackagesPage() {
  const publicSignupEnabled = process.env.PUBLIC_SIGNUP_ENABLED === "true";

  return (
    <main className="packages-page">
      <header className="login-brandbar">
        <a aria-label="MakeLifeEasy home" className="login-brand" href="https://www.makelifeeasy.co.in/">
          <span aria-hidden="true">m</span>
          <strong>make<span>life</span>easy</strong>
        </a>
        <span className="login-product-label">DOMAINBRIDGE AI <i /> MODEL ACCESS</span>
      </header>

      <section aria-labelledby="packages-title" className="packages-hero">
        <p className="login-eyebrow">CHOOSE HOW YOUR MODEL CONNECTS</p>
        <h1 id="packages-title">Start free.<br />Choose more control when you need it.</h1>
        <p>Sign in to the procurement workspace, then choose the model-access path that fits your team.</p>
      </section>

      <section aria-label="Model access options" className="package-grid">
        {accessOptions.map((option) => (
          <article key={option.name} className={`package-card ${option.className}`}>
            <p className="package-ad-label">{option.name}</p>
            <h2>{option.title}</h2>
            <p className="package-description">
              {option.name === "FREE ACCESS" && !publicSignupEnabled
                ? "Sign in with access provisioned by your workspace administrator."
                : option.description}
            </p>
            <p className="package-price">
              <span className="package-currency">₹</span>{option.price}
              <span>{option.priceDetail}</span>
            </p>
            <ul>
              {option.features.map((feature) => <li key={feature}>{feature}</li>)}
            </ul>
            <a
              className={`package-cta ${option.actionStyle}`}
              href={option.name === "FREE ACCESS" && !publicSignupEnabled ? "/login?package=free" : option.href}
            >
              {option.name === "FREE ACCESS" && !publicSignupEnabled ? "Sign in to Free access" : option.action}
              <span aria-hidden="true">→</span>
            </a>
            <p className="package-login-hint">
              {option.name === "FREE ACCESS" && !publicSignupEnabled
                ? "Access is currently provisioned by the workspace administrator."
                : option.note}
            </p>
          </article>
        ))}
      </section>

      <p className="package-commercial-note">
        Indicative model-access prices. Billing period, included usage, security scope, and final terms
        must be confirmed before purchase. No payment is collected by this prototype.
      </p>

      <section className="package-model-catalog">
        <p className="login-eyebrow">DOMAIN-SPECIFIC MODEL CATALOG</p>
        <h2>Built around real domains.</h2>
        <div>
          <span><strong>Automobile</strong><small>Domain model</small></span>
          <span><strong>FinTech</strong><small>Payments, lending, financial software</small></span>
          <span><strong>HealthTech</strong><small>Hospital software, healthcare AI</small></span>
          <span><strong>EdTech</strong><small>Learning platforms, educational AI</small></span>
          <span><strong>HRTech</strong><small>Recruitment, payroll, workforce systems</small></span>
        </div>
        <p className="package-catalog-note">The catalog is shown for planning; the hosted model endpoint is not connected to this workspace yet.</p>
      </section>

      <footer className="login-footer">
        <span>© MakeLifeEasy</span>
        <span>DOMAINBRIDGE AI <i /> BUSINESS WORKSPACE</span>
      </footer>
    </main>
  );
}

export const dynamic = "force-dynamic";
