# PostNexa SEO Phase 3B — Image Performance Audit

**Website:** https://postnexa.world/  
**Branch:** `main` (Commit `f959407`)  
**Audit Type:** Read-Only Image Performance Audit  
**Date:** December 2, 2026

---

## 1. Total Images Audited

- **Total image files in `assets/`:** 117
- **> 1 MB:** 8 files
- **> 500 KB:** 12 files
- **> 200 KB:** 15 files

---

## 2. Top 20 Largest Images

| # | Size | Dimensions | Format | File Path |
|---:|---:|---|---|---|
| 1 | 1,661.3 KB | 1448x1086 | png | `assets/ChatGPT Image Oct 20, 2026, 09_54_07 AM-2.png` |
| 2 | 1,661.3 KB | 1448x1086 | png | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_07 AM-2.png` |
| 3 | 1,569.5 KB | 1448x1086 | png | `assets/ChatGPT Image Oct 20, 2026, 09_54_09 AM-4.png` |
| 4 | 1,569.5 KB | 1448x1086 | png | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_09 AM-4.png` |
| 5 | 1,545.3 KB | 1448x1086 | png | `assets/ChatGPT Image Oct 20, 2026, 09_54_08 AM-3.png` |
| 6 | 1,545.3 KB | 1448x1086 | png | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_08 AM-3.png` |
| 7 | 1,529.0 KB | 1448x1086 | png | `assets/ChatGPT Image Oct 20, 2026, 09_54_06 AM-1.png` |
| 8 | 1,529.0 KB | 1448x1086 | png | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_06 AM-1.png` |
| 9 | 709.4 KB | N/A | svg | `assets/logos/postnexa-logo.svg` |
| 10 | 614.1 KB | 1280x720 | png | `assets/images/hero-video-poster.png` |
| 11 | 531.9 KB | 2172x724 | png | `assets/550f6cd2-c8c3-483c-b683-25c0f0cdc144.png` |
| 12 | 531.9 KB | 2172x724 | png | `assets/logos/postnexa-official-logo.png` |
| 13 | 392.1 KB | N/A | svg | `assets/logos/postnexa-icon.svg` |
| 14 | 293.9 KB | 601x601 | png | `assets/logos/postnexa-icon.png` |
| 15 | 205.3 KB | 512x512 | png | `assets/logos/android-chrome-512x512.png` |
| 16 | 178.9 KB | 1448x1086 | webp | `assets/ChatGPT Image Oct 20, 2026, 09_54_07 AM-2.webp` |
| 17 | 178.9 KB | 1448x1086 | webp | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_07 AM-2.webp` |
| 18 | 164.7 KB | 1448x1086 | webp | `assets/ChatGPT Image Oct 20, 2026, 09_54_09 AM-4.webp` |
| 19 | 164.7 KB | 1448x1086 | webp | `assets/images/ChatGPT Image Oct 20, 2026, 09_54_09 AM-4.webp` |
| 20 | 158.7 KB | 1448x1086 | webp | `assets/ChatGPT Image Oct 20, 2026, 09_54_06 AM-1.webp` |

---

## 3. High-Impact Image Opportunities

### P1 — Homepage & Above-the-Fold / Largest Assets
1. **4 Homepage Feature Preview `<picture>` Elements**
   - **File paths:** `assets/ChatGPT Image Oct 20, 2026, 09_54_06 AM-1.webp` through `-4.webp` (PNG fallbacks 1.53–1.66 MB; WebP ~158–179 KB)
   - **Original dimensions:** `1448x1086`
   - **Rendered dimensions:** `546x410` (desktop), `328x246` (mobile)
   - **Pages using:** `index.html`
   - **Role:** Feature preview illustrations
   - **Existing alternatives:** `.webp` already served via `<picture><source type="image/webp">`
   - **Estimated savings:** ~350–450 KB per homepage load by adding `600w` and `1100w` WebP `srcset` + `sizes="(max-width: 768px) 100vw, 546px"`
   - **Risk level:** Low

### P2 — Shared Images & Logos
2. **`assets/logos/postnexa-official-logo.png`**
   - **Original size & dimensions:** `531.9 KB`, `2172x724`, PNG
   - **Rendered dimensions:** Typically `168x36` in header/footer
   - **Estimated savings:** ~480+ KB where referenced if resized to `336x72` (2x)
   - **Risk level:** Low
3. **`assets/logos/postnexa-logo.svg` (709.4 KB) & `assets/logos/postnexa-icon.svg` (392.1 KB)**
   - **Role:** Brand SVG logos (likely contain embedded raster data)
   - **Estimated savings:** ~600–900 KB if simplified/vectorized
   - **Risk level:** Medium (requires visual verification)

### P3 — Duplicate / Unreferenced Assets
4. **Duplicate PNGs/WebPs** (`assets/images/ChatGPT Image...` and `assets/550f6cd2-c8c3-483c-b683-25c0f0cdc144.png`)
   - **Estimated savings:** ~6.8 MB repository/bundle size if unreferenced
   - **Risk level:** Low (verify zero references before removal)

---

## 4. Existing WebP/AVIF Assets

- `assets/ChatGPT Image Oct 20, 2026, 09_54_06 AM-1.webp` (158.7 KB)
- `assets/ChatGPT Image Oct 20, 2026, 09_54_07 AM-2.webp` (178.9 KB)
- `assets/ChatGPT Image Oct 20, 2026, 09_54_08 AM-3.webp`
- `assets/ChatGPT Image Oct 20, 2026, 09_54_09 AM-4.webp` (164.7 KB)
- `assets/images/hero-video-poster.webp` (preloaded on `index.html`)

---

## 5. Homepage Image Findings

- Above-the-fold LCP poster (`assets/images/hero-video-poster.webp`) is already preloaded with `fetchpriority="high"`.
- The 4 feature preview `<picture>` elements already serve `.webp` to modern browsers.

---

## 6. Responsive Image Findings

- The 4 homepage feature preview `<source type="image/webp">` elements serve a single `1448x1086` image to both mobile (`328x246`) and desktop (`546x410`) viewports, lacking `srcset` and `sizes`.

---

## 7. Estimated Bandwidth Savings

- **Runtime homepage savings:** ~350–450 KB per load (responsive `600w`/`1100w` WebP `srcset`).
- **Repository/bundle savings:** ~6.8 MB if duplicate unreferenced assets are cleaned up.

---

## 8. Prioritized Implementation Plan

1. **P1:** Generate `600w` and `1100w` WebP variants for the 4 homepage feature previews and add `srcset`/`sizes` in `index.html`.
2. **P2:** Optimize `postnexa-official-logo.png` (`2172x724`) and audit `postnexa-logo.svg` / `postnexa-icon.svg`.
3. **P3:** Remove verified-unreferenced duplicate assets.

---

## 9. Exact Files That Would Be Changed in a Future Implementation

- `index.html`
- `assets/` (new `600w`/`1100w` WebP variants)
