# Perry Connect — Phase 1 roadmap

- [x] 1. Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId` (shipped 2026-12-14), `/search`, `/settings` — Lovable/MCP artifacts (`[.]lovable.*.tsx`, `mcp`) left in tree deliberately (not user-facing)
- [x] 2. 12 curated MULTI-COLOR seeds (handoff §2.6 correction: explicit roles surface/surface-dark/primary/secondary/accent/highlight + danger/success, light+dark, WCAG-AA checked by `scripts/generate-seeds.mjs`; flagship = rose pink/midnight) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [x] 4. Auth screen redesign (glass 3D tilt card, traveling border beam, focus glow, shimmer, password toggle) — implemented earlier in AuthScreen + styles.css auth-\*; verified compiling in preview 2026-12-14 (roadmap was stale)
- [~] 5. (basic page done; banner upload/tabs pending) Full-screen profile page (banner upload, stats, tabs)
- [~] 6. Full-screen overlay done; URL page pending — Full-screen call page (Discord-style grid + control pill)
- [~] 7. Direct pins done; group pins pending (max 3)
- [~] 8. Privacy settings — code shipped 2026-12-14: last-seen/online visibility (everyone/contacts/nobody), symmetric read receipts, friend-request policy (everyone/nobody), blocked list (pre-existing) — **migration `20261214030000_profile_privacy_settings.sql` needs owner approval + apply before it works**
- [~] 9. Onboarding wizard — 4 steps (welcome → photo/name → language/skin/theme → notifications) shipped 2026-12-14, gated in ChatApp, skip allowed; **migration `20261214060000_onboarding.sql` (column + backfill existing users) needs owner approval + apply**
- [~] 10. Account settings — code shipped 2026-12-14: username change with 30-day cooldown (DB trigger enforced), soft delete (hidden from search/profile + sign out), password change + data export (pre-existing) — **migration `20261214040000_account_settings.sql` needs owner approval + apply**
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
