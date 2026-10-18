# DomainBridge AI technical-lead handoff

This handoff describes how to enter the current workspace and continue technical integration. It intentionally contains no passwords, API keys, session tokens, or encryption keys. The product owner provisions and shares access separately through a secure channel.

## Sign-in

- **Packages and access overview:** `/packages`
- **Free account creation:** `/register` only when `PUBLIC_SIGNUP_ENABLED=true`; disabled by default.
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

Public signup is disabled by default. Keep `PUBLIC_SIGNUP_ENABLED=false` on shared dev deployments until account registration is integrated with the planned database. The login and package pages hide or replace the signup action, direct `/register` visits redirect with an explanatory message, and the registration API independently rejects requests. Set the flag to `true` only for local registration testing.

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
6. Start the web app with `npm run dev`. To run the mock Python workflow service in another terminal, install `backend/requirements.txt` and use `python3 -m uvicorn backend.server:app --host 127.0.0.1 --port 8000`.

For a non-local administrator account, the private server environment must define `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROLE=admin`, plus the shared `AUTH_SECRET`. The owner should provision/rotate these values and deliver the login identifier and password privately. Never place live credential values in this handoff, source control, screenshots, logs, chat, or browser automation.

## Current implementation map

- `app/page.tsx` — role-aware workspace UI, sample purchase-order/supplier inputs, model catalog selector, and workflow preview.
- `app/api/auth/login/route.ts` — environment bootstrap sign-in and Free account sign-in.
- `app/api/auth/register/route.ts` — Free registration.
- `app/lib/auth.ts` and `middleware.ts` — signed eight-hour session cookie and page/API route protection.
- `app/api/admin/users/route.ts` and `app/admin/users/page.tsx` — role-protected account metadata directory.
- `app/api/process/route.ts` — authenticated Next.js proxy to the Python workflow backend. It overwrites user-supplied agent/model/policy controls for User-role requests.
- `backend/server.py` — prototype procurement rule logic and optional OpenAI-compatible chat-completions request.
- `app/api/super-admin/status/route.ts` — Super Admin-only readiness indicators.

## Model connection and security status

Account and procurement database integration is pending. Coordinate the database choice, schema, migrations, access controls, and account-data migration plan with the owner before production use.

The catalog lists Automobile, FinTech, HealthTech, EdTech, and HRTech. `DOMAIN_MODEL_API_URL` is currently only used as a readiness indicator; there is no adapter in this app that calls the team's hosted domain models. Do not treat current prototype responses as domain-model output or claim procurement-team validation.

The optional Python backend accepts an LLM API key in its processing payload and forwards it to the configured OpenAI-compatible endpoint. A shared request from a User-role browser is currently forced to the placeholder DomainBridge provider with an empty key. No supported per-user BYO-key workflow or private deployment isolation has been implemented. Do not collect a customer's API key in the current UI or send sensitive production procurement data to an unapproved provider.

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
