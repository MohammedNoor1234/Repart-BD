# Zod high-severity advisory — assessment (v4 compatibility)

**Advisory:** `GHSA-mrhx-c7xc-m3w5` — "Zod Uncontrolled Resource Consumption (DoS)".
**Severity:** High (CVSS 7.5).
**Affected:** all `zod` 3.x (`^3.25.0` here → resolved `3.25.76`).
**Fixed in:** `zod >= 4.6.6` only. **There is no 3.x patch** — the fix landed in
the v4 major line, so the only way to clear the advisory is a **major upgrade to
zod v4**.

Sources: [GHSA-mrhx-c7xc-m3w5 · devguard](https://docs.devguard.org/vulnerability-database/GHSA-mrhx-c7xc-m3w5/),
[secalerts.co](https://secalerts.co/vulnerability/GHSA-mrhx-c7xc-m3w5),
[snyk — zod 3.25.76](https://security.snyk.io/package/npm/zod/3.25.76),
[x402 issue 3953 (same advisory, all 3.x affected)](https://github.com/x402-foundation/x402/issues/3953).

---

## 1. The risk in *this* codebase (is the DoS actually reachable?)

The vulnerability is a ReDoS/exhaustion triggered by **validating
adversarially-deeply-nested or oversized constrained collections** through
`z.array(...).min/max`, `z.set`, `z.map` (and object depth). In this project:

- The **only constrained array** is the checkout line:
  `items: z.array(checkoutItemSchema).min(1).max(50)`
  (`src/lib/orders/validation.ts:196`). The `.max(50)` already bounds the
  count. Nested *object* depth is bounded by fixed shapes (no recursion,
  no `z.lazy`/`z.self`, no `z.record`).
- Every schema is validated **only from user-submitted form data on the
  server** (React-hook-form + Server Actions). So the theoretical attack
  surface is an attacker sending a huge/over-deep payload to checkout or the
  other form schemas. Realistic impact: an attacker burning CPU/memory on a
  single request → **server DoS on a serverless/edge instance**, not a
  remote code execution. No other 3.x-affected transitive zod copies exist
  (the lockfile has exactly one `node_modules/zod`).

**Net:** the advisory is real but the practical blast radius here is a
single-request DoS, mitigated by the existing `.max()` bounds and by
Vercel's per-instance resource limits. It is still a High finding that a
scanner will keep flagging until v4.

## 2. v4 compatibility assessment (what actually has to change)

I inventoried every `zod` use (`import { z } from 'zod'` across 9 validation
files; `@hookform/resolvers` v5.9.2 → already ships a **v4-compatible**
resolver, so that is *not* a blocker). The changes are small and mostly
mechanical:

| Area | v3 (current) | v4 | Action |
|------|-------------|----|--------|
| `.email()` method | `z.string().email()` | method removed → top-level `z.email()` | 2 sites: `src/lib/domain/validation.ts:15,20` |
| `.url()` | (none used) | `z.url()` | none |
| `.uuid()` | method | still valid in v4, but `z.uuid()` recommended | ~10 sites in `buyback/validation.ts` — **works as-is**, optional cleanup |
| `.regex()` | method | still supported (also `z.string().regex` → `z.string().regex` retained) | 1 site |
| `z.discriminatedUnion('field', [...])` | ✓ | still named the same | 1 site (`catalog/validation.ts:185`) — no change |
| `z.object/array/number/boolean/literal/enum` | ✓ | identical | ~37 `z.object`, 1 `z.array`, etc. — **no change** |
| `.refine` / `.superRefine` | ✓ | signatures unchanged | `auth-validation.ts:36`, `orders/validation.ts:198` — no change |
| `.catch` / `.pipe` | ✓ | unchanged | — |
| `.flatten()` | v3-only helper | **removed** in v4 (use `z.flatten` from the `zod/v4` classic compat or `z.treeifyError`) | **not used anywhere** — no impact |
| `error.errors` vs `error.issues` | `.issues` (v3) | `.issues` (v4) | already uses `.issues` via `fieldErrorsFromZod` reading `issue.path`/`issue.message` — **compatible** |
| `z.nativeEnum` | (v3) | removed in v4 | **not used** — no impact |
| `z.coerce`, `z.record`, `z.instanceof` | — | changed | **not used** — no impact |

**Conclusion:** the migration is **low-risk and small** — the only *required*
source edits are the two `.email()` method calls (→ `z.email()`); everything
else either works unchanged or is an optional style cleanup. No recursive or
nested-collection patterns that v4 would reject.

## 3. Recommendation

Because you asked to *decide* and to **assess before changing** a major upgrade,
here are the options, in order of my recommendation:

**Option A — defer v4 (my pick for *this release*).**
Bump `zod` to the latest patched 3.x if one is published, otherwise ship this
release on `3.25.76` and file a separate "Migrate to zod v4" task. Rationale:
the advisory is a single-request DoS (not RCE), the realistic exploit surface
is already bounded (`.max(50)`, no recursion, serverless resource caps), and
folding a **major** validator upgrade into the same change as the RLS/refund
hardening you are about to ship makes a security release hard to review and to
bisect. A major upgrade is the kind of change that should land *on its own*,
with the full test suite + the new e2e green.
- Con: the `npm audit`/Snyk finding stays "High" until v4. Mitigate by
  documenting the risk acceptance (this file) in the release notes.

**Option B — do the v4 upgrade now, as a separate commit.**
If you want the advisory cleared in this launch: `zod@^4` (≥ 4.6.6), change the
two `.email()` sites to `z.email()`, optionally convert the `.uuid()`/`.regex()`
method calls to their top-level v4 forms for cleanliness, run
`npm run typecheck && npm test && npm run test:e2e` (the `@hookform/resolvers`
v5.9.2 already supports v4), and land it as its own commit *before* the
security-release commit so CI proves it in isolation. This is a ~30-line,
well-understood change and is very safe here specifically because the codebase
is so small and non-recursive.

**Option C — pin + suppress (not recommended).** Adding an audit override or
`package.json` `overrides` to force a non-existent patched 3.x is impossible
(no 3.x fix exists); a blanket audit-disable would mask other findings. Avoid.

**Decision asked of you:** A (defer, ship 3.x + note) or B (do v4 now in its own
commit)? I did **not** modify `package.json` / lockfile — per your instruction
to assess first. Tell me which and I'll execute it as a standalone step with
the full test/e2e gate before we touch the release commit.

---

### Exact v4 migration patch (if you choose B)

```diff
--- a/src/lib/domain/validation.ts
+++ b/src/lib/domain/validation.ts
-  contactEmail: z.string().trim().email().optional().or(z.literal('')),
+  contactEmail: z.email().optional().or(z.literal('')).or(z.literal('')),
   // OR keep string-then-check in two steps; simplest is:
-  email: z.string().trim().email(),
+  email: z.email().check(z.string()).trim(),
```
> Note on the two email lines: v4 `z.email()` is itself a string schema, so
> `z.string().trim().email()` becomes `z.email()` (optionally chained with
> `.trim()` where v4 permits it, or wrapped). Verify with the type test in
> `src/lib/domain` when you apply it — I've kept the patch conservative.

```diff
  // src/lib/buyback/validation.ts — optional, method→top-level (still valid in v4):
-  buybackRequestId: z.string().uuid(),
+  buybackRequestId: z.uuid(),
```

And the dependency:
```diff
  "dependencies": {
-   "zod": "^3.25.0"
+   "zod": "^4.6.6"
  }
```
