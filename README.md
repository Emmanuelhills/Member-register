# Church Media Team Online Membership Register

A full-stack Next.js application for managing church media team membership, registration/update approvals, birthdays, and automated birthday emails.

## Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Neon PostgreSQL + Drizzle ORM
- Zod validation
- Custom secure admin authentication (Argon2id password hashing, server-side sessions)
- Resend (transactional email)
- Vercel (hosting + cron)

## Status
Phase 1 setup is in progress. Core scaffold/config/schema foundations are in place and local checks pass. Phase 2+ features are not implemented yet.

## Local setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy env file:
   ```powershell
   Copy-Item .env.example .env.local
   ```
3. Fill in `.env.local` values (Neon URLs, auth secret, Resend, cron secret). **Never commit real secrets.**
4. Run migrations (after DB is configured):
   ```bash
   npm run db:generate
   npm run db:migrate
   ```
5. Seed initial sub-units and settings:
   ```bash
   npm run db:seed
   ```
6. Create the first Super Admin:
   ```bash
   npm run admin:create
   ```
7. Start dev server:
   ```bash
   npm run dev
   ```

## Environment variables
See `.env.example`. Required for production runtime:
- `DATABASE_URL` (pooled Neon connection for app runtime)
- `DATABASE_URL_DIRECT` (direct Neon connection for migrations)
- `BETTER_AUTH_SECRET` (random secret; used by custom auth/session signing)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`
- `CRON_SECRET`
- `NEXT_PUBLIC_APP_URL`

## Birthday cron (Africa/Lagos)
`vercel.json` schedules `/api/cron/birthdays` at `0 23 * * *` (23:00 UTC = 00:00 Africa/Lagos).
The endpoint must reject unauthorized requests and requires `Authorization: Bearer $CRON_SECRET`.

## Scripts
- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run lint` - lint
- `npm run typecheck` - TypeScript check
- `npm run test` - unit tests (Vitest)
- `npm run db:generate` - generate Drizzle migrations
- `npm run db:migrate` - apply migrations
- `npm run db:seed` - seed initial sub-units/settings
- `npm run admin:create` - create initial Super Admin

## Deployment notes
- GitHub repo: connect local repo to `https://github.com/Emmanuelhills/Member-register.git` (configured locally).
- Vercel: set Production/Preview env vars, connect GitHub repo, deploy `main` to production.
- Neon: use separate dev/prod branches/credentials; run migrations before deploy/use.
- Resend: verify sending domain, set API key/webhook secret, configure webhook endpoint.

## Security notes (design requirements)
- Public endpoints return masked contact info only (server-side masking).
- Admin actions require server-side auth + RBAC.
- Registrations/updates are validated server-side, rate-limited, and approval-gated.
- Birthday sends use DB unique constraints + Resend idempotency keys.

## Known setup notes
- In PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.
