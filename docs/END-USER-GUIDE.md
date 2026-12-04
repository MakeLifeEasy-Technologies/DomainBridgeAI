# DomainBridge AI end-user guide

## What it is for

DomainBridge AI is a procurement-workspace prototype intended to help a team bring purchase-order and supplier context together, identify follow-up priorities, and prepare supplier messages for a person to review. It is designed to reduce repetitive preparation and make next steps easier to see; it does not replace procurement judgment or approve transactions.

## Sign in

1. Ask your workspace administrator for a Free User login.
2. Open `/login?package=free` and enter the provided email and password.
3. Enter the six-digit code sent from `info@makelifeeasy.co.in`. It expires in 10 minutes; never share it with anyone.
4. Use **Sign out** when finished, especially on a shared device.

Public account registration is controlled by the workspace administrator. New accounts are created only after the email code is verified. Local development uses a separate encrypted file store and does not require the email-code step. If sign-in is unavailable, contact the administrator; do not send passwords or verification codes in support messages.

## Use the procurement workspace

1. Review the example purchase-order and supplier context shown in the workspace.
2. Choose an available domain from the catalog that best fits your workflow.
3. Add or review procurement context using the fields and upload options presented by the workspace.
4. Inspect every generated or prepared follow-up before copying, sharing, or sending it. Correct assumptions, dates, supplier details, and commitments first.
5. Treat the result as a draft: this prototype does not send supplier communications or approve purchases on your behalf.

## Current model and data limitations

Automobile, FinTech, HealthTech, EdTech, and HRTech appear as domain catalog choices. The team's model deployment has not yet been connected and confirmed end-to-end in this application. The app cannot currently verify results against procurement-team inputs using those hosted models. Do not use prototype output as validated operational advice or as a substitute for source-system checks.

The workspace can show sample/demo data and prototype responses. Cloudflare D1 stores registered account details, but the app is not connected to a live procurement database; purchase-order and supplier records are not durably stored by this workflow. Payment collection and ad-network services are also not connected. Do not upload confidential, personal, financial, health, or otherwise sensitive production data until the operator confirms the deployment's data-handling controls.

## Packages

- **Free (₹0):** the ordinary User procurement workspace. During the restricted dev preview, access is provisioned by the administrator. DomainBridge-hosted model/API access is planned for when the hosted service is connected.
- **Bring your own model/API (indicative ₹999):** planned; your provider key cannot currently be connected through this app.
- **Private model access (indicative ₹1,999):** planned; private deployment and security controls are not yet available through this app.
- Package 1 sign-in requires credentials from an administrator and currently has ordinary User permissions. Billing periods and terms are unconfirmed, and the prototype does not collect payments.

## Getting help

Ask your workspace administrator about account access and package provisioning. Report inaccurate workflow drafts with the relevant non-sensitive context, but never include passwords, session cookies, or encryption keys.
