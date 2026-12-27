# ClinicOS

ClinicOS is a multi-tenant clinic management SaaS defined by [PRD.md](./PRD.md).
This repository starts with a modular-monolith foundation: Next.js and TypeScript
for the application, PostgreSQL and Prisma for transactional data, and Better Auth
for password authentication and persistent sessions.

## Requirements

- Node.js 22 or later
- PostgreSQL 15 or later

## Local setup

1. Copy `.env.example` to `.env` and set a private database URL and a random
   `BETTER_AUTH_SECRET` with at least 32 characters.
2. Create the PostgreSQL database named in `DATABASE_URL`.
3. Install dependencies with `npm install`.
4. Apply all local migrations with `npm run db:migrate`.
5. Start the application with `npm run dev`, then sign up at `/login`.

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` for
local validation. Production deployments should apply committed migrations
with `npm run db:deploy`; do not use development migration commands in
production.

The initial owner creates an account at `/login`, verifies their email, then
creates an organization and its first branch. Passwords must be at least 12
characters. In development without SMTP, the verification link is printed to
the server console; production requires SMTP configuration. Never commit `.env`
or production secrets.

## Architecture notes

- Tenant data access belongs in server-side module services and must be scoped
  by the authenticated user's organization membership. Client-side filtering is
  never an authorization boundary.
- Operational modules are intended to live under `src/modules/`; external
  messaging, payment and storage providers should be implemented as adapters.
- Clinic patient billing and ClinicOS SaaS subscription billing are separate
  domains and must remain separate in schema, permissions and reporting.
- Medical files must use private object storage; do not store publicly reachable
  document URLs in application records.
- Local development stores uploads under the ignored `.private-uploads/`
  directory. Production uploads fail closed unless S3-compatible storage and a
  malware scanner are configured.
- Razorpay online payments are only marked paid after the signed webhook is
  verified at `/api/webhooks/razorpay`. Configure Razorpay to send
  `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`
  events to that endpoint. Never treat the browser checkout callback as proof
  of payment.
- Messaging and notification delivery requires the configured provider
  endpoints/tokens and the authenticated internal notification dispatcher.
- The workspace includes working prototype screens for patients, appointments,
  consultation notes, clinic billing/refunds, documents, team, attendance/leave,
  and a read-only subscription/usage summary. Public booking/OTP, subscription
  payment administration, and the other open items remain tracked in the
  checklist.
- HSTS is enabled for the deployment origin. Production must be served only over
  HTTPS and configured behind trusted proxy headers.

See [PRD.md](./PRD.md) for scope, data-access requirements and acceptance criteria.
The implementation status and next modules are tracked in
[IMPLEMENTATION_CHECKLIST.md](./IMPLEMENTATION_CHECKLIST.md).
