# Perry Connect — status (2026-12-14, after owner directive)

## Merged: ALL Phase 1 PRs — 9/9 (#5–#13), main = 35b775e, zero open PRs
#5 CI/hygiene · #6 design/seeds · #7 /calls/$callId · #8 group pins ·
#9 privacy · #10 account settings · #11 profile banner · #12 onboarding ·
#13 env: .env removed from repo → Vercel env vars (owner directive)

## New Supabase (owner directive): project `perry-connect` = ref `ohoywuwewagqdbmdahwo` (eu-west-1)
- Hydrated with all 25 migrations (19 legacy + 5 feature + gap fixes):
  `20260606120000_message_pins.sql` (was missing from history entirely),
  `20261214040000_account_settings.sql` (was missing from #10 — username_changed_at/deleted_at)
- 19 tables, chat-media bucket + policies, RLS, realtime publication, seeds, triggers
- Auth: mailer_autoconfirm=true, site_url=https://perry-chat.vercel.app, disable_signup=false
- E2E verified: signup → handle_new_user trigger → profile row → RLS SELECT 200; onboarding col live
- anon has no table grants (matches legacy DB; app always authenticates)

## Vercel env (production/preview/development): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY,
## VITE_SUPABASE_PROJECT_ID, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY
- keys local-only: ~/.perry-new-keys, ~/.perry-new-db-pass (db pass Perry… not needed by app)
- legacy service_role JWT used (sb_secret_ values are redacted by the connector)
- Prod build of 35b775e = READY without committed .env; bundle references ohoywuwewagqdbmdahwo only

## Dev preview: https://8080-ie4bmzyhmohwry7jq33r5.e2b.app (main, new .env untracked+ignored)
- old Supabase project (izyolfwmqrwvyryfkrxx) untouched — Lovable-linked, no access from this account

## Open work (next)
- Phase 2 (Growth) + Phase 3 (Polish) per GitHub milestones — owner: "يضاعف الشغل"
- lint Issue #4 (161 remaining), roadmap migration notes say "needs approval" → polish to "applied"
- item 6 owner two-client call test before final [x]
