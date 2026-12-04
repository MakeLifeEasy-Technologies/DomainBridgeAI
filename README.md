# DomainBridge AI

DomainBridge AI is a MakeLifeEasy procurement-workspace prototype. It provides role-based sign-in, environment-provisioned development access, editable workflow agents, and a purchase-order/supplier workflow interface. Public self-registration is enabled on the Cloudflare deployment at the owner's request. Cloudflare stores registered accounts in D1; local development keeps using the encrypted file store. The app is not connected to a production procurement database or the team's deployed domain-model endpoint.

## Run locally

```bash
npm install
cp .env.example .env.local
```

Configure the private `.env.local` before starting the app:

- Set unique `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_ROLE=super_admin`, and `AUTH_SECRET` (at least 32 random characters). If `SUPERADMIN_USERNAME` is not an email address, also set `SUPERADMIN_EMAIL` as its verification-code destination.
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLE=admin`, and optional environment-provisioned `USER_EMAIL`, `USER_PASSWORD`, `USER_ROLE=user`, and `PACKAGE1_USERNAME` / `PACKAGE1_PASSWORD`.
- Keep `PUBLIC_SIGNUP_ENABLED=false` until registration is backed by the intended database. Set it to `true` only in a local environment when explicitly testing registration.
- Configure all authentication secrets privately in `.env.local`; never commit live credentials.

Install the Python workflow dependencies and start the local API:

```bash
cd backend
uv sync
uv run uvicorn server:app --reload --port 8000
```

In a second terminal, start the Next.js application:

```bash
npm run dev
```

Open `http://localhost:3000`. The package page is at `/packages`.

## LangGraph workflow backend

The local purchase-order workflow runs as a Python FastAPI service backed by LangChain and LangGraph. The Cloudflare Worker uses a JavaScript LangGraph implementation of the same workflow because LangGraph's Python checkpoint dependency does not have a compatible Cloudflare Python/WASM wheel. Both validate required PO fields, assess delivery risk, run configured specialists when a model is available, and prepare a review-ready supplier message. Without a model key, they use a clearly labeled template draft. Model keys entered in agent settings are sent only with that request and are not saved by the app. Workflow drafts are never sent to suppliers.

## Accounts and access

The dev deployment can provide a bootstrap User login with `USER_EMAIL`, `USER_PASSWORD`, and `USER_ROLE=user`. Cloudflare D1 supports separate registered Free accounts when public signup is deliberately enabled. Signup and every password login require a six-digit email code from `info@makelifeeasy.co.in`; codes expire after 10 minutes, allow five attempts, and are limited to one send per minute and five sends per hour per address. The code hash and any pending signup password hash are stored in D1; raw codes and passwords are not stored. Local `npm run dev` keeps the previous password-only flow; email verification is enforced in the Cloudflare Worker. Set bootstrap credentials only in the host's server-side secret settings, use unique passwords, and never commit credential values. Existing local file-backed accounts are not automatically copied to Cloudflare.

Protect the shared dev hostname with Cloudflare Access and allow only invited team email addresses; this is an additional gate, not a replacement for app sign-in.

With `PUBLIC_SIGNUP_ENABLED=false`, the login page hides its signup link, the packages page directs users to sign in, direct visits to `/register` return to login with an explanation, and the registration API rejects requests. Cloudflare D1 has been migrated and public registration is enabled in `wrangler.jsonc` at the owner's request; turn it off there and redeploy to restrict account creation.

## Cloudflare Workers deployment

The Next.js app is deployed with OpenNext and Wrangler. The workflow runs in the same Worker using JavaScript LangGraph; the Python backend remains available for local development. The D1 binding stores registered account metadata and password hashes only, not purchase orders or supplier records. The current dry-run bundle is below the Workers Free plan's compressed-size limit.

1. Install dependencies with `npm ci`, then run `cd backend && uv sync` for the local Python backend.
2. Authenticate with Wrangler using `npm exec -- wrangler login`, then verify the account with `npm exec -- wrangler whoami`. Never paste a Cloudflare token into chat or source files.
3. Build and preview locally with `npm run preview`.
4. Deploy the app with `npm run deploy`. Wrangler provisions the configured D1 database on first deployment; apply its initial schema with `npm exec -- wrangler d1 migrations apply domainbridge-users --remote`.
5. Add authentication credentials as Worker secrets, including `AUTH_SECRET`, `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. If `SUPERADMIN_USERNAME` is not an email address, also set `SUPERADMIN_EMAIL`; if `PACKAGE1_USERNAME` is not an email address, set `PACKAGE1_EMAIL`. Keep values out of command arguments and source files. Required role names (`SUPERADMIN_ROLE`, `ADMIN_ROLE`, `USER_ROLE`) are already set in `wrangler.jsonc`. Optional bootstrap accounts use `USER_EMAIL` / `USER_PASSWORD` and `PACKAGE1_USERNAME` / `PACKAGE1_PASSWORD`.
6. Add and verify `makelifeeasy.co.in` in Resend, following the DNS records shown in its dashboard while preserving the existing Cloudflare Email Sending records. Store the Resend API key as the Worker secret `RESEND_API_KEY`; never commit it. The Worker sends only transactional verification messages from `info@makelifeeasy.co.in`. Set `SUPERADMIN_EMAIL` or `PACKAGE1_EMAIL` if the corresponding login username is not itself an email address.
7. Public signup is enabled in `wrangler.jsonc` at the owner's request. Set `PUBLIC_SIGNUP_ENABLED=false` and redeploy if registration should be restricted.

The deployment uses the requested custom hostname, `domainbridge.makelifeeasy.co.in`; the `workers.dev` hostname is disabled. Wrangler creates the DNS record and certificate when deploying the custom domain, provided `makelifeeasy.co.in` is an active zone in the authenticated account and no conflicting DNS record exists. No Cloudflare Access policy is configured. For a shared workspace, add an Access policy at the hostname in addition to the application's login. The OpenNext build currently reports Node.js middleware support as experimental; verify sign-in, authorization, registration, and logout on the deployed site before using it as a shared workspace.

## Restricted free preview on Render

The `render.yaml` Blueprint creates a Node.js web service from the `dev` branch on Render's Free plan. To use it, connect the private GitHub repository in Render, create a Blueprint from the repository, and provide fresh preview-only values for the User, Admin, and Super Admin credentials when prompted. The Blueprint generates `AUTH_SECRET` and `USER_STORE_ENCRYPTION_KEY` and fixes `PUBLIC_SIGNUP_ENABLED=false`; do not reuse local test credentials or put live values in Git.

After the first deploy, add `DomainBridgeAi.dev01.makelifeeasy.co.in` as a custom domain in the Render service settings and configure the DNS records Render provides in Cloudflare. Verify the custom domain, then disable the service's default `onrender.com` subdomain in Render's custom-domain settings; otherwise it remains a direct route that bypasses Cloudflare Access. Finally, add a Cloudflare Access application/policy for the custom hostname that allows only invited team email addresses.

This is only a development UI preview. Render Free services can sleep when idle and have ephemeral filesystems, so they must not be used for persistent accounts or business data. The database is not connected; signup must stay disabled. The Python workflow backend is also not included in this Blueprint, so workflow generation remains unavailable until that service is deployed and configured separately. Do not upload sensitive or production procurement data.

Admin and Super Admin can review the user directory at `/admin/users`; it displays account identifiers, roles, packages, and creation dates, never passwords or password hashes. Super Admin alone can access `/super-admin`. Bootstrap accounts are environment-configured. See [role boundaries and responsibilities](./docs/ROLE-RESPONSIBILITIES.md) for the exact access rules.

Cloudflare D1 account storage is supported, but production procurement-data integration is still pending. Do not use this prototype for sensitive production data until data handling, access controls, retention, recovery, and deployment settings have been reviewed.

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
