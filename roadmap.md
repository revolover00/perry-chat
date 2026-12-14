# Perry Connect — Phase 1 roadmap

- [~] 1. (refresh/history and calls route in progress) Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId`, `/search`, `/settings`
- [x] 2. 12 full theme skins (light+dark full token sets) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [ ] 4. Auth screen redesign (glass 3D tilt card, animated border, password toggle)
- [~] 5. Full-screen profile page — banner upload (own profile, SecureImg + storage), stats strip (friends/messages/media/joined), segmented tabs About/Media/Friends (own list only — RLS keeps others' lists private) shipped 2026-12-14 — **migration `20261214050000_profile_banner.sql` (profiles.banner_url) needs owner approval + apply**
- [~] 6. Full-screen overlay done; URL page pending — Full-screen call page (Discord-style grid + control pill)
- [~] 7. Direct pins done; group pins pending (max 3)
- [~] 8. (blocked list done) Privacy settings (last-seen, read receipts, request policy, blocked list)
- [ ] 9. Onboarding wizard (4 steps, `onboarding_completed_at`)
- [~] 10. (password change + data export done) Account settings (username change 30d, password change, soft delete, data export)
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
