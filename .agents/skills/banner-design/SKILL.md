---
name: banner-design
description: "Design and export banners, social covers, ad creatives, and website hero graphics in the requested platform sizes."
license: MIT
metadata:
  author: claudekit
  version: "1.0.0"
---

# Banner Design

1. Use the brief to identify platform, final dimensions, copy, CTA, logo placement, brand and style. Clarify only missing requirements that materially affect the asset. Follow the requested number of options. Use three art directions when the brief leaves the number open.
2. Use [sizes and styles](references/banner-sizes-and-styles.md) for art direction and export dimensions. For assets used in the product, read `ui-ux-pro-max` and use the project’s palette, typography and supplied brand assets.
3. Compose each option in HTML/CSS when it needs editable copy or exact placement. Keep essential content within the central 70–80%, use up to two typefaces, keep one CTA when called for, and check text contrast. Use the available image generation capability for bespoke bitmap visuals. Generate backgrounds without lettering when the composition adds copy in HTML.
4. Export exact-size PNGs using a browser or Playwright at device scale 1. Use `assets/banners/<campaign>/<style>-<width>x<height>.png` unless a destination is specified. Verify pixel dimensions, safe zones and the target’s file size. For print, confirm bleed, resolution and color requirements with the delivered format.
5. Provide previews, dimensions and paths for the exported options. Iterate on the selected direction.

## Banner Size Quick Reference

| Platform | Type | Size (px) | Aspect Ratio |
|----------|------|-----------|--------------|
| Facebook | Cover | 820 × 312 | ~2.6:1 |
| Twitter/X | Header | 1500 × 500 | 3:1 |
| LinkedIn | Personal | 1584 × 396 | 4:1 |
| YouTube | Channel art | 2560 × 1440 | 16:9 |
| Instagram | Story | 1080 × 1920 | 9:16 |
| Instagram | Post | 1080 × 1080 | 1:1 |
| Google Ads | Med Rectangle | 300 × 250 | 6:5 |
| Google Ads | Leaderboard | 728 × 90 | 8:1 |
| Website | Hero | 1920 × 600-1080 | ~3:1 |

Full reference: `references/banner-sizes-and-styles.md`

## Art Direction Styles (Top 10)

| Style | Best For | Key Elements |
|-------|----------|--------------|
| Minimalist | SaaS, tech | White space, 1-2 colors, clean type |
| Bold Typography | Announcements | Oversized type as hero element |
| Gradient | Modern brands | Mesh gradients, chromatic blends |
| Photo-Based | Lifestyle, e-com | Full-bleed photo + text overlay |
| Geometric | Tech, fintech | Shapes, grids, abstract patterns |
| Retro/Vintage | F&B, craft | Distressed textures, muted colors |
| Glassmorphism | SaaS, apps | Frosted glass, blur, glow borders |
| Neon/Cyberpunk | Gaming, events | Dark bg, glowing neon accents |
| Editorial | Media, luxury | Grid layouts, pull quotes |
| 3D/Sculptural | Product, tech | Rendered objects, depth, shadows |

Full 22 styles: `references/banner-sizes-and-styles.md`

## Design Rules

- **Safe zones**: critical content in central 70-80% of canvas
- **CTA**: one per banner, bottom-right, min 44px height, action verb
- **Typography**: max 2 fonts, min 16px body, ≥32px headline
- **Text ratio**: under 20% for ads (Meta penalizes heavy text)
- **Print**: 300 DPI, CMYK, 3-5mm bleed
- **Brand** — use the project’s real tokens, logo and approved assets
