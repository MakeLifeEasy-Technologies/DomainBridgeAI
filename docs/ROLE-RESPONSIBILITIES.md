# DomainBridge AI role boundaries and responsibilities

DomainBridge AI uses server-issued roles. A person cannot select a more privileged role during Free registration, and changing browser-submitted workflow settings does not grant administrator access.

## Super Admin (`super_admin`)

- Owns platform-level access and reviews service/package readiness.
- Can use the procurement workspace and open the platform console and user directory.
- May review account identifiers, roles, package assignments, and creation dates.
- Cannot retrieve passwords or password hashes through the UI or account-list API.
- Configures bootstrap credentials and service environment variables outside the application.

## Admin (`admin`)

- Configures procurement workflow instructions, policies, and supplier follow-up settings exposed by the admin workspace.
- Can open the user directory and review account identifiers, roles, packages, creation dates, and account source.
- Cannot open the Super Admin console or see Super Admin account identifiers in the user directory.
- Cannot read passwords or password hashes, promote users, or configure deployment secrets through the app.

## User / Free (`user`, `free`)

- Can sign in to an administrator-provisioned Free account, use the procurement workspace, and prepare purchase-order/supplier follow-ups for human review.
- Public self-registration is disabled by default. On Cloudflare, an administrator can enable it after the D1 account migration is applied; local development uses the encrypted file store.
- Receives only the ordinary User role; registration does not grant workflow administration or platform access.
- Cannot open the admin user directory or Super Admin console and cannot change administrator-only workflow controls.

## Package 1 (`user`, `package1`)

- Signs in with the separate Package 1 credentials provisioned by an administrator.
- Uses the same ordinary procurement workspace and role boundaries as a User.
- Package 1 does not currently imply a payment, connected BYO model/API capability, or administrator capability. The ₹999 BYO and ₹1,999 private model options are indicative and not yet active; see the [technical-lead handoff](./TECH-LEAD-HANDOFF.md).

## Account and data integration

- Admins receive account metadata only; the API never returns password material.
- Environment-provisioned Super Admin, Admin, User, and Package 1 accounts are configured outside the application.
- Cloudflare D1 supports registered account storage, but purchase-order and supplier records are not durably stored. Production use requires review of database access controls, backups, account recovery, audit logging, procurement-data retention, and deployment hardening.
- Users may choose among the listed Automobile, FinTech, HealthTech, EdTech, and HRTech domains, but the model-serving integration and procurement-input validation have not been confirmed in this app. Do not represent generated prototype results as verified by the team's domain models.

## Access enforcement

The session role is signed server-side. The Next.js proxy protects pages; sensitive APIs independently verify the session and role. `/api/admin/users` allows only Admin and Super Admin and responds without password fields. `/api/super-admin/status` and `/super-admin` are Super Admin-only.
