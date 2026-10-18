# DomainBridge AI end-user guide

## What it is for

DomainBridge AI is a procurement-workspace prototype intended to help a team bring purchase-order and supplier context together, identify follow-up priorities, and prepare supplier messages for a person to review. It is designed to reduce repetitive preparation and make next steps easier to see; it does not replace procurement judgment or approve transactions.

## Create a Free account and sign in

1. Open the **Free** option from `/packages` and choose **Create a Free account**.
2. Enter an email address and a password of at least 12 characters, then confirm the password.
3. Your account is assigned the `User` role and Free package. You are signed in after successful registration.
4. On later visits, use `/login?package=free` with that email and password.
5. Use **Sign out** when finished, especially on a shared device.

Account creation and sign-in depend on the workspace operator's authentication configuration. If account creation or sign-in is unavailable, contact the administrator; do not send passwords in support messages.

## Use the procurement workspace

1. Review the example purchase-order and supplier context shown in the workspace.
2. Choose an available domain from the catalog that best fits your workflow.
3. Add or review procurement context using the fields and upload options presented by the workspace.
4. Inspect every generated or prepared follow-up before copying, sharing, or sending it. Correct assumptions, dates, supplier details, and commitments first.
5. Treat the result as a draft: this prototype does not send supplier communications or approve purchases on your behalf.

## Current model and data limitations

Automobile, FinTech, HealthTech, EdTech, and HRTech appear as domain catalog choices. The team's model deployment has not yet been connected and confirmed end-to-end in this application. The app cannot currently verify results against procurement-team inputs using those hosted models. Do not use prototype output as validated operational advice or as a substitute for source-system checks.

The workspace can show sample/demo data and prototype responses. It is not currently connected to a live procurement database, and saved business records, payment collection, or ad-network services are not established by this guide. Do not upload confidential, personal, financial, health, or otherwise sensitive production data until the operator confirms the deployment's data-handling controls.

## Packages

- **Free (₹0):** self-registration and the ordinary User procurement workspace. DomainBridge-hosted model/API access is planned for when the hosted service is connected.
- **Bring your own model/API (indicative ₹999):** planned; your provider key cannot currently be connected through this app.
- **Private model access (indicative ₹1,999):** planned; private deployment and security controls are not yet available through this app.
- Package 1 sign-in requires credentials from an administrator and currently has ordinary User permissions. Billing periods and terms are unconfirmed, and the prototype does not collect payments.

## Getting help

Ask your workspace administrator about account access and package provisioning. Report inaccurate workflow drafts with the relevant non-sensitive context, but never include passwords, session cookies, or encryption keys.
