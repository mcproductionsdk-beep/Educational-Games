# Isolated QA gateway reconstruction — 2026-12-23

Owner authorized reconstruction and staging testing. This is a new candidate, not an exact recovery of the original Pages Functions source. Do not copy it to shared staging or production. The accepted isolated QA canonical deployment was not switched.

## Provenance and boundaries

- Prior canonical Pages deployment: 78ac8710-2bbb-4af2-9ad9-faaf343ba566, project bt-qa-20261221-shell, branch rehearsal. Rollback is this exact code deployment, not a database restore.
- Source: verified 21 December archival shell gateway SHA-256 0383a9289679cf8d1759e461c37642e65124a17b5541dd6da54db522d6836165, independently matched read-only download of existing maintenance shell Worker (trailing newline only).
- Private QA auth Worker 4ee3b57d-3371-4b62-89a5-536e99cd9d3f at 100%; restricted-v1, registration disabled, current allowlist and secrets untouched. Actual worker source inspected to establish routing contract. No credential material copied here.
- Authenticated routes and author entitlement reads go exclusively to QA_AUTH_SERVICE. Public shares, attempts and published audio authorization use the isolated maintenance Accounts binding; both services share the same designated QA database. Billing always unavailable except fixed static test assets. No fallback to shared staging; origin exact match required. Registration gate remains controlled by existing restricted Worker; restart only clears the scoped registration cookie.
- Routes are reconstructed from archived config. Headers are reconstructed from archival CSP with QA-specific Studio and engine pins; exact live 22 December headers were not recovered. Other previously explicit pinned frame origins retained; no wildcards introduced.
- manifest.json changes only two auth modules from PR 16, preserves 49 other live hashes (including 22 December game/lesson correction assets). 51/51 hashes verified present in Cloudflare asset store after uploading only two new module assets.

## Evidence

Run: node --test platform/qa-reconstruction/gateway.test.mjs. 45/45 synthetic route checks passed; no actual credentials or provider requests. Tests verify routing, fail-closed behavior, billing denial, scoped cookies, write origin, public credentials stripped, lesson entitlement, audio range, and static fallback. Original PR 16 separately passed five CI workflows.

Preview deployment df11a49b-7788-4adb-8aea-fb833da86d3a, environment preview, status success, uses_functions=true, 51 assets. Preview has no service bindings or origin variables, by design. Browser GET /me displays Shell unavailable. This is compile and fail-closed evidence, not authenticated browser acceptance; the preview cannot be used for functional sign-in or game/lesson acceptance. The QA alias is still at 78ac8710-2bbb-4af2-9ad9-faaf343ba566.

## Before canonical switch

Owner approval for controlled switch at the existing QA origin, after checking unchanged active versions and deployment bindings, current manifest and rollback availability. New deployment must keep the existing three production-environment bindings on the isolated QA project exactly as-is; do not edit project configuration, identity provider, secrets, database, engine or Studio deployments. Verify guest /me 401, registration/billing disabled, native context and controls, stable share/lesson routing, prior engine pins and visible warnings. Owner then tests native sign-in, library isolation and persistence, logout/relogin, expected reset warning (no password reset unless requested), and previously accepted game/UI flows. Roll back immediately to previous deployment if regression; do not revert D1. No public production authorization.
