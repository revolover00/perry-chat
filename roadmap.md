# Perry Connect — Phase 1 roadmap

- [x] 1. Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId` (shipped 2026-12-14), `/search`, `/settings` — preview/MCP artifacts (`[.]preview.*.tsx`, `mcp`) left in tree deliberately (not user-facing)
- [x] 2. 12 curated MULTI-COLOR seeds (handoff §2.6 correction: explicit roles surface/surface-dark/primary/secondary/accent/highlight + danger/success, light+dark, WCAG-AA checked by `scripts/generate-seeds.mjs`; flagship = rose pink/midnight) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [ ] 4. Auth screen redesign (glass 3D tilt card, animated border, password toggle)
- [~] 8. Privacy settings — code shipped 2026-12-14: last-seen/online visibility (everyone/contacts/nobody), symmetric read receipts, friend-request policy (everyone/nobody), blocked list (pre-existing) — **migration `20261214030000_profile_privacy_settings.sql` needs owner approval + apply before it works**
- [ ] 9. Onboarding wizard (4 steps, `onboarding_completed_at`)
- [~] 10. Account settings — code shipped 2026-12-14: username change with 30-day cooldown (DB trigger enforced), soft delete (hidden from search/profile + sign out), password change + data export (pre-existing) — **migration `20261214040000_account_settings.sql` needs owner approval + apply**
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
