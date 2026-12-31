# RePart BD — Backup, Recovery & Operational Hardening Runbook

**Last Updated:** 2026-12-31  
**Production URL:** `https://repart-bd.vercel.app`  
**Staging Supabase Project:** `mgpzvnqutyhgoqpphwig`

## 1. Environments & Separation Rule

- **Never** run destructive writes, staging SQL scripts, or credentialed E2E suites against Production Supabase.
- Confirm your active Supabase project reference ID before executing any SQL in the Dashboard SQL Editor.
- Local `.env.local` may target Production or Staging; verify privately without printing or committing secret values.

## 2. Database Backup & Recovery Procedure (Supabase PostgreSQL)

1. **Before every production migration (`0014+`):**
   - Take an on-demand logical backup or confirm Supabase automated daily backup / PITR snapshot is current under *Project Settings → Database → Backups*.
   - Record the timestamp and exact Git commit SHA (`git rev-parse --short HEAD`).
2. **Migration rollout order (mandatory):**
   1. Run read-only preflight queries on **Staging** (`mgpzvnqutyhgoqpphwig`).
   2. Apply draft migration inside a single transaction (`BEGIN; ... COMMIT;`) on **Staging** only.
   3. Run corresponding rollback verification script under `supabase/staging_tests/05_migration_0014_verification.sql` on **Staging**.
   4. Run authenticated Playwright E2E against **Staging** (`PW_CHANNEL=chrome npm run test:e2e`).
   5. Only after approval, take a **Production** backup and apply the exact same reviewed migration SHA-256 to **Production**.
3. **Rollback strategy:**
   - Application rollback: Revert Vercel deployment to the previous verified production deployment from *Deployments → Promote / Instant Rollback*.
   - Schema rollback: Because migrations `0009–0014` are additive, prefer rolling back the app deployment first, fixing forward with a new numbered migration (`0015+`), or restoring a Supabase snapshot during a maintenance window if severe corruption occurs.

## 3. External Integrations & Missing Production Credentials

Features fail closed and never simulate success when credentials are unset:

| Capability | Environment Variables Required | Current Status |
|---|---|---|
| Distributed Rate Limiting | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Single-instance memory fallback active |
| Bot Protection (Turnstile) | `TURNSTILE_SECRET_KEY` | Boundary active; unconfigured |
| Transactional Email | `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` | In-app only; unconfigured |
| Bangladesh SMS Alerts | `BD_SMS_PROVIDER_URL`, `BD_SMS_API_KEY` | In-app only; unconfigured |
| WhatsApp Business Alerts | `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | In-app only; unconfigured |
| Payment Gateways | bKash / Nagad / SSLCommerz / Card keys | Manual & COD active; gateways fail closed |
| Courier APIs | Steadfast / Pathao keys | Manual tracking active; APIs fail closed |
| Error Monitoring Webhook | `ERROR_MONITORING_WEBHOOK_URL` | Structured JSON console logging active |

## 4. Known Dependency Advisory

- `npm audit --omit=dev` reports **1 high-severity advisory** on `zod` (`<4.6.6`, requiring major semver upgrade to `zod@4.x`).
- Do **not** blindly run `npm audit fix --force`. Plan a dedicated Zod v4 migration branch with full unit + E2E verification (`@hookform/resolvers` compatibility, `errorMap` -> `error`, schema method updates).

## 5. Incident Checklist

1. Check `/api/health` (returns service status without leaking secrets).
2. Inspect Vercel Runtime Logs for sanitized JSON entries emitted by `reportServerError()`.
3. Review recent staff actions in `public.audit_logs` (admin notes are intentionally redacted to booleans).
4. Rotate `SUPABASE_SERVICE_ROLE_KEY`, payment webhook secrets, or API keys immediately if exposure is suspected.
