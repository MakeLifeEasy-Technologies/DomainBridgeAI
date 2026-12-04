# DomainBridge AI technical-lead handoff

This handoff describes how to enter the current workspace and continue technical integration. It intentionally contains no passwords, API keys, session tokens, or encryption keys. The product owner provisions and shares access separately through a secure channel.

## Sign-in

- **Packages and access overview:** `/packages`
- **Free account creation:** `/register`; enabled on the Cloudflare deployment at the owner's request.
- **Free sign-in:** `/login?package=free`
- **Package 1 sign-in:** `/login?package=package1`
- **Workspace:** `/`
- **Admin user directory:** `/admin/users`
- **Super Admin console:** `/super-admin`

For local development, start the app using `npm run dev` and open `http://localhost:3000`. If the port is occupied, use the URL printed by Next.js. For a shared environment, use the deployment URL supplied by the owner; do not assume a developer's localhost address is reachable by other people.

## Getting a technical account

The owner is arranging lead access. There is no separate `technical_lead` role in this build:

- **Admin** is the available day-to-day technical/workflow configuration role. It can configure exposed workflow settings and review the user directory; it cannot access `/super-admin`.
- **Super Admin** is the platform-owner role. Do not share the owner's credentials for routine development or model integration.
- **User/Free** can use the procurement workspace, but cannot change administrator workflow settings or view the user directory.
- **Package 1** currently receives the same User permissions; its separate sign-in does not enable model/API-key settings.

Environment-based bootstrap accounts are configured by the owner. This build supports one environment-configured Admin account (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROLE=admin`); it does not yet issue separate named Admin credentials for multiple leads. Do not share a single Admin login among several people. If each lead needs an individual identity, coordinate that requirement with the owner before access is granted; named administrator provisioning needs an identity-management change.

For a restricted dev preview, provision one User account with `USER_EMAIL`, `USER_PASSWORD`, and `USER_ROLE=user` in the dev host's server-side environment settings. Use a unique development password, share it privately with the intended tester, and never put credentials in Git or this document. The current build supports one environment-provisioned User account.

Place the dev hostname behind Cloudflare Access and allow only invited team email addresses. Keep application sign-in enabled as a separate layer.

Public signup is enabled on the Cloudflare deployment at the owner's request, and new Free accounts are stored in D1. Set `PUBLIC_SIGNUP_ENABLED=false` in `wrangler.jsonc` and redeploy to restrict registration. Local development continues to use the encrypted file store. The login and package pages hide or replace signup, direct `/register` visits redirect with an explanation, and the registration API independently rejects requests while the flag is false. Existing local account records are not automatically migrated to Cloudflare.

## Cloudflare Workers deployment

The root Worker uses OpenNext, Next.js 15.5, and Wrangler. Its D1 binding stores registered account metadata and password hashes only; procurement records are not persisted. The workflow runs as JavaScript LangGraph inside the Next.js Worker. LangGraph Python's checkpoint dependency could not be packaged for Python Workers because no compatible `ormsgpack` wheel is available. The Python FastAPI/LangGraph service remains for local development.

After confirming the intended Cloudflare account and Worker name:

1. Run `npm ci` and `cd backend && uv sync`.
2. Authenticate with `npm exec -- wrangler login` and confirm the account using `npm exec -- wrangler whoami`.
3. Check `npm run preview`, then run `npm run deploy`. The configured production hostname is `domainbridge.makelifeeasy.co.in`; `workers.dev` is disabled. Wrangler requires `makelifeeasy.co.in` to be an active zone in the authenticated account and will create the custom-domain DNS record and certificate during deployment. Do not deploy if the zone is not in the intended account or if the hostname has a conflicting DNS record.
4. Apply the account schema with `npm exec -- wrangler d1 migrations apply domainbridge-users --remote`.
5. Configure `AUTH_SECRET`, `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` using `npm exec -- wrangler secret put SECRET_NAME` once per secret. Wrangler prompts for each value; do not pass secret values as arguments or reuse credentials from `.env.local`. The required `SUPERADMIN_ROLE`, `ADMIN_ROLE`, and `USER_ROLE` values are set in `wrangler.jsonc`.
6. `PUBLIC_SIGNUP_ENABLED=true` is enabled in `wrangler.jsonc` at the owner's request; the remote D1 migration has succeeded. Set it to `false` and redeploy to disable registration.

The configuration targets the authenticated Cloudflare account, the new Worker `domainbridge-ai`, the new D1 database `domainbridge-users`, and custom domain `domainbridge.makelifeeasy.co.in`. Public DNS currently delegates `makelifeeasy.co.in` to Cloudflare and has no record for the requested subdomain; verify that this is the intended Cloudflare account and zone before deployment. Do not deploy if the zone is not in this account or if a conflicting hostname record exists. The OpenNext build reports Node.js proxy middleware support as experimental; verify sign-in, authorization, registration, and logout on the deployed site. No Cloudflare resource or DNS changes are made until a deployment command is run.

## Restricted free preview deployment

The root `render.yaml` defines a Render Free Node.js service built from the `dev` branch. Connect the private repository in Render and create a Blueprint from it. Supply newly generated, preview-only `USER_EMAIL` / `USER_PASSWORD`, `ADMIN_EMAIL` / `ADMIN_PASSWORD`, and `SUPERADMIN_USERNAME` / `SUPERADMIN_PASSWORD` values; the Blueprint generates `AUTH_SECRET` and `USER_STORE_ENCRYPTION_KEY` and forces public signup off. Never reuse `.env.local` credentials or commit host credentials.

Once deployed, add `DomainBridgeAi.dev01.makelifeeasy.co.in` in the Render service's custom-domain settings and apply the DNS records Render provides in Cloudflare. After Render verifies the custom domain, disable the default `onrender.com` subdomain in the service's custom-domain settings; otherwise it remains a direct route that bypasses Cloudflare Access. Then protect the custom hostname with a Cloudflare Access application allowing only invited team email addresses.

Treat this as a temporary UI preview only: Render Free services may sleep after inactivity, and local filesystem changes are lost on restarts, redeploys, and sleep. Do not enable signup or store business data. The Python workflow service is not part of this deployment, so workflow requests will be unavailable until that service is separately deployed and `PYTHON_BACKEND_URL` is configured. No DNS, Render account, or Cloudflare configuration has been changed by this repository setup.

## Local environment

1. Install JavaScript dependencies with `npm install`.
2. Copy `.env.example` to a private `.env.local` only if a local environment is not already provisioned.
3. Ask the owner to configure and securely deliver any required local credentials. Never copy private deployment secrets from another person's machine or commit `.env.local`.
4. Set a unique `AUTH_SECRET` (at least 32 characters) and the authentication settings provided by the owner.
5. Keep `PUBLIC_SIGNUP_ENABLED=false` for a shared preview. If testing registration locally, set it to `true` only in the private local environment.
6. In the Python environment, run `cd backend && uv sync`. Start the Python workflow service with `uv run uvicorn server:app --reload --port 8000`, then start the web app in another terminal with `npm run dev`.

For a non-local administrator account, the private server environment must define `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROLE=admin`, plus the shared `AUTH_SECRET`. The owner should provision/rotate these values and deliver the login identifier and password privately. Never place live credential values in this handoff, source control, screenshots, logs, chat, or browser automation.

## Current implementation map

- `app/page.tsx` — role-aware workspace UI, sample purchase-order/supplier inputs, model catalog selector, and workflow preview.
- `app/api/auth/login/route.ts` — environment bootstrap sign-in and Free account sign-in.
- `app/api/auth/register/route.ts` — Free registration.
- `app/lib/auth.ts` and `middleware.ts` — signed eight-hour session cookie and page/API route protection.
- `app/api/admin/users/route.ts` and `app/admin/users/page.tsx` — role-protected account metadata directory.
- `app/api/process/route.ts` — authenticated workflow endpoint; routes to JavaScript LangGraph on Cloudflare and the Python API in local development. It overwrites user-supplied agent/model/policy controls for User-role requests.
- `app/lib/cloudflare-workflow.ts` — Cloudflare-compatible LangGraph workflow and optional OpenAI-compatible chat-completions request.
- `backend/server.py` — local Python LangGraph workflow service.
- `app/api/super-admin/status/route.ts` — Super Admin-only readiness indicators.

## Model connection and security status

Cloudflare D1 stores registered account records after the migration is applied; local encrypted account files are not copied automatically. Procurement-record database integration remains pending. Coordinate any account migration, data retention, access controls, backups, account recovery, audit logging, and deployment hardening with the owner before production use.

The catalog lists Automobile, FinTech, HealthTech, EdTech, and HRTech. `DOMAIN_MODEL_API_URL` is currently only used as a readiness indicator; there is no adapter in this app that calls the team's hosted domain models. Do not treat current prototype responses as domain-model output or claim procurement-team validation.

The local Python backend and Cloudflare Worker accept an LLM API key in an authenticated processing payload and forward it to the configured OpenAI-compatible endpoint. Admin-only model settings are not persisted by the browser app. A User-role request is forced to the placeholder DomainBridge provider with an empty key. No supported per-user BYO-key workflow or private deployment isolation has been implemented. Do not send sensitive production procurement data or a customer's key to an unapproved provider.

Before model/API-key access is offered, technical leads should:

1. Confirm the deployed model endpoint, authentication method, request/response schema, timeouts, and error contract with the model team.
2. Implement a server-side adapter and a safe key-management strategy; keep keys out of browser-visible responses, logs, URLs, and durable plaintext storage.
3. Define separate service authentication, tenant isolation, allowed models, and request limits.
4. Build a procurement-approved evaluation set and measure output quality against team-reviewed inputs before describing results as validated.
5. Complete a security/privacy review, retention policy, and operational monitoring before handling sensitive production records.
6. Report verified readiness in the Super Admin status surface only after an actual health/contract check—not merely because an environment URL exists.

## Model-access pricing shown publicly

- **Free (₹0):** workspace access and planned use of DomainBridge-provided hosted model/API access after the service is connected.
- **Bring your own model/API access (₹999):** proposed price; key integration, billing basis, included usage, and terms are not confirmed or enabled.
- **Private model access (₹1,999):** proposed secure option; isolation design, security scope, implementation, billing basis, and terms are not confirmed or enabled.

These are indicative product-page prices only. Checkout is not integrated and the app does not collect payment. Do not provision paid model access based solely on a sign-in or a displayed price. Confirm final scope and terms with the product owner.

## Expected lead handoff

Coordinate with the owner for a private Admin login before touching shared deployment configuration. Then confirm code ownership and model endpoint details with the relevant team. Keep local experiments isolated from production credentials/data, document tests against approved procurement examples, and report blockers or verified integration status to the owner. Do not alter Super Admin bootstrap credentials or share encryption keys without the owner's explicit operational process.
