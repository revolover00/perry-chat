# Perry Connect — Phase 1 roadmap

- [~] 1. (refresh/history and calls route in progress) Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId`, `/search`, `/settings`
- [x] 2. 12 full theme skins (light+dark full token sets) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [x] 4. Auth screen redesign (glass 3D tilt card, traveling border beam, focus glow, shimmer, password toggle) — implemented earlier in AuthScreen + styles.css auth-\*; verified compiling in preview 2026-12-14 (roadmap was stale)
- [~] 5. (basic page done; banner upload/tabs pending) Full-screen profile page (banner upload, stats, tabs)
- [~] 6. Full-screen overlay done; URL page pending — Full-screen call page (Discord-style grid + control pill)
- [~] 7. Direct pins done; group pins pending (max 3)
- [~] 8. (blocked list done) Privacy settings (last-seen, read receipts, request policy, blocked list)
- [~] 9. Onboarding wizard — 4 steps (welcome → photo/name → language/skin/theme → notifications) shipped 2026-12-14, gated in ChatApp, skip allowed; **migration `20261214060000_onboarding.sql` (column + backfill existing users) needs owner approval + apply**
- [~] 10. (password change + data export done) Account settings (username change 30d, password change, soft delete, data export)
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
