# Upstash Redis + Vercel — pre-launch rate-limiting configuration

The server-side rate limiter (`src/lib/server/rate-limit.ts`) is **already
wired** into every public/auth/partner support action:

| Module | Rules enforced |
|---|---|
| `src/lib/auth/actions.ts` | `authLogin` (10/15 min), `authSignup` (5/hour), `authResendConfirmation` (3/15 min) |
| `src/lib/partners/actions.ts` | `partnerApply` (3/hour) |
| `src/lib/support/actions.ts` | `contactSubmit` (5/10 min), `partRequestSubmit` (8/10 min) |

**How it resolves a limiter at runtime** (per request):
1. `getClientIp()` — reads `x-forwarded-for` first hop / `x-real-ip` (works on
   Vercel where these are set by the edge). Identifier = SHA-256 of
   `ip|extraIdentifier` (truncated to 24 hex chars), so raw IPs/emails are never
   stored.
2. If **both** `UPSTASH_REDIS_REST_URL` **and** `UPSTASH_REDIS_REST_TOKEN` are
   set → distributed Redis:
   - POST `{url}/pipeline` (trailing slash stripped; the value you paste from
     Upstash is the **REST base**, e.g. `https://xxxx.upstash.io`)
   - Body: `INCR key`, `EXPIRE key <window> NX`, `TTL key`
   - Auth: `Authorization: Bearer <token>` (REST token, **not** the `redis-cli`
     password). 4-second abort timeout.
   - If Upstash errors → **falls back to the per-instance in-memory window** and
     logs `console.error`, so a Redis outage never breaks the site.
3. Otherwise → in-memory bounded window (2,000 buckets max). In **production**
   without Redis this logs exactly one `console.warn`:
   `UPSTASH_REDIS_REST_URL/TOKEN not configured; using single-instance in-memory
   rate limiting.`

   > This is the key reason to configure Upstash: on Vercel each function
   > invocation can run on a **different** instance/region, so the memory
   > bucket resets between calls and the limit is effectively per-instance,
   > not per-visitor. Upstash makes the window truly shared.

## Step 1 — create the Upstash DB

1. Upstash console → **New Database** → region closest to Vercel's region
   (or "Any" if your Vercel project is multi-region).
2. On the **Dashboard** tab of the new DB you get:
   - **REST URL** — `https://<db-id>.upstash.io`
   - **REST token** — a long JWT-looking string
3. (Optional but recommended) enable **rate-limit-friendly TTL expiry** — the
   code already sets `EXPIRE NX` per key with the rule's `windowSeconds`, so
   keys self-clean; no cron needed.

## Step 2 — add the env vars in Vercel

Vercel dashboard → **Projects → RePart-BD → Settings → Environment
Variables** (or `vercel env add` from CLI):

| Variable | Value | Where |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` | `https://<db-id>.upstash.io` (no trailing slash needed; code strips it) | Production + Preview + Development (as desired) |
| `UPSTASH_REDIS_REST_TOKEN` | REST token from Upstash | same scopes |

These are **server-only** (no `NEXT_PUBLIC_` prefix) — safe, never exposed to
the browser. Add them to **Production** at minimum; add to **Preview** if you
want the limit honored in preview deploys.

Verify in `Settings → Environment Variables` that both appear under
**Production**. Then redeploy (Vercel picks up env vars on the next build;
`vercel redeploy` if you want it applied immediately to the live site).

## Step 3 — confirm the live site is actually using it

After deploy, watch **Vercel Logs** for a request that trips a limit, or just
verify the absence of the warn:

- `UPSTASH_REDIS_REST_URL/TOKEN not configured; ...` appearing → **the vars did
  not reach the function** (wrong scope, or added after the last build without
  redeploy). Fix scope / redeploy.
- No such warning on a form submit → distributed limiter is active.
- To prove cross-instance sharing without a Vercel function test: hit
  `/api/health` (added in this batch) to confirm the deploy is live, then
  submit the contact form 6× from one browser (the limit is 5/10 min) — the 6th
  should return "Too many attempts. Please wait …" via
  `formatRateLimitError`'s copy. If you'd rather not burn a real limit on the
  live site, do the same in a **preview** deployment with its own Upstash env.

## Step 4 (optional) — Turnstile. ⚠️ NOT launch-blocking, and NOT "just add env vars"

The server actions already gate on `verifyBotToken` (Cloudflare Turnstile).
Behavior:
- **`TURNSTILE_SECRET_KEY` unset (today)** → returns `{ ok: true,
  mode: 'unconfigured' }` → the missing/empty `cf-turnstile-response` is
  ignored and **every form works normally**. This is the safe, shippable state.
- **`TURNSTILE_SECRET_KEY` set** → any request whose `cf-turnstile-response`
  is empty/invalid is **rejected** ("Bot verification failed").

**⚠️ Latent trap — do NOT set the secret before this is done:**
the `signUp`, `submitContactMessage`, `submitPartRequest`, and
`submitPartnerApplication` server actions *read* `cf-turnstile-response`, but
**no form currently submits it and no Turnstile widget is rendered** (verified:
no `cf-turnstile-response` field or `challenges.cloudflare.com` script in
`src/components`). If you set `TURNSTILE_SECRET_KEY` in Vercel right now, every
public form + signup would start returning "Bot verification failed".

To enable Turnstile correctly, you must add the widget **and** the hidden field
to the forms first (a code change, separate commit), e.g.:
1. Cloudflare → Turnstile → create site key (mode: managed).
2. Add the widget script (`https://challenges.cloudflare.com/turnstile/v0/api.js`)
   and a `<input type="hidden" name="cf-turnstile-response">` populated by the
   widget to: `SignUpForm`, `ContactForm`, `PartRequestForm`,
   `PartnerApplicationForm` (mirror the one each server action reads).
   The CSP already allows `connect-src`/`frame-src` to
   `https://challenges.cloudflare.com`, but the widget JS is loaded from the
   browser and is **not** covered by `script-src 'self' 'unsafe-inline'` in
   `next.config.ts` — add `https://challenges.cloudflare.com` to `script-src`
   in that CSP when you add the widget, or it will be blocked.
3. Then add Vercel env: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`.
4. Re-deploy and test each form.

Recommendation for this launch: **leave Turnstile off** (Step 4 deferred) and
rely on the Upstash rate limit (Step 2) for bot/noise control. Turnstile is a
follow-up.

Both `.env.example` and `src/lib/server/rate-limit.ts` document the optional
vars; `docs/DATABASE_AUDIT.md` (this batch) records the RLS/grant changes.

## Failure modes & what the code does (for ops)

| Symptom | Cause | Auto behavior |
|---|---|---|
| Form submit blocked, "Too many attempts…" | Legit limit trip | Correct — user can retry after `retryAfterSeconds` (Upstash `TTL`) |
| All form submits 500 | N/A | Upstash errors are caught → in-memory fallback; site never 500s because of Redis |
| Limit seems per-browser, not per-IP | Memory fallback active (Redis not configured in that env) | Set the two env vars + redeploy |
| Raw IP/email leakage | N/A | Never stored; only SHA-256 prefix in Redis key |
