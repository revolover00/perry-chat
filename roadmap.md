# Perry Connect — Phase 1 roadmap

- [x] 1. Routing: `/chat`, `/chat/$conversationId`, `/profile/$userId`, `/calls/$callId` (shipped 2026-12-14), `/search`, `/settings` — Lovable/MCP artifacts (`[.]lovable.*.tsx`, `mcp`) left in tree deliberately (not user-facing)
- [x] 2. 12 curated MULTI-COLOR seeds (handoff §2.6 correction: explicit roles surface/surface-dark/primary/secondary/accent/highlight + danger/success, light+dark, WCAG-AA checked by `scripts/generate-seeds.mjs`; flagship = rose pink/midnight) + skin-derived avatar fallback
- [x] 3. Dedicated `/search` page (move sidebar search logic)
- [ ] 4. Auth screen redesign (glass 3D tilt card, animated border, password toggle)
- [~] 5. (basic page done; banner upload/tabs pending) Full-screen profile page (banner upload, stats, tabs)
- [~] 6. Full-screen call URL page `/calls/$callId` — shipped: ringing (accept/decline/cancel), in-call HUD (control pill + timer + video grid), ended summary, no-access state; call-history rows open it. Loads in preview + tsc clean; **owner two-client call test pending before [x]**
- [~] 7. Direct pins done; group pins pending (max 3)
- [~] 8. (blocked list done) Privacy settings (last-seen, read receipts, request policy, blocked list)
- [ ] 9. Onboarding wizard (4 steps, `onboarding_completed_at`)
- [~] 10. (password change + data export done) Account settings (username change 30d, password change, soft delete, data export)
- [x] 11. (done) In-conversation search, pinned conversations, favorites tab
- [x] 12. Typing indicator + live translation
