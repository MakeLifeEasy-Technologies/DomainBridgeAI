# DomainBridge AI

DomainBridge AI is a MakeLifeEasy procurement-workspace prototype. It provides role-based sign-in, environment-provisioned development access, a Package 1 promotion, and a purchase-order/supplier workflow interface. Public self-registration is disabled by default until persistent database storage is connected. The app is not connected to a production procurement database or the team's deployed domain-model endpoint.

## Run locally

```bash
npm install
cp .env.example .env.local
```

Configure the private `.env.local` before starting the app:

- Set unique `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_ROLE=super_admin`, and `AUTH_SECRET` (at least 32 random characters).
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLE=admin`, and optional environment-provisioned `USER_EMAIL`, `USER_PASSWORD`, `USER_ROLE=user`, and `PACKAGE1_USERNAME` / `PACKAGE1_PASSWORD`.
- Keep `PUBLIC_SIGNUP_ENABLED=false` until registration is backed by the intended database. Set it to `true` only in a local environment when explicitly testing registration.
- Configure all authentication secrets privately in `.env.local`; never commit live credentials.

Start the Next.js application:

```bash
npm run dev
```

Open `http://localhost:3000`. The package page is at `/packages`.

## LangGraph workflow backend

The purchase-order workflow runs as a Python FastAPI service backed by a LangGraph graph. It validates required PO fields, assesses urgency using the configured policy, and produces a review-ready supplier message. Without a model key, the graph uses a clearly labeled template draft. To enable model-written drafts, enter an OpenAI API key in the local agent settings, or set `OPENAI_API_KEY` in the backend process environment. The key is used only for that backend request and is not stored by the app.

Start the backend in a second terminal:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.server:app --reload --port 8000
```

Run the workflow from the workspace and inspect the LangGraph step trace shown with the result. The agent prepares drafts only; it does not contact suppliers or change purchase orders.

## Accounts and access

The dev deployment can provide a single User login with `USER_EMAIL`, `USER_PASSWORD`, and `USER_ROLE=user`. Set these only in the dev host's server-side environment/secret settings, use a unique development password, and share it privately with the intended tester. Do not commit credential values. Additional independent named User accounts need a database-backed identity implementation.

Protect the shared dev hostname with Cloudflare Access and allow only invited team email addresses; this is an additional gate, not a replacement for app sign-in.

Public self-registration is disabled by default. With `PUBLIC_SIGNUP_ENABLED=false`, the login page hides its signup link, the packages page directs users to sign in, direct visits to `/register` return to login with an explanation, and the registration API rejects requests. Keep this disabled on shared dev deployments until account storage is connected to the intended database.

## Restricted free preview on Render

The `render.yaml` Blueprint creates a Node.js web service from the `dev` branch on Render's Free plan. To use it, connect the private GitHub repository in Render, create a Blueprint from the repository, and provide fresh preview-only values for the User, Admin, and Super Admin credentials when prompted. The Blueprint generates `AUTH_SECRET` and `USER_STORE_ENCRYPTION_KEY` and fixes `PUBLIC_SIGNUP_ENABLED=false`; do not reuse local test credentials or put live values in Git.

After the first deploy, add `DomainBridgeAi.dev01.makelifeeasy.co.in` as a custom domain in the Render service settings and configure the DNS records Render provides in Cloudflare. Verify the custom domain, then disable the service's default `onrender.com` subdomain in Render's custom-domain settings; otherwise it remains a direct route that bypasses Cloudflare Access. Finally, add a Cloudflare Access application/policy for the custom hostname that allows only invited team email addresses.

This is only a development UI preview. Render Free services can sleep when idle and have ephemeral filesystems, so they must not be used for persistent accounts or business data. The database is not connected; signup must stay disabled. The Python workflow backend is also not included in this Blueprint, so workflow generation remains unavailable until that service is deployed and configured separately. Do not upload sensitive or production procurement data.

Admin and Super Admin can review the user directory at `/admin/users`; it displays account identifiers, roles, packages, and creation dates, never passwords or password hashes. Super Admin alone can access `/super-admin`. Bootstrap accounts are environment-configured. See [role boundaries and responsibilities](./docs/ROLE-RESPONSIBILITIES.md) for the exact access rules.

Account and procurement database integration is pending. Do not use this prototype for sensitive production data until the production data-handling controls have been reviewed.

## Packages and domain catalog

- **Free (₹0):** the ordinary User workspace; development access is provisioned by the administrator while public registration is disabled. DomainBridge-hosted model/API access is planned after the model service is connected.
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
