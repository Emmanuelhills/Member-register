# Church Media Team Online Membership Register

A full-stack Next.js application for managing church media team membership, public registration/update requests, admin approvals, birthday views, and automated birthday emails.

## Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Neon PostgreSQL + Drizzle ORM
- Zod validation
- Custom secure admin authentication (Argon2id password hashing + DB-backed hashed sessions)
- Resend (transactional email + webhook verification)
- Vercel (hosting + cron)

## Current implementation status
Implemented (phased):
- Public member directory (masked contacts, search/filter/pagination, settings-controlled visibility)
- Public registration request submission (validated/rate-limited/duplicate-safe)
- Public update-details request flow (phone lookup + pending update request, no OTP)
- Admin auth (login/logout, forgot/reset password, change password, RBAC, session cookies)
- Admin registration request review/approval/rejection (transactional approval creates member)
- Admin update request review/approval/rejection (transactional apply to member)
- Admin dashboard metrics + recent activity
- Admin member management (create/edit/activate/deactivate, CSV export)
- Admin sub-unit management
- Admin settings management
- Admin birthdays view + manual birthday run/test email actions
- Admin email logs + activity logs
- Birthday cron endpoint (`/api/cron/birthdays`) + Resend webhook endpoint (`/api/webhooks/resend`)

Still recommended before production go-live:
- Run live end-to-end smoke tests with real Neon/Resend/Vercel secrets
- Create initial Super Admin in target DB
- Rotate any credentials that were exposed during setup/chat
- Add broader integration/E2E automated tests (current tests cover core utilities only)

## Local setup
1. Install dependencies:
   ```bash
   npm.cmd install
   ```
   (Use `npm.cmd` in PowerShell if script execution policy blocks `npm.ps1`.)
2. Copy env file:
   ```powershell
   Copy-Item .env.example .env.local
   ```
3. Fill in `.env.local` values (Neon URLs, auth secret, Resend, cron secret). **Never commit real secrets.**
4. Run migrations (after DB is configured):
   ```bash
   npm.cmd run db:generate
   npm.cmd run db:migrate
   ```
5. Seed initial sub-units and settings:
   ```bash
   npm.cmd run db:seed
   ```
6. Create the first Super Admin:
   ```bash
   npm.cmd run admin:create
   ```
7. Start dev server:
   ```bash
   npm.cmd run dev
   ```

## Environment variables
See `.env.example`. Required for production runtime:
- `DATABASE_URL` (pooled Neon connection for app runtime)
- `DATABASE_URL_DIRECT` (direct Neon connection for migrations)
- `BETTER_AUTH_SECRET` (strong random secret used by auth/session security)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (verified sender), `RESEND_WEBHOOK_SECRET`
- `CRON_SECRET`
- `NEXT_PUBLIC_APP_URL`

## Birthday automation (Africa/Lagos)
- `vercel.json` schedules `/api/cron/birthdays` at `0 23 * * *` (23:00 UTC = 00:00 Africa/Lagos).
- The cron endpoint requires `Authorization: Bearer $CRON_SECRET`.
- Birthday selection uses Africa/Lagos date logic. Feb 29 birthdays are celebrated on Feb 28 in non-leap years.
- Duplicate sends are prevented via birthday delivery log uniqueness/idempotency keys.

## Scripts
- `npm.cmd run dev` - start dev server
- `npm.cmd run build` - production build
- `npm.cmd run lint` - lint
- `npm.cmd run typecheck` - TypeScript check
- `npm.cmd run test` - unit tests (Vitest)
- `npm.cmd run db:generate` - generate Drizzle migrations
- `npm.cmd run db:migrate` - apply migrations
- `npm.cmd run db:seed` - seed initial sub-units/settings
- `npm.cmd run admin:create` - create initial Super Admin

## Deployment notes
- GitHub repo: `https://github.com/Emmanuelhills/Member-register.git` (local `main` branch)
- Vercel: set Production/Preview env vars, connect GitHub repo, deploy `main`.
- Neon: use separate dev/prod branches/credentials; run migrations before deploy/use.
- Resend: verify sending domain, set API key/webhook secret, configure webhook endpoint to `/api/webhooks/resend`.

## Security notes
- Public endpoints return masked contact info only (server-side masking).
- Admin actions require server-side auth + RBAC and same-origin checks for mutations.
- Public submissions are server-validated, rate-limited, honeypot-protected, and approval-gated.
- Approval flows use DB constraints/transactions to prevent duplicate/conflicting records.
- No secrets are committed; `.env.local` is gitignored.

## Known notes
- In PowerShell, prefer `npm.cmd` over `npm`.
- Real credentials shared during development should be rotated before production use.
