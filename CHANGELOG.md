# Changelog

All notable changes to **DISKARTE** are documented here.

## Unreleased

### Added
- **Suki at Pasalubong (friendship → economy interconnects):** reaching
  60 friendship points with a neighbor makes you a **suki** at their
  workplace — a real −10% discount on both single and bulk purchases
  (cash deltas, labeled in the receipt and shown in the Kaibigan card).
  Close friends also send **pasalubong feeds overnight** (one pack each,
  every 4 days, deterministic) that go straight to the bakuran: ani →
  regalo → suki/pasalubong → bakuran → itlog/baboy → palengke. The HUD
  now shows total friendship points + suki count. Pure engine:
  src/game/suki.ts, derived from the existing friendships save (no new
  save field, legacy saves unaffected).
- **Kaibigan — NPC friendship + gifting (Stardew social layer):** every
  one of the 9 NPCs now has a friendship meter (0–100). Gift items from
  your backpack — each NPC loves particular harvest produce (💛 +8),
  other ani +5, food +3, anything else +1; one gift per NPC per day.
  Kamustahan (small talk) feeds the same meter (+1). Tiers: Kakilala →
  Kaibigan (30) → Malapit na Kaibigan (60) → Ka-pamilya (100), and each
  new tier pays a one-time regalo back (₱100/₱250/₱500 + mood) — the
  barangay takes care of its own. Parchment-styled gift picker under
  the NPC's dialogue with loved-item highlighting, progress bar and
  next-tier countdown. Friendships persist in the save. Pure engine:
  src/game/friends.ts.
- **Bakuran (backyard animals):** manok (up to 4, ₱80) lay eggs daily when
  fed; baboy (up to 2, ₱350) grow for six fed days and are then sent to
  the bilihan for ₱550. Feeding prefers commercial feeds (₱15, sari-sari
  or bulk at the palengke) and falls back to harvest produce — the farm
  feeds the farm. Unfed animals produce nothing but never die. Eggs
  (hunger 8) ride the palengke one-tap sale. A fenced pen with manok and
  baboy sprites renders east of the bukid. Pure engine: src/game/bakuran.ts.
- **Luto ng Araw (karinderya order board):** two day-seeded rotating
  orders demanding 2–4 harvest produce at a +50% premium over palengke
  price, plus a mood +6 tip — claimable once each at either karinderya.
  Done-flags persist in the save; the board is identical across reloads
  (deterministic per day). Pure engine: src/game/orders.ts.
- **Pixel-parchment art direction (r42):** the whole shell now speaks the
  game's pixel language — cream parchment panels with chunky brown borders
  and hard drop shadows, Pixelify Sans everywhere, warm dotted page
  background. New floating HUD over the scene: status card (name, clock,
  job line, Food/Energy/Mood bars, overdue/event chips) and the money card
  (big ₱ cash, "in the bank", ⏸/1×/2×/4× speed buttons) — matching the
  reference layout. The always-on side column is gone; a right-edge rail
  (🎒 Bag · 👕 Outfit · 📱 Phone · ⭐ Goals · 📋 Menu) opens parchment
  dialogs instead — Menu carries Settings/Help/Save, the Ledger, the pay
  stub and the new **Mapa ng Barangay**.
- **Three barangays, properly arranged (r42):** the 51 barangay-scene POIs
  are no longer one long row of everything — they live in three named
  zones with disjoint map bands: **San Isidro** (26 — poblacion: homes,
  market row, civic cluster around the plaza, terminals), **Bagong Silang**
  (10 — uptown: park, courts, boxing/bowling, highway services, new
  jeepney terminal + Bagong Silang Loop route) and **Sta. Elena** (15 —
  across the river: se_* cluster + Galleria). Wooden welcome arches mark
  each boundary; crossing one fires a welcome toast and updates the map
  pin (store `barangay`, saved with the game). `brgy` is now part of the
  POI schema; src/game/brgy.ts holds the pure zone definitions.
- **16 new 16-bit building sprites** generated as two magenta-keyed sheets
  and blob-sliced: rentals, sari-sari, bakery, chapel, school, public
  market, karinderya, bank, barangay hall, police, botika, convenience,
  mall, gas station, court, plaza — plus sliced props (palm, banana,
  bush, street lamp, waiting shed) scattered across all three zones.
  POI name labels became brown parchment pills; fallback POIs draw a
  generic pixel storefront (roof, door, windows) so nothing is ever a
  blank box.
- **Bukid (farm) — the Stardew/Harvest-Moon core:** 8 tillable plots at the
  new Bukid ng Pamilya (south fields, west of the river). Plow → plant →
  water → sleep → harvest: kangkong (2d, ₱20), sitaw (3d, ₱38), kamote
  (4d, ₱58), kamatis (5d, ₱90), mais (6d, ₱130). Seeds from the sari-sari
  or bulk ≥5 at the palengke mornings; harvest is edible (hunger!) or sold
  in one tap at the public market. **Bagyo nights water every plot for
  free** (interconnects with the weather engine; the farm modal shows
  tomorrow's PAGASA-style forecast). Plots render live on the map (soil,
  sprouts, ripe plants per-crop colored); day/night + rain atmosphere
  layer over the whole barangay; grass tufts across the south fields.
  Pure engine: src/game/farming.ts. Saves persist farm state.
- **GitHub Pages hosting guide** (docs/DEPLOY.md): the repo ships
  Pages-ready — relative Vite `base`, relative Phaser asset base, CI +
  auto-deploy workflows; the guide covers the mobile-friendly push + the
  one-time "Source: GitHub Actions" toggle.
- **Hamon mode (challenge/scenario):** six self-contained scenario runs —
  Bara-Bara Survival (₱300 → ₱5,000 in 14 days), Ipon Challenge (₱2,000 →
  ₱20,000 in 30), Kolehiyo Speedrun (Vocational tier in 18), Corporate Dream
  (land an ₱800/day Torre job in 25), Athlete ng Bayan (Hobby Lv 3 in 21)
  and Bituin Bet (₱30,000 in 30). Every run forces a standard start (fair
  comparison), may override starting cash, and shows a live HUD banner
  (trophy, goal progress, deadline clock that turns red inside 3 days).
  Finish fast for ⭐⭐⭐ (≤60% of the deadline), ⭐⭐ (≤85%), ⭐ any finish;
  trophies persist in the save. Scored by a pure engine
  (src/game/challenges.ts) from a sim snapshot (money/education/job pay/
  best hobby level); evaluated every day you sleep. The 🏆 Hamon app in the
  phone lists, starts and abandons runs.
- **Bituin Commuter + the city university (metro v3):** an elevated commuter
  rail now crosses the whole barangay map — visible deck, twin ballasted
  tracks, catenary, a girder bridge over the river, and station platforms
  with stairs at San Isidro and Sta. Elena. Two 3-car green trains (PNR
  homage) shuttle the line nonstop (dwell with swapping passengers → run →
  reverse), and boarding one is a real cinematic: you ride INSIDE the train
  along the north corridor, over paddies and river, and step out at the
  other station (₱40, 18 min — beats the 25-min jeepney, 5AM–10PM).
  **Unibersidad ng Metropolis** opens at Tala East: a City University short
  course (₱120, +8% intelligence, education progress) — the trained path to
  the corporate ladder. 67→70 POIs, 9 trainings.
- **Isla Bituin + inter-island travel (barko at eroplano):** the fourth
  district — a fishing-and-tourism island reached only through the
  Metropolis. The **barko** (₱150, 45 min, 5AM–9PM) and the **eroplano**
  (₱800, 25 min, 6AM–20h) run on scheduled departures (pure terminal clock:
  "next departure 9:30 AM") from the new Dakit ng Metropolis ferry terminal
  (with a real bay + pier on the map) and the Paliparan ng Metropolis (with
  a runway). Every crossing is a full cinematic: walk to the terminal →
  board → the vehicle visibly departs (ferry pulls out with wake / plane
  rolls and lifts) → district fade → the vehicle visibly ARRIVES at the
  island (docks at the pier / lands on the airstrip) → step out. The island:
  Bituin Cove Resort (Beach Guide ₱700/day, communication ladder to Guest
  Services Lead, Ms. Dalena), Beach Canteen (halo-halo, inihaw na isda),
  Purok ng Mangingisda (dried mangoes, capiz souvenirs) and the Parola
  (rest spot — the whole strait glitters). 59→67 POIs, 7 jobs, 9 NPCs.
- **Rail quality pass — visible tracks + the LRT + the subway (metro v2):**
  every line now shows its track: ballast bed, wooden sleepers, twin rails,
  catenary poles with cross beams and wire, deck shadows on the city. The
  **LRT circulator** (green, 2-car trains) loops the district on an elevated
  ring — Pamilihang Metro → Tala Tech → Torre Apostol (₱15, 8 min hop, next
  stop logic). The **subway express** runs in a visible tunnel cutaway under
  the avenue (blue 4-car trains, lit windows, stair shafts; ₱20, 10 min,
  5AM–11PM) connecting Central and Tala East entrances. All rides play a real
  **boarding cinematic**: the chibi walks to the platform, climbs/descends
  the stairs, boards through open doors, rides INSIDE the train while the
  camera chases, then steps out at the destination (MRT arrival also walks
  down to street level). MRT departure/arrival uses camera fades for the
  district hand-off. 54→59 POIs.
- **The Metropolis + MRT (rail v1):** a third district — MetroScene with a
  grid of towers and an elevated rail line. Two trains shuttle endlessly
  between MRT Central and Tala East (dwell with open doors + swapping
  passengers → smoothstep run → reverse), driver and passenger heads
  visible per car. Ride the MRT from the new San Isidro terminal (₱35,
  14 min, 5AM–10PM) into the city: Torre Apostol (Corporate Staff ₱900/day,
  Vocational + NBI gate, intelligence ladder to Team Lead), Tala Tech Park
  (Tech Support Engineer ₱750/day, technical ladder to Systems Admin),
  Pamilihang Metro (lugawan vendor) and Plaza ng Metropolis. Metro
  employers text and gossip like everyone else. 47→54 POIs, 6 jobs.
- **Bowling center (🎳):** a real 2D pin deck — 10 pins in a triangle, a
  hooking pocket line you can learn (aim off-center with spin → STRIKE),
  pin-on-pin hops, gutters, 3 frames × 2 rolls with strike/spare bonuses
  (+10/+5). ₱80 lane fee; 42+ pins in a game wins the ₱50 lane pot.
- **Badminton court (🏸):** shuttlecock physics with exponential drag, a
  chest-height rule — meet the shuttle high for a SMASH (fast, can clip the
  net) or let it drop for a safe lofty LIFT; real rally rules (in-bounds drop
  = that side loses, sail past the baseline = last hitter loses). Berto
  covers, whiffs on smashes by skill tier, and smashes back. First to 5 wins
  ₱45 (₱25 court fee).
- **Boxing gym (🥊):** pad work — L/R combos scroll to the hit line, tap the
  matching side: ±74ms = PERFECT, ±158ms = good, sleep on it = miss. 16 pads,
  12+ perfect takes the ₱35 pot (₱50 session).
- **Three new POIs + sprites:** bowling center, covered badminton court, and
  the boxing gym on the map (47 POIs, 12 recreation activities).
- **Fishing sa bangka (🎣, maritime v2):** rent a bangka at the Sta. Elena
  fish port (₱30 bait & boat) and fish the deep — cast-power meter (far casts
  reach tuna country), the kagat window shrinks for strong fish, and the reel
  is a real fight: HOLD pulls, but every fish SURGES ("HUMUHUGOT!") and pure
  greed snaps the lanya. 7 species from lumang sapatos (₱5) to tuna (₱120),
  3 casts per trip, the haul sells as prize income. Probed curve: fast hands
  + early release land 3/3 (₱124 avg), beginners take hipon/tilapia (₱71).- **Second barangay — Sta. Elena:** countryside crossing (rice paddies, river,
  wooden bridge), 11 new POIs, 7 new sprites (market stalls, plaza, fish port,
  rice mill, fruit stand, nipa hut, carabao), and route 2 "San Isidro – Sta.
  Elena Line" (₱18, 25 min). Tricycles refuse cross-district hops.
- **Fish Port Helper job** (Mang Berto, ₱520/day): shifts gate on standing at the
  port — the daily jeepney commute becomes a real tradeoff.
- **Sta. Elena goods:** dried fish, squid, kakanin, lanzones, santol, sinigang.
- **Rural Bank (§9.5/§9.9):** cash↔bank transfers (zero-delta ledger rows,
  day-summary neutral), ₱2k/₱5k loans with weekly installments, credit standing
  0–100 climbing on-time and dropping on misses (rates follow standing), full
  save persistence — the §9.10 stub is now a door.
- **Relocation:** move to the Sta. Elena boarding house (₱500 fee, ₱140/wk rent)
  or back to San Isidro (₱180/wk); rent persists in saves; sleep works at both.
- **The Galleria mall (§17.3):** a real store hub — 4 departments, 12 premium
  goods (smartphone ₱5k, laptop ₱15k, sneakers, leather bag, watch, gold
  necklace, groceries), served by the Sta. Elena line; cash-first-then-bank
  purchases; luxuries are mood mechanics.
- **Wardrobe:** equip what you own at either boarding house (aparador by the
  door) — hoodies, sneakers, bags, watches, necklaces and earrings paint right
  onto the chibi with per-item tints and flip-aware positioning; one item per
  slot (auto-swap), full save persistence with forged-equipment protection;
  ukay-ukay starter fits (₱80/₱120) at the palengke; fresh sneakers add +10
  walk speed.
- **Chapel rituals (§15):** one candle (₱10, mood +8) and one prayer (free,
  mood +4) per day at either chapel; Sunday mass (Day 7, 14, 21…) gives mood
  +15 and counts as the day's prayer — ritual, not a mood farm; chapelInfo()
  drives today's buttons.
- **Barangay schools:** the school buildings are real venues now — Study group
  (₱1,000, intelligence +0.05) and Night school (ALS ₱12,000, equivalency
  progress) at BOTH San Isidro Elementary and Sta. Elena Elementary; the
  employment center keeps its premium courses (equivalency ₱20,000) — the
  local school is the cheaper, longer route.
- **Weather bites (§12.4 events):** evt_bagyo days now carry real costs —
  soaked walking −30% speed unless the payong is equipped (new 'hand' wardrobe
  slot, canopy renders over the chibi), and tricycles charge a ₱10 tag-ulan
  surcharge while jeepney fares stay fixed. Payong ₱120 at every sari-sari +
  convenience store. Bringing the umbrella is now a daily diskarte check.
- **Gender selection (§4.2):** 'Sino ikaw?' — babae or lalake, both as matching
  chibi sprites rendered in-world (wardrobe overlays auto-fit the chosen body);
  legacy saves keep the original boy. characterTextureFor() is a pure, tested
  mapping.
- **Career ladders v2 (§12.7):** promotions gate on SKILLS now — Senior Clerk
  ≥70% Communication, Stall Lead ≥60% Communication, Junior Officer ≥70%
  Intelligence, Lead Porter ≥65% Technical. acceptPromotion errors carry the
  exact gap ('Communication 65% → 70%. Train up.'), the job panel shows the
  ladder hint, and seminars + barangay-school study groups are the way up.
- **Kapitbahay life (§15.2):** NPCs are mini chibi sprites with name tags, 4
  ambient walkers stroll both sidewalks, and gossipLine() makes dialogue
  context-aware (rain-without-payong nag, jewelry compliments, installment
  reminders ≤3 days, hungry lugaw, low-mood chapel nudge) — pure and tested;
  smallTalk() adds once-a-day chats per NPC (+1 mood, 5 min) with a Kamustahin
  button in the POI dialog; every NPC now has 4+ lines.
- **Phone v2 (§17.3):** new Panahon app — today's storm status + EXACT
  tomorrow forecast. Engine refactor: event rolls are now day-seeded pure
  functions of (seed, day), so forecast() and rollForDay() always agree (the
  fiesta is knowable days ahead; forecast() provably never mutates). Texts:
  storm warnings from Domeng & Rosa, Rural Bank installment reminders (due
  ≤3 days), and a nightly kapitbahay text with a deterministic sender
  rotation — capped at 30, rendered above system notices in Mensahe.
- **Recreation & hobbies v1:** 10 sports (basketball, volleyball, swimming,
  tennis, baseball, billiards, darts, bowling, badminton, boxing) at the new San Isidro Sports Complex +
  Barangay Rec Hall + both barangay courts (kind 'recreation', 2 new sprites,
  42 POIs). Sessions cost time/energy/hunger (+ venue fees) and grow hobby
  XP (Lv 1–5, mood bonus per level). Sunday barangay leagues: Lv 3+ players
  enter day-seeded tournaments (deterministic per Sunday) for ₱300–₱800
  prize pots credited as kind-'prize' income (counts as earned). hobby XP
  persists in saves. docs/ROADMAP.md records the metropolis/MRT/bangka/
  eroplano/challenge vision, unti-unti style.
- **Animation polish:** ambient strollers now walk-bob (yoyo hop) while
  patrolling — no more sliding sprites.
- **Building interiors (§17.2 instances):** the chapel doors (both barangays)
  and the Rec Hall now open into dedicated room scenes — InteriorScene renders
  a zoomed top-down room (checkered warm floor, wall band, lamp pools,
  vignette) with procedural props: pews, altar + cross, FLICKERING candle
  stands, two billiard tables with pockets and balls, a dartboard, rugs,
  plants. Enter via the Pumasok button at the POI dialog; walk near a prop and
  press [E] (or tap the mobile button) to act — the same tested sim methods
  run inside; the door (or Lumabas button) drops you at the doorstep via
  pendingTeleport. Config-driven (src/game/interiors.ts) so future venues
  (mall, school, homes) plug in without new scene code.
- **UI/device polish:** FIT-scaled canvas with max-height clamp for laptops;
  compact App paddings and TopBar; modal sized to min(94vw, 32rem) with
  dvh-height; thumb-sized ActionButtons with press feedback; InteriorOverlay
  room bar (name + [E] hint + Lumabas); TouchControls interact button is
  interior-aware (shows the nearby prop label); global tap-highlight removal,
  slim scrollbars, amber focus rings.
- **Bangka river crossing:** poi_dock_west/east plank piers on the Ilog banks;
  the river band is now solid water EXCEPT the road bridge gap — walk the bridge
  or ride the banca (₱8, 8 min, 5AM–7PM, schedule enforced). Banca sprite with
  boatman at the stern; an ambient bangka shuttles the river continuously;
  TransportSection gains a Bangka card at both docks.
- **PLAYABLE MINIGAMES (§16):** 8-Ball Pool vs Berto — pure deterministic engine
  (src/game/minigames/billiards.ts: felt friction, elastic ball collisions, 6
  pockets, ghost-ball AI with bounded error), canvas UI with drag-to-aim +
  power meter + numbered balls/stripes; open-table rules, scratch respot,
  8-ball win/lose logic; ₱50 side bet settles as prize income. Swimming:
  rhythm strokes (tap/Space in the green zone, 8 strokes, tiered mood bonus).
  Sessions consume the activity fee/time/energy on entry. ROADMAP #6 records
  the online-multiplayer requirement (backend needed; engine is lockstep-ready).
- **MORE PLAYABLE (§16 continues):** Darts — the REAL board: 20 segments in
  standard clockwise order (20 top, 6 right, 3 bottom, 11 left), bull 50 /
  25-ring, triple & double rings; a Lissajous reticle wanders and you tap to
  throw with ±6px hand wobble; 3 darts, 140+ beats Berto for ₱30. Basketball
  shoot-out — drag-to-arc projectiles with gravity, TWO rim-edge colliders and
  a bankable backboard, swish detection; 5 attempts cycling Close/Mid/3pt;
  perfect 5/5 wins ₱50 from the tambayan, 3+ = mood. Geometry proven in tests:
  scoring windows exist for close, 3pt (steeper lobs), and swish corridors.
- **THE ARCADE IS COMPLETE (§16):** Volleyball — a real RALLY engine: side-view
  court with net-kill physics (steep shots into the fabric die on your side),
  pointer-driven bumper with human-like chase speed, Berto as receiver with
  error-scattered in-bounds aim; first to 5, ₱40 pot; difficulty curve PROVEN
  in tests (pro-Berto 0.05 sweeps 5–0, mid-Berto goes 4–5, shaky 0.95 folds
  5–0). Baseball — batting engine with deterministic pitches (speed/height/
  curve vary per roll), timing-based contact on the golden band, distance
  tiers → homerun/hit/flyout/groundout with a fielding roll; 5 pitches,
  4+ hits = ₱40 pot. Both consume their activity session on entry.
- **TENNIS — the last sport joins the arcade (§16):** full match engine with
  BOUNCE physics (balls bounce at 56%, bounces reset at the net) and IN/OUT
  calls — the judgment skill: a ball landing beyond the baseline is OUT and
  the point is yours IF you let it bounce (hit it back and the rally lives);
  Berto wrong-foots you (aims the farthest corner) and his error level decides
  how often he sails long. TWO ENGINE BUGS fixed during tuning: serves
  originally landed on the SERVER'S own side (instant double-bounce fault =
  free points), and Berto had no winning path at all. Difficulty curve PROVEN
  over 5-match series at human-like 160 px/s chase: pro-Berto 1.4–3.8 (W1/5),
  mid-Berto 3.0–3.2 coin flip, shaky-Berto 4.0–2.0 (W5/5). First to 4 → ₱60
  pot; TennisGame canvas with baselines, bounce puffs, racket arcs.
- **World & physics polish:** 13 establishments added (chapel, plaza, school,
  botika, bank, police, fire, post office, gas, water, vulcanizing, court,
  lavanderia), 2560-wide map, normalized diagonals, velocity smoothing, drivers +
  passengers + exhaust puffs on all traffic, sedans and trucks cruising.

## v0.3.0 — Windows open (2026-12-31)

### Added
- **Audio (§16.3 placeholder):** runtime-synthesized WebAudio — 5 ambience layers
  (rooster mornings, birds + market chatter, rain during bagyo, night crickets),
  12 UI sounds, day/night music pads; Sound toggle in Settings; zero asset files
  (license: `docs/audio-licenses.md`).
- **Loans interface (§9.9, §9.10 stub):** LoanService with credit standing → rates,
  annuity installments, due-date sweeps, missed-payment consequences — implemented
  and tested, not yet offered in-game, save schema untouched (stub honored).
- **Market intel (§9.7):** weekly drift wired (was dead code — fixed) with a
  persisted cause log; Public Market panel shows movements + live event multipliers.
- **Poaching (§12.2 step 11):** 15+ days held + reputation ≥ 45% → a competitor may
  offer your role at +15%; 3-day decision window, orientation waived on accept;
  raises stack with promotions for daily and monthly salaries.
- **Touch input (§17.4):** virtual stick + tap-to-interact + named companion button
  on coarse-pointer devices.
- **Public market rules (§10.1):** morning-only stock (stalls close at noon) and
  bulk pricing — ×5 buys at −10% in a single transaction/ledger row.
- **PWA & share polish:** generated jeepney icon/favicon + installable manifest +
  OG banner, offline service worker (§1 offline rule), §17.5 money-change
  animations, title-screen version stamp, key-art title backdrop.
- **Application costs (§12.2 step 4):** applications take 30 minutes and sometimes
  a fee (clerk ₱50, data-driven); unqualified applications cost nothing; fees are
  lost on odds-rejections (pressure to train first). RELEASE-CHECKLIST.md added,
  including the rent-cadence decision log.

### Fixed
- README bullets that a patch batch silently dropped (touch, audio, goals round).

## v0.2.0 — San Isidro, whole (2026-12-31)

Everything since v0.1.0, keeping the §25–§27 gates green throughout (162 tests at release).

### Added
- **San Isidro map & transport (§5.3, §11):** 2048×1536 world, 15 POIs, camera follow,
  jeepney San Isidro Loop (₱12, 20 min) + door-to-door tricycles (₱15, 5 min), park benches.
- **QA hardening (§25–§27):** property tests (300 seeded runs), save-migration fixtures,
  visibility-pause (§25.4), Scale.FIT + 360px-responsive layout (§25.14), perf baseline.
- **Life Goals (§4.4):** 5 goals × 3 milestones, live sidebar tracking, Life Chapter
  Complete badge; picked at character creation; persists in saves.
- **Orientation (§12.4):** 1–3 day unpaid orientation blocks gate the first shift.
- **Pay stubs (§12.7):** gross → security/health/withholding lines → net; daily wages
  exempt; deductions debit the bank; stubs persist.
- **Work performance (§12.7):** every shift scored from condition (energy/hunger/mood/
  discipline), promotions gated by rolling average, discipline decays on skipped days.
- **Day summary (§17.6):** earned/spent/net wrap-up card on sleep, rent-due warning.
- **Smartphone (§17.3):** home + 4 apps — Trabaho, Bangko, Mensahe (notification feed),
  Kalendaryo; P key / HUD button; messages for paydays, documents, overdue bills,
  promotions, events.
- **Lore intro (§4.2):** skippable ~20-second welcome.
- **Descriptive errors (§17.5):** "Not enough money — need ₱85, have ₱10."
- **Onboarding (§6.3):** scripted objectives (eat → phone → board → documents → hired),
  one at a time, every one skippable, checklist collapses when you outpace it.
- **Settings & Help (§17.6):** text size 1.25×, day-summary toggle (persisted outside
  the save); controls + earning guide; **Esc** closes the top window (§17.4).
- **Touch input (§17.4):** virtual stick + tap-to-interact on coarse-pointer devices.
- **Deploy:** relative base, GitHub Pages workflow, DEPLOY.md (Pages/Netlify/CF/Vercel).

### Fixed
- `Wallet.debit` ignored its source account — withheld amounts now debit the bank.
- Payroll clears worked days before end-of-day reads — `daysEmployed` counter un-broken.
- Day summary now settles after payroll/bills so midnight wages count for that day.

## v0.1.0 — M1: San Isidro (2026-12-30)

First playable milestone: character creation (6 backgrounds × 4 difficulties), the
complete employment journey (§12.9), survival loop (§9.6), favors for all 5 NPCs,
events, training/education, versioned saves, day/night ambience. 105 tests.
