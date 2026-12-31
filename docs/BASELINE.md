# Performance & Accessibility Baseline (GDD §27)

Measured on the v0.1.0 codebase + QA hardening pass; re-measured at v0.3.0.
Re-measure at M4 and at the M9 gate; record deltas here.

## Bundle (budget: under 1.5 MB gzipped)

| Asset | Raw | Gzipped | Budget |
| --- | --- | --- | --- |
| JS (`index-*.js`) | 1,755 kB → **1,803 kB** | 422 kB → **435 kB** | ≤ 1,500 kB ✅ |
| CSS (`index-*.css`) | 14 kB → 17 kB | 3.6 → 4.2 kB | — |
| **Total transfer** | — | **≈ 439 kB** | ✅ 29% of budget |

v0.1.0 → v0.3.0 delta: +13 kB gzip (audio engine, phone, touch, poaching, market
intel, loans stub) — audio is runtime-synthesized, so it costs code, not assets.

Note: the JS chunk exceeds Vite's default 500 kB warning — Phaser dominates the
bundle. Code-splitting Phaser out of the initial chunk is a known optimization
opportunity, not a budget risk.

## Budgets

| Metric | Target | Status |
| --- | --- | --- |
| Frame rate | 60fps desktop / 30fps mobile | Deferred to M9 gate (needs device runs) |
| Time to first playable | < 3 s broadband | Deferred (needs network measurement) |
| Map load | < 2 s | Deferred (assets are procedural; expect ≪ 2 s) |
| Save write | < 150 ms | JSON.stringify of a ~6 KB payload — well under budget by construction |
| Text scale 1.25× | no layout break | Partial: Tailwind rem-based; verify at M9 |
| Keyboard navigation | menus fully navigable | Partial: E/Esc modal flow + buttons focusable; full audit at M9 |
| Contrast WCAG AA ≥ 4.5:1 | body text | Partial: palette uses white/alpha on dark; full audit at M9 |
| Action feedback < 100 ms | every action | Toasts are synchronous on action; canvas feedback via glow |
| Clock pauses when hidden | §25.4 | ✅ Implemented (visibilitychange) |
| 360px mobile playable | §25.14 | ✅ Responsive stack + Phaser Scale.FIT |

## Test inventory (GDD §26)

| Layer | Count |
| --- | --- |
| Unit (domain services) | 198 tests across 23 suites (v0.3.0) |
| Property (money conservation) | 300 seeded sequences × 40 steps ≈ 12,000 invariant assertions |
| Migration (save fixtures) | v1_full + v1_minimal committed under `tests/fixtures/saves/` |
| Integration (Appendix D walkthrough) | 7 automated tasks |
| Manual (playtests) | M9 gate — 5 first-time players, Appendix D script |
