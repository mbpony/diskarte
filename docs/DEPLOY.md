# Pag-host nang libre: GitHub Pages (5-minute setup)

> ✅ **STATUS: LIVE na ang laro — <https://mbpony.github.io/diskarte/>** (Pages: Source = GitHub Actions, auto-deploy sa bawat push sa `main`). Ang gabay sa ibaba ay para sa reference/ulit.

Handa na ang buong repo para sa hosting — walang kailangang baguhin sa code:

- `vite.config.ts` → `base: './'` (relative assets, gumagana sa `/<repo>/` subpath)
- Phaser loaders → `this.load.setBaseURL('./game/')` (relative din)
- `.github/workflows/ci.yml` → typecheck + lint + 454 tests + build sa bawat push
- `.github/workflows/deploy.yml` → build → **Deploy to GitHub Pages** (auto sa bawat push sa `main`)

Ang kulang na lang: ilipat ang code sa GitHub at i-switch ON ang Pages.

---

## Path A — i-push natin ngayon din (mobile-friendly, inirerekomenda)

1. **Gumawa ng repo** — sa mobile browser: `github.com` → pindutin ang **+** (kanang
   itaas) → **New repository** →
   - Name: `diskarte`
   - Visibility: **Public** ⚠️ (hindi kasama sa libreng plan ang Pages ng mga
     private na repo)
   - **HUWAG** maglagay ng README/gitignore/license — dapat empty
   - **Create repository**
2. **Gumawa ng token** — `github.com` → avatar → **Settings** →
   **<> Developer settings** (dulo ng listahan) → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**:
   - Repository access: **All repositories** (o piliin ang `diskarte`)
   - Permissions → Repository permissions:
     - **Contents: Read and write** — para sa `git push`
     - **Workflows: Read and write** — kailangan ito kapag nag-push ng
       `.github/workflows/` files (aalisin ni GitHub ang push kung wala)
     - **Administration: Read and write** — para kaya kong i-ON ang Pages
       (Source: GitHub Actions) via API nang hindi mo na hahawakan
     - **Actions: Read** — para ma-check ko ang CI/deploy runs
   - Expiration: sapat na ang **7 days**
   - **Generate** → i-copy ang token (`github_pat_…`)
3. **I-paste dito sa chat**: ang repo URL (`github.com/<username>/diskarte`) +
   ang token — ako na ang mag-push, mag-check ng Actions run, at ibibigay sa'yo
   ang play URL. (Ini-rekomenda kong i-**delete** ang token pagkatapos; kapag
   may ipu-push tayo ulit, gagawa ka ng bago — 1 minuto lang.)
4. **I-ON ang Pages** (isang beses lang): `github.com/<username>/diskarte` →
   **Settings** → **Pages** (sa ilalim ng "Code and automation") →
   **Build and deployment → Source: GitHub Actions**.
5. **Tapos.** Pagkatapos ng push, tatakbo ang *Deploy to GitHub Pages* workflow.
   Sa loob ng ~2 minuto: **`https://<username>.github.io/diskarte/`** 🎮

## Path B — sa PC mamaya

```bash
cd diskarte
git remote add origin https://github.com/<username>/diskarte.git
git push -u origin main
# tapos sa browser: Settings → Pages → Source: GitHub Actions
```

## Checklist pagkatapos i-push

- [ ] Tab na **Actions**: berde ang **CI** at **Deploy to GitHub Pages**
- [ ] **Settings → Pages**: naka-"GitHub Actions" ang Source
- [ ] Naglo-load ang title screen sa `https://<username>.github.io/diskarte/`
- [ ] Subukan sa mobile: kaya ng touch controls ang lahat (burger sa HUD, phone app, joysticks)

## Mga tala

- Static lang ang build (isang `index.html` + JS/CSS + PNG sprites) — walang
  backend, kaya libre ang GitHub Pages at offline-capable ang laro pagkatapos
  ng unang load.
- Ang bawat push sa `main` ay awtomatikong magre-redeploy.
- Kung gusto ng ibang host: gumagana rin ito nang hindi nagbabago ang config sa
  Netlify / Vercel / Cloudflare Pages (parehong `base: './'` ang dahilan).
- Kapag naka-livec na: dun na tayo sa susunod na ROADMAP item — **online
  multiplayer** (kailangan ng backend; handa na ang engines sa lockstep).
