# DomainBridge AI

DomainBridge AI is a MakeLifeEasy procurement-workspace prototype. It provides role-based sign-in, a Free account flow, a Package 1 promotion, and a purchase-order/supplier workflow interface. It is not connected to a production procurement database or the team's deployed domain-model endpoint.

## Run locally

```bash
npm install
cp .env.example .env.local
```

Configure the private `.env.local` before starting the app:

- Set unique `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_ROLE=super_admin`, and `AUTH_SECRET` (at least 32 random characters).
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLE=admin`, and optional environment-provisioned `USER_EMAIL`, `USER_PASSWORD`, `USER_ROLE=user`, and `PACKAGE1_USERNAME` / `PACKAGE1_PASSWORD`.
- Configure all authentication secrets privately in `.env.local`; never commit live credentials.

Start the Next.js application:

```bash
npm run dev
```

Open `http://localhost:3000`. The package page is at `/packages`.

## Accounts and access

Visitors can choose **Create a Free account** from the package page or sign-in page. Self-registered Free accounts receive only the User role.

Admin and Super Admin can review the user directory at `/admin/users`; it displays account identifiers, roles, packages, and creation dates, never passwords or password hashes. Super Admin alone can access `/super-admin`. Bootstrap accounts are environment-configured. See [role boundaries and responsibilities](./docs/ROLE-RESPONSIBILITIES.md) for the exact access rules.

Account and procurement database integration is pending. Do not use this prototype for sensitive production data until the production data-handling controls have been reviewed.

## Packages and domain catalog

- **Free (₹0):** self-registration and the ordinary User workspace; DomainBridge-hosted model/API access is planned after the model service is connected.
- **Bring your own model/API (indicative ₹999):** planned; provider-key integration and final billing terms are not enabled or confirmed.
- **Private model access (indicative ₹1,999):** planned; isolation/security scope, availability, and final billing terms require technical confirmation.
- Package 1 sign-in uses separate administrator-provisioned credentials and currently has ordinary User permissions. Checkout is not integrated; displayed prices do not collect payment.
- **Domain catalog:** Automobile, FinTech, HealthTech, EdTech, and HRTech are listed as available domain categories. This application has not yet confirmed a connection to the team's hosted models or validated their output against procurement-team inputs. Treat workflow output as a draft and verify it against source records.

No production ad network, payment provider, or procurement database is connected. Do not submit confidential production data until the deployment's data-handling controls have been reviewed.

## Product documentation

- [End-user guide](./docs/END-USER-GUIDE.md)
- [Role boundaries and responsibilities](./docs/ROLE-RESPONSIBILITIES.md)
- [Technical-lead handoff](./docs/TECH-LEAD-HANDOFF.md)
- [Future domain packs](./docs/future-packs/README.md)
- [Automobile pack](./docs/future-packs/AUTOMOBILE.md)
- [FinTech pack](./docs/future-packs/FINTECH.md)
- [HealthTech pack](./docs/future-packs/HEALTHTECH.md)
- [EdTech pack](./docs/future-packs/EDTECH.md)
- [HRTech pack](./docs/future-packs/HRTECH.md)
