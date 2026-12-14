# Perry Connect — Art Direction (DESIGN.md)

> Record of the locked design direction (handoff §5–§6). Change this file only
> through a design PR — not ad-hoc while building.

## Identity

- **Name**: Perry Connect — "fun, premium, memorable" (handoff §6).
- **Reference mood**: Discord Nitro / gaming client energy — not corporate SaaS.
  Energy comes from **restraint + one neon focal point per screen**, not from
  painting everything neon.

## Flagship skin: `rose` (pink / midnight)

Hand-picked multi-color palette (the owner's seed #1, handoff §2.6):

| Role | Hex |
| --- | --- |
| Lavender Pink (highlight) | `#F8B7E1` |
| Persian Pink (accent) | `#F590C9` |
| Magenta (primary) | `#E63986` |
| Raspberry (secondary) | `#D6185A` |
| Midnight Blue (surface-dark) | `#11151C` |

Midnight `#11151C` is the stage; magenta is the only loud voice on screen.
All other 11 seeds follow the same discipline: dark neutral surfaces + 1 loud
hue + 1–2 supporting hues (never a single-hue ramp). Every seed declares
explicit roles (`surface`, `surface-dark`, `primary`, `secondary`, `accent`,
`highlight`, `danger`, `success`) with light + dark variants, and is
contrast-checked (WCAG AA) by `scripts/generate-seeds.mjs` at generation time.

## Signature moves

1. **Single neon focal point** — exactly one element per screen gets the
   gradient (`--gradient-primary`) or glow (`--primary-glow`); everything else
   stays on tinted surfaces with 1px seed-tinted borders.
2. **Seed-aware everything** — background, sidebar, borders, bubbles, charts
   and the avatar fallback all derive from the active seed's roles; switching
   a skin retints the whole product, not an accent chip.
3. **HUD chrome** — thin seed-tinted borders, small mono-ish labels, compact
   8px radii on chrome (12px on content cards), glow reserved for focus/active
   states (sign-in 3D tilt + traveling beam is interaction-only; colors come
   from the seed).

## Type system

- **Latin**: Space Grotesk (300–700) — geometric, techy, HUD-adjacent.
- **Arabic**: Cairo (400–900) — strong, modern, high legibility at UI sizes.
- Stack: `"Space Grotesk", "Cairo", system-ui…` so each script picks its own
  face per glyph. Both self-hosted in `public/fonts/` (no CDN dependency;
  works in offline previews).
- **Arabic rhythm**: `[dir="rtl"] body { line-height: 1.7 }` — Arabic needs a
  looser baseline than Latin; never ship Arabic at Latin-tight leading.

## Refusals (the slop list, handoff §4)

- Purple/indigo radial glow as the default mood.
- 3 identical rounded feature cards with emoji icons.
- Duplicated KPI blocks / vague gradient blobs / centered-everything heroes.
- Purposeless glassmorphism.
- Single-hue "themes" that only change one accent color.
