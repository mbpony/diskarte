# Release & Deploy Checklist

Everything through v0.3.0 is verified; re-run the fast gates before each public push.

## 1. Pre-push gates (local)

```bash
cd diskarte
npm run typecheck && npm test && npm run lint && npm run validate:content
npm run build          # note the gzip size — §27 budget is 1.5 MB
npm run preview        # http://localhost:4173 — click through: title → create → breakfast → save
```

## 2. Push to GitHub

```bash
git remote add origin https://github.com/<you>/diskarte.git
git push -u origin main --tags
```

## 3. GitHub Pages (recommended — workflow is in-repo)

1. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. The `deploy.yml` workflow runs on push: checkout → Node 20 → npm ci → typecheck →
   tests → validate:content → build → deploy
3. Live at `https://<you>.github.io/diskarte/` in ~2 minutes (Actions tab shows the run)

## 4. Alternative hosts (see DEPLOY.md)

| Host | Steps |
| --- | --- |
| Netlify Drop | `npm run build`, drag `dist/` onto app.netlify.com/drop |
| Cloudflare Pages | Connect repo, Vite preset, build `npm run build`, output `dist` |
| Vercel | Import repo — auto-detects Vite |

## 5. Post-deploy smoke test (GDD §26 manual pass)

- [ ] Game loads; title screen shows the key art and the version stamp
- [ ] Create a character → lore intro → buy + eat pandesal → objective advances
- [ ] Open the phone (P / 📱) → all 4 apps render
- [ ] Employment Center → apply to Retail (free, 30 min) → hired → orientation → one shift
- [ ] Sleep → day summary card → rent warning on day 6
- [ ] Refresh the page → save restored (version toast)
- [ ] Phone: share the link to yourself — the OG banner renders in the chat app
- [ ] Airplane mode + reload → the game still boots (service worker offline cache)

## 6. Release tagging

```bash
npm version patch   # or minor
git push origin main --tags
```

## Known accepted divergences (decision log)

- **Rent cadence:** the GDD §9.6 table lists ₱3,500/mo rent + ₱600/mo utilities on
  fixed dates; the shipped MVP uses weekly ₱180 + ₱65 charges (§7.4 cadence) so a
  Day-5 rent wall can't softlock a Day-1 arrival before the first paycheck. The
  §9.6 "Experienced worker" ₱2,000/mo family support ships exactly as specced
  (via the background's `extraExpense`, persisted in saves).
- **Interview:** §17.6's "Interview" screen is represented by the transparent odds
  breakdown + rejection reasons (§12.9's step 5–6 wording); no separate screen.
- **Loans:** activated in v0.4 at the Rural Bank (§9.9 fully in-game: ₱2k/₱5k
  products, weekly installments, credit standing). The v0.1 stub note is history.
