# DISKARTE — Roadmap

Vision notes from the designer (round 23+), to be delivered **unti-unti** (step by step).

## Done (v0.4 line)
- **r42: pixel-parchment UI + three barangays** — floating HUD cards, right
  rail, cream panels/_pixel font; POIs re-arranged into San Isidro / Bagong
  Silang / Sta. Elena with welcome arches, boundary toasts, Bagong Silang
  Loop jeepney route and the Mapa ng Barangay; 16 blob-sliced pixel sprites.
- Sta. Elena district + jeepney line, Rural Bank (§9.5/§9.9), relocation (§5.3)
- Galleria mall + wardrobe + chapel/school venues + bagyo with teeth
- Career ladders v2 (skill-gated), gender selection, kapitbahay life, phone v2 (forecast + texts)
- **Recreation & hobbies v1**: basketball, volleyball, swimming, tennis, baseball, billiards,
  darts — Sunday barangay leagues with prize pots (Sports Complex + Rec Hall + both courts)

## Next steps (in order)
1. **Bangka/ferry** — river crossing as a cheap scenic alternative to the bridge line;
   later bancas to neighboring islets. Boats are the first step toward inter-island travel.
2. **Inter-island travel** — barko (ferry to Cebu-like hub) then eroplano (airport),
   each with fare/time/needs costs and destination content.
3. **Animation bar (standing quality bar)** — every vehicle keeps a driver AND visible
   passengers; walkers bob while moving (done for strollers); ride cinematics stay
   "inside the vehicle".
4. **Metropolis — "Maynila-like" capital district** (big map expansion) —
   **STEP 1 SHIPPED (round 37):** MetroScene district + elevated MRT with two
   animated trains (dwell/run cycles, boarding passengers, driver), San
   Isidro terminal + MRT Central + Tala East stations, ₱35 fare inter-district
   rides, Torre Apostol + Tala Tech Park careers (₱900/₱750, skill-gated),
   Pamilihang Metro, Plaza ng Metropolis.
   **STEP 2 SHIPPED (round 38):** visible track everywhere (ballast, sleepers,
   catenary, deck shadows), the LRT circulator ring (3 stops, ₱15 hops), the
   subway express in a tunnel cutaway (₱20, Central↔Tala East), and real
   boarding cinematics on every ride (walk → stairs → doors → inside the
   train → step out).
   **STEP 3 SHIPPED (round 39):** inter-island travel — Isla Bituin district
   reachable by barko (₱150, scheduled ferry, visible bay/pier departures)
   and eroplano (₱800, runway takeoffs/landings), resort job + vendors,
   lighthouse rest spot.
   **STEP 4 SHIPPED (round 40):** the Bituin Commuter — an elevated, fully
   visible rail line through Sta. Elena (₱40, 18 min, ambient trains all
   day, boarding cinematics) + the Unibersidad ng Metropolis (short courses
   feeding the corporate ladder). Still open:
   - denser city content: more offices (M3 careers), big malls
   - denser city content: corporate offices (M3 careers), universities, big malls
5. **Recreation v2** — more playable minigames on the established pattern
   (darts aim game, basketball shoot-out, volleyball rally); badminton/chess/boxing
6. **ONLINE MULTIPLAYER (needs a backend)** — the designer wants real online play
   (8-ball with friends etc.). Our stack is a static PWA with no server, so this
   needs: a websocket/relay service (e.g. Cloudflare Durable Objects / Supabase
   Realtime), room codes, and authority or lockstep netcode for the pool engine
   (the pure engine in src/game/minigames/billiards.ts is already deterministic —
   a lockstep implementation is feasible). Until then: AI opponents (Berto).
6. **Challenge/scenario system** — **SHIPPED (round 41, Hamon mode):** six
   scenario runs with day deadlines, forced fair starts, live HUD progress
   banner and star-rated trophies persisted in the save (pure scoring engine
   in src/game/challenges.ts). Still open: per-task micro-challenges (quota
   shifts, rush orders) as a later garnish.
7. **Stardew/Harvest-Moon direction** — **CORE + BAKURAN SHIPPED (rounds
   42–43, Bukid + manok/baboy + Luto ng Araw):** farming loop, weather
   interconnect (bagyo = free watering), farm-to-palengke economy,
   karinderya order board (+50% premium), day/night + rain atmosphere,
   bakuran (manok/baboy), and **NPC friendship gifting (round 44)** —
   loved-produce gifts, tiers with cash regalos, small talk feeds the
   meter. Still open: crop seasons, friendship-gated recipes/prices,
   and more barangay maps.
   farming loop (plow/plant/water/harvest), weather interconnect (bagyo =
   free watering), farm-to-palengke economy, day/night + rain atmosphere,
   live plot rendering. Still open in this direction: crop seasons, farm
   animals (manok/baboy), NPC gifting with produce, karinderya order board
   (buy local harvests), and spreading establishments across MORE barangay
   maps connected by the road pass (user ask: no one-strip clustering).

## Constraints that carry forward
- All vehicles: driver + passengers visible, reasonable motion (no sliding).
- Economy: integer centavos, ledger conservation invariants, day-summary rules.
- Tests/tsc/lint/build green each round; commit; present.
