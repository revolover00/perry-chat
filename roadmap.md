# Perry Connect — Phase 1 roadmap

- [~] 1. (refresh/history and calls route in progress) Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId`, `/search`, `/settings`
- [x] 2. 12 full theme skins (light+dark full token sets) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [ ] 4. Auth screen redesign (glass 3D tilt card, animated border, password toggle)
- [~] 5. (basic page done; banner upload/tabs pending) Full-screen profile page (banner upload, stats, tabs)
- [~] 6. Full-screen overlay done; URL page pending — Full-screen call page (Discord-style grid + control pill)
- [~] 7. Direct pins done; group pins pending (max 3)
- [~] 8. (blocked list done) Privacy settings (last-seen, read receipts, request policy, blocked list)
- [ ] 9. Onboarding wizard (4 steps, `onboarding_completed_at`)
- [~] 10. Account settings — code shipped 2026-12-14: username change with 30-day cooldown (DB trigger enforced), soft delete (hidden from search/profile + sign out), password change + data export (pre-existing) — **migration `20261214040000_account_settings.sql` needs owner approval + apply**
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
