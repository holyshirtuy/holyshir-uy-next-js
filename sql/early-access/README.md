# HOLY SHIRT — Email Early Access (candidate V2)

## Scope
New, isolated objects: `hs_early_access.signups`, `hs_early_access.settings`, private helper, one public invoker RPC v2. The consent version holy-shirt-news-email-v2 covers all drops, promotions and brand news by email; stale and unversioned form submissions are rejected. No catalog changes, no privileged backend key or new login. Keep `hs_early_access` outside exposed API schemas. Installer starts CLOSED. Existing WhatsApp variant remains off unless separately selected.

## Deployment order (not automatic)
1. Confirm target project: staging `pvjxpuasinftvhscxtrl`; production `xvwgodrpdbqoppgtruna` only after explicit authorization. Run preflight.sql, check project settings for the private schema not exposed and review existing permissions; stop on unexpected objects.
2. Install using install.sql in selected environment. Run postcheck.sql and require all booleans true. SQL test.sql is ONLY for the local disposable DB named hs_early_access_test, never production/staging. Optional stage-specific synthetic HTTP test needs separately authorized credential window and cleanup.
3. Generate a new 32-byte random server credential **locally**, never send it in chat or commit it. Example on a trusted terminal:
   ```sh
   WRITE_KEY="$(openssl rand -hex 32)"
   printf '%s' "$WRITE_KEY" | openssl dgst -sha256
   ```
   Keep WRITE_KEY in the server-only environment and use only the 64-character hash in the SQL setting. Never reuse an existing project database password, service_role or Supabase secret key. No email address or credential should be written in Vercel logs.
4. Set server-only deployment vars (values not committed):
   - HS_PRELAUNCH_MODE=1
   - HS_EARLY_ACCESS_MODE=email
   - HS_EARLY_ACCESS_TARGET=production (staging for a local isolated test)
   - HS_EARLY_ACCESS_SITE_ORIGIN=https://holyshirt.uy (exact public origin; if www is used, redirect to the selected origin)
   - HS_EARLY_ACCESS_PUBLISHABLE_KEY=sb_publishable_... (selected project)
   - HS_EARLY_ACCESS_WRITE_KEY=(new 64 hex credential)
   - HS_EARLY_ACCESS_PRIVACY_CONTACT=(approved privacy-contact WhatsApp number, not a signup field)
   Keep HS_CATALOG_RPC_ENABLED=0, manual mode off; no certificates or commerce activation.
5. After privacy notice approval, verify quotas/abuse mitigation and publish authorization, configure only the new table's settings; hash placeholder intentionally inert:
   ```sql
   update hs_early_access.settings
      set key_sha256 = 'REPLACE_WITH_SHA256_HEX', enabled = true
    where singleton and not enabled;
   ```
   Confirm one row changed; test using a synthetic address under separate written authorization; close/rotate credential if needed. Do not send marketed email to unconfirmed addresses. Form records requests; no mailing provider, no automatic campaign send, no verification of actual mailbox control.
6. Close immediately without deleting any signups:
   ```sql
   update hs_early_access.settings set enabled=false where singleton;
   ```
   Also switch HS_EARLY_ACCESS_MODE off in deployment and redeploy authorized revision (public promotion and Vercel changes separate). Do not drop the table or existing records automatically. Owner reviews access/deletion and opt-out requests, and verifies mailbox ownership before notices.

## Limits
RLS and grant checks, fixed host, capability header, max 5000 sequence allocations, per-process 20 requests/minute and 2 concurrent attempts, 7 s transport timeout, 10 s browser timeout; one attempt, no automatic retry. Duplicate addresses return indistinguishable success but consume sequence capacity; server must remain closed when sequence exhausted. Per-process limit is not distributed; public endpoint and rejected API traffic can consume infrastructure resources. It does not prove a zero-cost aggregate bound or replace provider rate limiting. This candidate does not authorize production or verify legal/privacy compliance.
