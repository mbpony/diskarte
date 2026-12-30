# Putting Diskarte online (free hosting)

The game is a **static site** (`npm run build` → `dist/`), so every major free
host works. Pick one:

## Option A — GitHub Pages (recommended if you're already pushing here)

1. Push `main` to `github.com/<you>/diskarte` (the deploy workflow is already in
   `.github/workflows/deploy.yml`).
2. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` now builds, tests, and deploys to
   `https://<you>.github.io/diskarte/`.
4. If the page is blank, confirm the source is "GitHub Actions" (not a branch) —
   the build uses a relative base (`./`), so no path config is needed.

## Option B — Netlify (drag & drop, no terminal)

1. `npm run build`
2. Go to app.netlify.com/drop and drag the `dist` folder in.
3. You get a free `*.netlify.app` URL instantly. Free tier includes HTTPS.

## Option C — Cloudflare Pages

1. Push to GitHub, then dash.cloudflare.com → Workers & Pages → Create →
   Pages → Connect to Git → pick the repo.
2. Framework preset: **Vite** · Build command: `npm run build` ·
   Output directory: `dist`.
3. Free `*.pages.dev` URL with HTTPS.

## Option D — Vercel

1. Push to GitHub, then vercel.com → Add New → Project → import the repo.
2. Vercel auto-detects Vite. Deploy. Free `*.vercel.app` URL.

## Local check of the production build

```bash
npm run build && npm run preview   # http://localhost:4173
```

The in-app preview sandbox in this workspace cannot reach external hosts, so the
real deployment happens after the repo is pushed (or via Netlify Drop with the
`dist` folder).
