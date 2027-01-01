# DISKARTE — Buhay at Hanapbuhay

A single-player Filipino life & economic simulation set in a fictional, parallel-universe Philippines. You start with **₱5,000**, no family help, and one barangay to build a life in.

> 🎮 **PLAY NOW: <https://mbpony.github.io/diskarte/>** — free hosting via GitHub Pages, works on desktop *and* mobile (touch controls included). Setup guide: [`docs/DEPLOY.md`](docs/DEPLOY.md).

> Start with what you have. Build what comes next.

## Status

**M1.5 — full San Isidro map + transport (GDD §5.3, §11):** all **15 POIs** of the MVP
map (public market, convenience store, commercial strip, rental listings, public park,
tricycle + jeepney terminals), a 2048×1536 world with camera follow, the **San Isidro
Loop jeepney route** (4 boardable stops, ₱12, 20-min rides), **door-to-door tricycles**
(₱15, 5 min), free park benches, and rain during bagyo.

**M1 — San Isidro: COMPLETE (v0.1.0).** One barangay, one complete employment journey,
plus the social and survival texture that makes it a life rather than a spreadsheet:

- **Character creation (GDD §4.1–4.2):** 6 backgrounds, 4 difficulties, randomize button
- **Employment journey (GDD §12.9):** job board → documents → transparent hiring odds →
  shifts → payroll (daily wage / semi-monthly) → promotions
- **Survival loop (GDD §9.6):** hunger/energy/mood, weekly rent + utilities with overdue
  handling, price drift and event-driven price shocks
- **Social slice (GDD §15.1):** favors for all 5 NPCs, recurring fiesta, NPC dialogue
- **Progression (GDD §12.5):** training, education tiers, experience/reputation growth
- **Life Goals (GDD §4.4):** pick one of 5 goals at creation — milestones tracked live
  in the sidebar, "Life Chapter Complete" badge, no rewards beyond it
- **Orientation & pay stubs (GDD §12.4, §12.7, §25.10–11):** attend 1–3 orientation days
  before your first shift; paydays produce a pay stub (gross → security/health/tax → net)
  with every deduction as its own ledger line; daily wages are exempt
- **Work performance (GDD §12.7):** every shift is scored from your condition
  (energy/hunger/mood/discipline) and shown as feedback; promotions require a healthy
  rolling average; discipline rises with shifts and decays on skipped days
- **Day summary (GDD §17.6):** sleeping opens a wrap-up card — earned, spent, net,
  rent-due warning — then the new day begins
- **Phone (GDD §17.3, P key or 📱):** home + 4 apps — Trabaho (browse vacancies),
  Bangko (balances, pay stub, transactions), Mensahe (paydays, documents, overdue
  bills, promotions, events), Kalendaryo (next payday/rent/fiesta). Convenience,
  not a replacement for walking
- **Skippable lore intro (GDD §4.2)** and §17.5 descriptive money errors
  ("Not enough money — need ₱85, have ₱10")
- **Onboarding objectives (GDD §6.3):** the scripted first-hour checklist — eat →
  phone → job board → documents → hired — one at a time, every one skippable,
  collapsing as you outpace it; no fail state
- **Settings & Help (GDD §17.6):** text size (1.25×) and day-summary toggle
  (persisted separately from the save); controls + "how do I earn money?" guide;
  Esc closes the top window (§17.4)
- **Touch input (GDD §17.4):** virtual stick + tap-to-interact on phones — the
  interact button names the nearest building
- **Audio (GDD §16.3 placeholder):** 5 synthesized ambience layers (rooster mornings,
  midday birds + market chatter, rain, night crickets), 12 UI sounds, day/night music
  pads — all original WebAudio, zero asset files, toggle in Settings; licensed in
  [`docs/audio-licenses.md`](docs/audio-licenses.md)
- **Loans interface (GDD §9.9, §9.10 stub):** LoanService with principal, per-period
  rate from credit standing, annuity installments, due-date sweeps, and missed-payment
  consequences — implemented and tested, not yet offered in-game (v0.1 stub honored)
- **Market intel (GDD §9.7):** prices drift every 7th day and each change is logged
  with its cause; the Public Market panel shows the movement feed plus live event
  multipliers (bagyo: food ×1.4)
- **Public market rules (GDD §10.1):** morning-only stock (stalls close at noon),
  and "cheaper in bulk" — ×5 buys at −10% in one transaction/ledger row
- **Application costs (GDD §12.2 step 4):** submitting an application takes 30
  minutes and sometimes a fee (Office Clerk: ₱50) — shown on the job board;
  unqualified applications cost nothing
- **PWA polish:** jeepney app icon + favicon, installable web manifest, OG share
  banner, money-change animations (§17.5), title-screen version, and a service
  worker — fully playable offline after first load (§1 offline rule)
- **Poaching (GDD §12.2 step 11):** hold a job 15+ days with reputation ≥ 45% and a
  competitor may offer your work at +15% — decide within 3 days; orientation waived
- **Rural Bank (GDD §9.5, §9.9):** deposit/withdraw at the teller, ₱2k/₱5k loans with
  weekly installments, credit standing that climbs on-time and drops on missed dues
  (raising future rates), and a moving desk — relocate to Sta. Elena for ₱140/wk rent
- **The Galleria (§17.3 shopping hub):** the mall at the east end of the line —
  4 departments (electronics, fashion, jewelry, groceries), 12 premium goods from
  a ₱30 grocery bundle to a ₱15,000 laptop; purchases drain cash then savings
- **Wardrobe:** wear what you own — hoodie, sneakers, bag, watch, necklace,
  earrings render right on the chibi; ukay-ukay starter fits at the palengke from
  ₱80; sneakers genuinely make you walk faster
- **Simbahan & paaralan:** chapels in both barangays take a daily candle (₱10)
  and prayer — Sunday mass (Day 7, 14, 21…) is the big lift; the barangay
  schools run a ₱1,000 study group and ₱12,000 night school (ALS) so Sta.
  Elena residents can study without crossing the river
- **Bagyo has teeth:** storm days slow soaked walkers −30% and tricycles add a
  ₱10 tag-ulan surcharge (jeepney fares stay fixed); ₱120 payong from any
  sari-sari store — worn on the hand slot, it keeps you dry and fast
- **Sino ka?** pick babae or lalake at creation — both chibis render in-world,
  and legacy saves keep the classic boy
- **Kapitbahay life:** NPCs render as mini chibis with name tags, ambient
  walkers stroll both sidewalks, and dialogue is context-aware — they nag you
  about the payong in rain, notice new jewelry, remind you of due installments,
  offer lugaw when you're hungry, and point to the chapel when your mood dips;
  small talk (once/day per NPC) is +1 mood
- **Phone v2:** a Panahon (weather) app with an EXACT tomorrow forecast —
  day-seeded event rolls made the weather knowable, so the payong decision is
  a nightly diskarte check — and NPC texts: storm warnings from Mang Domeng &
  Aling Rosa, bank installment reminders, and a nightly kapitbahay text
- **Recreation & hobbies:** basketball, volleyball, swimming, tennis, baseball,
  billiards, darts, bowling (learn the pocket line for strikes), badminton
  (smash high, lift low — real rally rules vs Berto), boxing pad work
  (±74ms perfect timing) and **fishing sa bangka** (cast deep for tuna, hook
  the kagat, reel with feel — surges snap greedy lines) across the Sports
  Complex, Rec Hall, barangay courts, the bowling center, the boxing gym and
  the Sta. Elena fish port — hobby levels grow with every session,
  and Lv 3+ players can join Sunday barangay leagues (Day 7, 14, 21…) for real
  prize pots. **The Metropolis** is now on the map: ride the elevated MRT
  (₱35 from San Isidro terminal) into a district of towers — corporate and
  tech careers that pay double, the city market and plaza. Three rail
  systems run through it with visible track (ballast, sleepers, catenary):
  the MRT express, the LRT circulator ring (₱15 hops) and a subway express
  in a tunnel cutaway (₱20) — and every ride is a real cinematic: walk to
  the platform, board through open doors, ride inside the train. The
  **Bituin Commuter** crosses San Isidro ↔ Sta. Elena on an elevated line
  over the paddies (₱40, 18 min, trains running all day), the **Unibersidad
  ng Metropolis** sells short courses that feed the corporate ladder, and
  from the city **the barko and the eroplano cross to Isla Bituin** — a
  resort island with a real ferry bay, an airstrip, visible departures and
  arrivals, a beach guide job and halo-halo at the canteen. And **Hamon
  mode**: six scenario runs with deadlines and star-rated trophies —
  survive on ₱300, speedrun a Vocational diploma, land the corporate job,
  chase ₱30,000 before the month ends. Now with a **Stardew-style farm**:
  plow, plant, water and harvest Filipino staples at the Bukid — bagyo
  nights water your crops for free. The rest of the metropolis/bangka/
  eroplano vision lives in docs/ROADMAP.md.
- **Building interiors (§17.2):** chapels and the Rec Hall are real instances —
  press Pumasok at the door to swap into a zoomed top-down room (pews, flickering
  candles, billiard tables, a dartboard), walk to a prop and press [E] to act,
  exit at the doorstep. Mobile-first UI: compact pill bars, thumb-sized buttons,
  FIT-scaled canvas for PC → phone.
- **Bangka river crossing:** the ilog is now water — cross at the road bridge or
  take the banca from either riverside dock (₱8, 8 min, 5AM–7PM), boatman and
  all; an ambient bangka shuttles the river all day.
- **Playable minigames:** 8-Ball Pool vs Berto — real physics (friction, elastic
  collisions, six pockets), drag-to-aim with power meter, open-table group
  assignment, scratches, the works; ₱50 side bet on the frame. Swimming is a
  rhythm game — tap on the green for perfect strokes. Darts is a real board —
  track the wandering reticle, 3 darts, ring scoring (T20=60, bull=50, 140+
  beats Berto's ₱30). Basketball is a shoot-out — drag to arc real projectiles
  off the rim and backboard, 5 attempts from 3 distances, perfect 5/5 pays ₱50.
  Volleyball is a REAL RALLY vs Berto — move your bumper, time your bump, first
  to 5 (pro-Berto sweeps; shaky-Berto folds). Baseball is batting practice —
  time your swing on 5 pitches, 4+ hits (with homers) wins ₱40. Tennis is a
  FULL MATCH with bounce physics and IN/OUT calls — let a ball that's sailing
  long bounce and the point is yours; first to 4 pays ₱60.
  Online multiplayer is roadmap item #6 (needs a backend; engines are
  deterministic).
- **Career ladders v2:** every promotion now gates on skills (Senior Clerk wants
  Communication 70%, Junior Officer Intelligence 70%, Lead Porter Technical
  65%) — seminars and barangay-school study groups are the ladder, and the job
  panel shows your exact gap (65% → 70%)
- **Persistence (GDD §18):** versioned autosave with schema validation and storage fallback
- **Presentation (GDD §16.1):** day/night ambience, on-duty NPC markers, interaction glow

Quality gates (GDD §25–§27): 213 automated tests including **property tests** (300
seeded random sequences, money-conservation invariants), **save-migration fixtures**
(`tests/fixtures/saves/`), and an **automated run of the Appendix D playtest script**
(create → breakfast → documents → apply → hired → shift → payday → save/reload).
Clock pauses when the tab is hidden (§25.4); layout scales to 360px (§25.14); perf
baseline recorded in [`docs/BASELINE.md`](docs/BASELINE.md). The human think-aloud
sessions (5 players) remain a manual M9 task.

**M1 prototype — core loop playable:**

- Walk the barangay (arrows/WASD), press **E** to interact with 9 POIs
- Buy food and load at the sari-sari store, bakery, karinderya (prices drift weekly)
- Collect documents — clearances, medical, resume (some arrive days later)
- Apply for jobs at the Employment Center: transparent hiring score, rejection reasons
- Work shifts (7 AM–6 PM), daily wages at midnight, semi-monthly paydays on the 15th/30th
- Rent and utilities every week — miss them and they go overdue
- Needs (hunger/energy/mood) decay in real time; sleep at home until 6 AM
- Talk to NPCs (Aling Rosa, Kuya Ben, Ate Liza, Dr. Cruz, Mang Domeng) at their POIs
- Train skills at the Employment Center; 3 equivalency sessions raise your education tier
- Get promoted after 10 worked days (new title, higher pay)
- Working shifts builds experience and reputation, improving future hiring odds
- Barangay events (GDD §15): a recurring fiesta every 10 days, bagyo, brownouts,
  supply delays, small windfalls and neighbor favors — prices react per category
- Favor system (GDD §15.1, complete): each of the 5 NPCs offers a recurring favor —
  errands, item deliveries, and meals — paying reputation (the social hiring lever)
  with per-NPC cooldowns
- Save/load with autosave on sleep, versioned save schema (v1), storage fallback
- Live ledger records every centavo

Full design lives in [`docs/GDD.md`](docs/GDD.md).

## Stack

- **React 18** — UI, panels, menus
- **Phaser 3** — 2D barangay map and movement
- **Vite** — dev server & build
- **TypeScript** (strict) — types across the whole app
- **Zustand** — game state container
- **Zod** — content data contracts
- **Vitest** — tests
- **Tailwind CSS** — styling

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check + production build |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run validate:content` | Validate `src/data/*.json` against Zod schemas |

## Layout

```
src/
  app/          React app entry + composition
  game/         Phaser config, scenes, entities, systems
  core/         Pure domain logic (no React): time, finance, economy,
                inventory, needs, career (+ payroll), documents, npc,
                events, rng, simulation (game master / orchestrator)
  data/         Static content (JSON) + Zod schemas
  state/        Zustand store wiring domain services together
  persistence/  Save/load
  ui/           React components (HUD, panels, interaction modal, canvas host)
  types/        Shared types (money, result)
tests/          Vitest suites
tools/          Content validation
docs/           GDD and design notes
```

## Design rules

- **Money is integer centavos.** Never use `number` for money — use `Centavos`.
- **Domain logic lives in `src/core`**, never in React components or Phaser scenes.
- **All money movement goes through `TransactionService`** and is recorded in the `Ledger`.
- **Content changes are data, not code** — edit `src/data/*.json`, then run `npm run validate:content`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). By contributing you agree to the [Contributor Covenant](https://www.contributor-covenant.org/).

## License

[MIT](LICENSE).
