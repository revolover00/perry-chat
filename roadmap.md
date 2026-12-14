# Perry Connect — Phase 1 roadmap

- [~] 1. (refresh/history and calls route in progress) Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId`, `/search`, `/settings`
- [x] 2. 12 curated MULTI-COLOR seeds (handoff §2.6 correction: explicit roles surface/surface-dark/primary/secondary/accent/highlight + danger/success, light+dark, WCAG-AA checked by `scripts/generate-seeds.mjs`; flagship = rose pink/midnight) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [ ] 4. Auth screen redesign (glass 3D tilt card, animated border, password toggle)
- [~] 5. Full-screen profile page — banner upload (own profile, SecureImg + storage), stats strip (friends/messages/media/joined), segmented tabs About/Media/Friends (own list only — RLS keeps others' lists private) shipped 2026-12-14 — **migration `20261214050000_profile_banner.sql` (profiles.banner_url) needs owner approval + apply**
- [~] 6. Full-screen overlay done; URL page pending — Full-screen call page (Discord-style grid + control pill)
- [~] 7. Direct (DM) pins done; group pins — code shipped 2026-12-14 (table `group_message_pins`, max 3 via DB trigger, member pin/unpin, sticky pinned banner + scroll-to + realtime) but **migration `20261214010000_group_message_pins.sql` needs owner approval + apply before it works**
- [~] 8. Privacy settings — code shipped 2026-12-14: last-seen/online visibility (everyone/contacts/nobody), symmetric read receipts, friend-request policy (everyone/nobody), blocked list (pre-existing) — **migration `20261214030000_profile_privacy_settings.sql` needs owner approval + apply before it works**
- [ ] 9. Onboarding wizard (4 steps, `onboarding_completed_at`)
- [~] 10. Account settings — code shipped 2026-12-14: username change with 30-day cooldown (DB trigger enforced), soft delete (hidden from search/profile + sign out), password change + data export (pre-existing) — **migration `20261214040000_account_settings.sql` needs owner approval + apply**
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
