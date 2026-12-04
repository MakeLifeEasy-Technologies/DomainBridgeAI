import { cookies } from "next/headers";
import Link from "next/link";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";

function configured(value: string | undefined): string {
  return value?.trim() ? "Configured" : "Needs setup";
}

export default async function SuperAdminPage() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );

  if (session?.role !== "super_admin") {
    return null;
  }

  const accounts = [
    { label: "Super Admin", username: process.env.SUPERADMIN_USERNAME, password: process.env.SUPERADMIN_PASSWORD, role: process.env.SUPERADMIN_ROLE },
    { label: "Admin", username: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: process.env.ADMIN_ROLE },
    { label: "User", username: process.env.USER_EMAIL, password: process.env.USER_PASSWORD, role: process.env.USER_ROLE },
    { label: "Package 1", username: process.env.PACKAGE1_USERNAME, password: process.env.PACKAGE1_PASSWORD, role: "user (package1)" },
  ];

  return (
    <main className="super-admin-page">
      <header className="super-admin-topbar">
        <Link className="super-admin-brand" href="/">MakeLifeEasy <span>/</span> DomainBridge AI</Link>
        <div>
          <span>SUPER ADMIN</span>
          <Link href="/admin/users">User directory</Link>
          <Link href="/">Workspace</Link>
        </div>
      </header>

      <section className="super-admin-intro">
        <p>PLATFORM OWNER CONSOLE</p>
        <h1>Platform overview</h1>
        <span>Review access configuration, product services, and package readiness.</span>
      </section>

      <section aria-label="Access configuration" className="super-admin-section">
        <div className="super-admin-section-title">
          <div><p>ACCESS</p><h2>Environment-configured accounts</h2></div>
          <span>Passwords are never shown here.</span>
        </div>
        <div className="super-admin-account-grid">
          {accounts.map((account) => (
            <article key={account.label} className="super-admin-account-card">
              <span>{account.label}</span>
              <strong>{configured(account.username) === "Configured" ? account.username : "Not configured"}</strong>
              <small>{configured(account.password)} · Role: {account.role || "Not configured"}</small>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="Product readiness" className="super-admin-section">
        <div className="super-admin-section-title">
          <div><p>PRODUCT SERVICES</p><h2>Readiness and integrations</h2></div>
          <Link href="/packages">View public packages ↗</Link>
        </div>
        <div className="super-admin-service-grid">
          <article>
            <span>DOMAIN MODEL CATALOG</span>
            <strong>5 domains listed</strong>
            <p>Automobile, FinTech, HealthTech, EdTech, HRTech.</p>
            <small>Model service URL: {configured(process.env.DOMAIN_MODEL_API_URL)}</small>
          </article>
          <article>
            <span>SPONSORED PLACEMENT</span>
            <strong>{configured(process.env.SPONSORED_AD_TITLE && process.env.SPONSORED_AD_URL ? "yes" : undefined)}</strong>
            <p>Direct sponsorship content is optional and environment-configured.</p>
            <small>External ad network: Not connected</small>
          </article>
          <article>
            <span>DATA AND BILLING</span>
            <strong>Prototype configuration</strong>
            <p>Account and procurement database integration is pending.</p>
            <small>Payment collection: Not connected</small>
          </article>
        </div>
      </section>

      <section className="super-admin-notice">
        <strong>Role boundaries</strong>
        <p>Super Admin oversees platform access. Admin configures procurement workflows and reviews the user directory. User and Package 1 accounts work with purchase orders and suppliers. Durable procurement records still require a database integration.</p>
      </section>
    </main>
  );
}
