# DISKARTE — Game Design Document v2.0

**Working title:** DISKARTE
**Subtitle (store / SEO):** *Buhay at Hanapbuhay* — "Life and Livelihood"
**Tagline:** Start with what you have. Build what comes next.
**Document version:** 2.0 (perfected revision of v1.1)
**Product stage:** Pre-production / MVP specification
**Platform:** Web browser (desktop first, mobile responsive)
**Mode:** Single-player (offline-safe)
**Future direction:** Online multiplayer (post-v1.0)
**Setting:** A fictional parallel-universe Philippines
**Repo:** `diskarte` (public) — see Section 20 for bootstrap

---

## 0. Document Control

### 0.1 Changelog — v1.1 → v2.0

| Area | What changed in v2.0 |
|---|---|
| Title | **DISKARTE confirmed as lead title** (user decision). Added subtitle + SEO/domain strategy to solve the "common word" search problem (§32). |
| Foundation | Section 20 expanded from spec to **executable foundation**: GitHub repo setup, branching, CI/CD, issue/PR templates, deployment, team cadence, Definition of Ready/Done, troubleshooting. The scaffold in this repo implements it. |
| Economy | Added **rent, utilities, and a worked Day-1 budget** so the ₱5,000 start is provably survivable (§9, §23). Added item catalog with centavo prices (§10). |
| Career | Added **3 fully-specified MVP jobs** with pay, hours, and promotion paths (§12) + a worked hiring-odds example. |
| Loops | Added **Life Goals** system (player-defined win conditions) and a **minute-by-minute onboarding script** (§4, §6). |
| Needs | Added numeric decay/restore rates so designers and engineers share one tuning sheet (§8). |
| World | Added **map spec** (tile size, POI coordinates concept, jeepney route stops) (§5, §11). |
| NPC | Added **5 MVP NPC archetypes** with schedules and dialogue hooks (§14). |
| UI/UX | Added **screen inventory, WCAG 2.2 AA target**, focus/keyboard spec, and error-state copy rules (§17). |
| Tech | Added **browser matrix, CI pipeline, logging/error policy, feature flags** (§19). |
| QA | Added **test pyramid, save-fixture policy, and a runnable playtest script** (Appendix D) (§26). |
| Content | Added **JSON examples + Zod schema contracts** for items, jobs, documents (Appendix B). |
| Scope | Tightened Must/Should/Won't with **feature-flag cut line** (§22). |
| Risks | Added likelihood/impact scoring and owners (§31). |
| Appendices | Glossary expanded; backlog template; GitHub setup checklist (Appendix E). |

### 0.2 How to use this document

- **Sections 1–5** define intent. Do not change without a design review (record in §33).
- **Sections 6–18** define systems. Each ends with its MVP slice.
- **Sections 19–21** define how it gets built. An engineer should be able to build M1–M2 from these alone.
- **Sections 22–28** define what "done" means.
- Anything marked **[OPEN]** is unresolved; see §33.
- Content values (prices, pay, durations) live in `src/data/*.json` — this GDD gives *ranges and examples*, JSON is the source of truth at runtime.

### 0.3 Audience

Designers, engineers, artists, writers, and playtesters. If you are new: read §1 → §6 → §23 → §20 in that order.

### 0.4 Versioning

GDD versions are `MAJOR.MINOR`. MAJOR = pillars, title, or MVP scope change. MINOR = tuning, content, or clarification. Every version gets a changelog row above and a decision-log entry in §33.

### 0.5 Review cadence

Design review at each milestone gate (M1–M9). Any change to §§1–5 requires: proposal → impact note → decision log entry → GDD bump.

---

## 1. Executive Summary

DISKARTE is a Filipino life and economic simulation game about entering adulthood with almost nothing and improvising your way forward.

The player picks a background, wakes up in a small home with limited cash, and immediately faces the ordinary machinery of adult life: breakfast, fare, documents, interviews, rent, and the gap between paydays. From there they can hold a job, stack skills, open a sari-sari store, or build something much larger.

The promise is **agency without a cheat code**. There is no chosen one, no unlock that hands you success, and no single definition of a life well built. A player can be content with a stable job, become a licensed professional, run a food stall, or grow a chain of stores.

**Version 0.1 proves one neighborhood and one complete employment journey.** Everything else — more regions, businesses, families, multiplayer — comes after that loop is proven fun.

**One-line pitch:** A Filipino life sim where you start with ₱5,000, a bag, and no plan — and every peso and hour is a decision.

**What v0.1 is NOT:** a poverty simulator, a stock-market toy, a clicker, a quiz about real Philippine law, or a spreadsheet with sprites. If a feature doesn't make the player *live in* the neighborhood, it waits.

---

## 2. Product Vision

### 2.1 Vision statement

Build a living Filipino society simulation where players feel the real weight, cost, and reward of building an independent life — and discover that resourcefulness, not luck, is the actual mechanic.

### 2.2 Design pillars

1. **Everyday life is the game.** Breakfast, fare, and document fees are not busywork; they are the tension.
2. **Progress is earned, never granted.** Jobs, skills, businesses, and assets cost time and money the player must actually spend.
3. **Many lives are valid.** No canonical success state; the player defines the win condition (see Life Goals, §4.4).
4. **It feels Filipino, specifically.** Places, food, transport, speech, architecture, and money pressures are recognizable, not generic Southeast Asian set dressing.
5. **Systems connect.** Time, money, inventory, employment, and the regional economy must never contradict each other.
6. **Readable before deep.** A new player understands the screen in 60 seconds; a veteran still finds optimization depth.

### 2.3 Target experience

The player should feel they are *living in* a neighborhood, not auditing a spreadsheet. They walk to the store, hear the street, choose between pandesal and skipping breakfast, and feel the small sting of a fare they did not budget for.

### 2.4 Player fantasy

> "I am a young Filipino starting from zero, and I am going to figure it out."

### 2.5 Anti-goals

- Not a poverty tourism simulator: hardship is a systems constraint, never a punchline.
- Not a stock-market toy: investing exists late, not as the core fantasy.
- Not a clicker: no passive income that plays the game for you.
- Not a quiz about real Philippine law or real prices.
- Not a life sim where relationships are a stat-gated minigame.
- Not a guilt machine: no hidden death spirals, no shaming copy for being broke.

### 2.6 Success signals for v0.1 (how measured)

| Signal | Target | Method |
|---|---|---|
| Reach "hired" in first session | ≥70% in ≤30 min | Playtest observation (Appendix D) |
| Voluntary second character | ≥60% of playtesters | Post-session interview |
| "I know how to earn money" | <1 in 10 confused | Exit survey, 1 question |
| Session length without tutorial pop-ups | Median >20 min | Timer + observation |
| Save → reload → continue | 100% no progression loss | Automated save round-trip test + manual pass |
| Performance | 60fps desktop / 30fps mobile | §27 budgets, measured on M9 gate |

---

## 3. Game Overview

| Category | Specification |
|---|---|
| Genre | Life simulation, economic simulation, career RPG |
| Visual style | 2D top-down pixel art, 32×32 base tile grid |
| Platform | Web application (desktop browser first, mobile responsive) |
| Mode | Single-player, offline-safe |
| World structure | Hybrid: walkable districts linked by terminals |
| Time | Compressed clock, pausable (§7) |
| Economy | Data-driven regional economy with bounded price movement (§9) |
| Setting | Fictional parallel-universe Philippines |
| Currency | Philippine peso (₱), stored as integer centavos |
| Session length | 15–40 minutes typical |
| Age target | 16+ |
| Browser matrix | Chrome/Edge (latest), Firefox (latest), Safari (latest). No IE. PWA-installable post-MVP. |
| Offline | Fully playable offline after first load. Time freezes when tab hidden/closed (§7.3). |

---

## 4. Player and Starting Backgrounds

Backgrounds shape the opening hand — cash, credentials, and starting obligations — but never permanently lock a career. Every path must be reachable from every background with enough effort.

### 4.1 Starting backgrounds

| Background | Starting cash | Advantage | Challenge |
|---|---|---|---|
| College graduate | ₱5,000 | Degree-gated roles open | No work experience; student loan optional |
| Senior high graduate | ₱4,500 | Fast entry-level hiring | Fewer professional doors |
| Vocational graduate | ₱5,500 | Trade skills start at level 2 | Needs tools for best-paying work |
| Undergraduate | ₱4,000 | Partial credits; can return to study cheaper | No completed degree |
| Experienced worker | ₱7,000 | Prior experience counts toward promotion | Monthly family support obligation (₱2,000/mo) |
| Unemployed adult | ₱3,500 | No obligations; free respec of one skill | Lowest starting credibility |

Difficulty multipliers (design parameters, not claims about real finances): Easy Start ₱10,000 · Normal ₱5,000 · Hard ₱2,000 · Survival ₱500.

### 4.2 Character creation

Name and surname, appearance and hairstyle, outfit, background, education and course (where applicable), and starting region (v0.1 fixed to San Isidro). Creation takes **under 90 seconds**. Randomize button required. Skippable lore intro (≤30 seconds, dismissible).

### 4.3 Character attributes

| Attribute | Range | Gameplay purpose |
|---|---|---|
| Education | Tier 0–4 | Eligibility gate for credentialed roles |
| Intelligence | 1–10 | Learning speed, exam pass rate |
| Communication | 1–10 | Interview odds, sales, negotiation |
| Technical | 1–10 | Trade and specialized work quality |
| Discipline | 1–10 | Attendance, punctuality, performance decay |
| Social | 1–10 | Networking, referrals, customer satisfaction |

Attributes shift difficulty, never close a door permanently. Skills level 1–10 through study, training, and repetition, with diminishing returns after level 7.

### 4.4 Life Goals (NEW — player-defined win conditions)

To make "many lives are valid" playable, each character picks **one Life Goal** at creation (changeable later):

| Goal | Example milestones |
|---|---|
| Stable Life | Hold a job 6 months, save ₱50,000, rent paid on time ×6 |
| Professional | Reach licensed role, promotion ×2 |
| Entrepreneur | Open a business, survive 3 months profitable |
| Creator | Earn ₱100,000 from freelance/business combined |
| Community | Complete 10 favors, attend festival, befriend 5 NPCs |

Goals give direction without a canonical ending. Completing a goal shows a "Life Chapter Complete" card and unlocks the next chapter — never a game-over.

### 4.5 MVP slice

6 backgrounds, 6 attributes, creation <90s, Life Goals (5, milestones tracked, no rewards beyond badge).

---

## 5. World and Geography

### 5.1 World concept

A fictional parallel-universe Philippines. Recognizable textures, invented place names. This gives the team compact geography, original characters, and freedom from factual claims about real places or prices.

Movement is hybrid: free walking inside a district, terminal-based travel between districts.

### 5.2 Planned regions

| Region | Identity | Economic focus |
|---|---|---|
| San Isidro Province | Provincial town, starting area | Retail, agriculture, services |
| Metro Nueva | Metropolitan center | Corporate, BPO, malls, industry |
| Port Victoria | Coastal commercial city | Shipping, fishing, trade |
| Sierra Verde | Highland province | Agriculture, mining, tourism |
| Isla Esperanza | Island destination | Resorts, hospitality, fishing |
| Central Plains | Agricultural-industrial belt | Manufacturing, warehousing, farming |

Only San Isidro is playable in v0.1.

### 5.3 MVP map: Barangay San Isidro

**Spec:** 32×32 tiles, map ~64×48 tiles (2048×1536 px). Walkable end-to-end in **90 seconds** at base speed. Density over size — every screen has something to interact with.

**15 points of interest (POIs):**

| # | POI | Function |
|---|---|---|
| 1 | Player home (boarding house) | Sleep, store items, rent |
| 2 | Sari-sari store | Snacks, sachet drinks, load, household |
| 3 | Bakery | Pandesal, ensaymada, monay |
| 4 | Karinderya | Lugaw, silog meals, extra rice |
| 5 | Barangay hall | Clearance, community board, favors |
| 6 | Public market | Bulk ingredients, morning stock |
| 7 | Jeepney terminal | Route travel (§11) |
| 8 | Tricycle terminal | Short hops |
| 9 | Clinic | Medical certificate, checkups |
| 10 | Internet café | Resume printing, job search, load |
| 11 | Convenience store | Late-night essentials, higher prices |
| 12 | Employment center | Job board, referrals, orientation |
| 13 | Rental properties | Room/apartment listings |
| 14 | Commercial strip | Services, salon, repair (texture + 1 shop) |
| 15 | Public park | Rest, social, festival ground |

**Layout principle:** Home → bakery/karinderya (morning) → employment center (midday) forms a triangle the player walks daily. Market and clinic are the "document run" detour. Terminals sit on the east edge.

### 5.4 MVP slice

One barangay, 15 POIs, day/night tint, weather (clear/rain) as visual + mood modifier only.

---

## 6. Core Gameplay Loops

### 6.1 Micro loop (10–60 seconds)

See something → approach → prompt appears → choose action → time and money resolve → feedback (sound, floating number, meter change).

### 6.2 Session loop (15–40 minutes)

Wake → assess money, needs, messages → plan the day → execute errands or shift → close the day → sleep → review progress.

### 6.3 Long arc (hours)

Survive → stabilize income → specialize → accumulate assets → expand (business, property, region).

### 6.4 Onboarding — first 10 minutes (script)

Guided but not gated. Objectives appear as a dismissible checklist, never a modal wall.

| Minute | Beat | Teaching goal |
|---|---|---|
| 0:00 | Wake at home, hunger 40% | "You need to eat." Objective: buy breakfast. |
| 1:00 | Walk to bakery, prompt: Buy pandesal (₱15) | Movement + purchase + hunger restore |
| 3:00 | Check phone (unlocked) | Phone = convenience, not replacement for walking |
| 4:00 | Walk to employment center, browse board | Job discovery |
| 6:00 | Pick a vacancy → document checklist appears | "Documents cost money and time — plan for it." |
| 8:00 | Barangay hall: clearance (₱150) | First document, first ledger entry |
| 10:00 | Free play. Checklist collapses to "Get hired." | Player owns the plan from here |

Every objective can be dismissed. No fail state in onboarding. If the player skips breakfast, they learn the hunger penalty safely (energy drains faster, never death).

### 6.5 MVP slice

Micro + session loops fully playable; onboarding script above; Life Goals tracked from minute 1.

---

## 7. Time and Daily Life

### 7.1 Compressed time

**1 real minute = 15 in-game minutes** at 1× speed.

| Real time | In-game |
|---|---|
| 1 min | 15 min |
| 4 min | 1 hour |
| 24 min | 6 hours |
| 96 min | 24 hours |

Speeds: pause, 1×, 2×, 4×. Simulation runs on a fixed tick (§19.3); rendering interpolates. Time never advances while the tab is hidden.

### 7.2 Activity durations

| Activity | In-game duration |
|---|---|
| Buy breakfast | 15 min |
| Walk nearby | 5–20 min |
| Jeepney ride | 20–45 min |
| Apply for a job | 30 min |
| Interview | 45 min |
| Grocery shopping | 30 min |
| Work shift | 8 hours |
| Sleep | 8 hours |

### 7.3 Time controls & offline rule

Pause, fast-forward, sleep until morning, skip work shift (with performance risk), skip travel.

**Offline rule:** single-player time freezes when the browser closes. No punishment for leaving. Any future offline progression must be opt-in and capped.

### 7.4 Calendar & recurring dates

- Paydays: 15th and 30th (semi-monthly default; weekly for daily-wage jobs — see §12.7).
- Rent due: 5th of each month.
- Market stock refresh: daily at 6:00 AM. Job board refresh: daily at 8:00 AM.
- Festival: last Saturday of the month (Should-have in v0.1).

### 7.5 MVP slice

Clock, calendar, 4 speeds, sleep, pay/rent scheduling, hidden-tab freeze.

---

## 8. Needs and Personal Condition

Three MVP meters: **Hunger**, **Energy**, **Mood**.

| Meter | Depletes from | Restored by | Penalty at zero |
|---|---|---|---|
| Hunger | Time (−8/hr) | Eating (+25 to +60 by meal) | Energy drains 2× faster |
| Energy | Work, travel, low hunger (−6/hr awake) | Sleep (+100/8h), coffee (+15), rest (+20/30min) | Actions cost double time |
| Mood | Repetition, rejection, low funds (−3/hr baseline) | Leisure (+20), events (+15), small wins (+10) | Performance and interview odds −10% |

Penalties are soft and legible: the player always sees *why* they are slower or less hireable. No hidden death spiral. Meters cannot kill the player; they only narrow options.

Later systems (stress, health, hygiene) stay out of v0.1.

**Tuning rule:** A player who eats 2 meals/day, sleeps 8h, and works 8h should end the day near baseline — never in a forced deficit. Tune decay so a normal day is sustainable.

### 8.1 MVP slice

Hunger + Energy required; Mood is Should-have (cut first if needed, §22.5).

---

## 9. Economy and Finance

### 9.1 Starting capital

Normal difficulty: **₱5,000** (500,000 centavos). See §4.1 for difficulties.

### 9.2 Money representation

All money is stored and computed as **integer centavos** (₱1 = 100). Floating point is forbidden in finance code. Display formatting is a UI concern only. In code, money is a branded type `Centavos` (§20.7).

### 9.3 Income categories

Salary and overtime, business revenue, freelance income, rental income, investment returns, government transfers.

### 9.4 Expense categories

Food and groceries, transport, rent and housing, utilities, education and training, medical, business operating costs, taxes and fees, debt service.

### 9.5 Accounts

Cash wallet, bank account, savings, loans, transfers, interest, recurring expenses, and a full transaction ledger.

### 9.6 Rent & utilities (NEW — makes the start survivable on paper)

| Item | Amount | Due |
|---|---|---|
| Boarding house room | ₱3,500/mo | 5th |
| Utilities (electric + water share) | ₱600/mo | 15th |
| Family support (Experienced worker only) | ₱2,000/mo | 30th |

**Survivability check (Normal start, ₱5,000):** Documents ≈ ₱1,300 + food/fare ≈ ₱1,200 before first paycheck → ~₱2,500 left. First prorated paycheck (Day 15) ≈ ₱6,000–₱9,000 depending on job (§12) → rent + utilities (₱4,100) payable with buffer. The design intent: *tight but never impossible* in the first month.

### 9.7 Dynamic economy

Prices are data-driven and respond to supply and demand, regional pricing, inflation, seasonality, logistics cost, competition, and local conditions.

Guardrails:
- No item price moves more than ±8% per in-game week.
- Regional price multiplier stays within 0.75×–1.35× of base.
- Every price change has a logged cause shown in the market info panel.
- Inflation is a slow regional scalar, never a random event.

### 9.8 Transaction integrity (invariants)

Every purchase and payment goes through one `TransactionService`. A transaction: validates availability → resolves current price → checks affordability → debits → updates stock → updates inventory → applies effects → writes a ledger entry.

Non-negotiable invariants, all covered by automated tests:
1. Total money in the world is conserved except at defined sources and sinks (salary, sales to NPCs, taxes, fees).
2. No UI component mutates a balance directly.
3. A failed transaction leaves zero partial state.
4. Every balance change has exactly one ledger row.

### 9.9 Debt

Loans have principal, interest rate, term, and due dates. Missed payments reduce credit standing, which raises future rates. No instant game over from debt — only escalating pressure.

### 9.10 MVP slice

Wallet + bank + ledger + rent/utilities + bounded prices + invariant tests. Loans are stubbed (interface only) in v0.1.

---

## 10. Food, Shopping, and Everyday Establishments

### 10.1 MVP locations

**Sari-sari store:** bread, snacks, sachet drinks, coffee, bottled water, basic household goods, load.
**Bakery:** pandesal, Spanish bread, ensaymada, monay.
**Karinderya:** lugaw, silog meals, rice and viands, extra rice, drinks.
**Public market:** raw ingredients, cheaper in bulk, morning-only stock.

### 10.2 Item catalog (MVP examples — JSON is source of truth)

| Item | Vendor | Price | Hunger | Time |
|---|---|---|---|---|
| Pandesal | Bakery | ₱15 | +25 | 15 min |
| Spanish bread | Bakery | ₱20 | +30 | 15 min |
| Ensaymada | Bakery | ₱35 | +35 | 15 min |
| Lugaw | Karinderya | ₱40 | +40 | 20 min |
| Silog meal | Karinderya | ₱85 | +60 | 30 min |
| Extra rice | Karinderya | ₱15 | +15 | 5 min |
| Coffee (sachet) | Sari-sari | ₱12 | +5, Energy +15 | 5 min |
| Bottled water | Sari-sari | ₱20 | +5 | 5 min |
| Load (₱50) | Sari-sari / café | ₱50 | — | 5 min |

Prices are illustrative starting points. Final values live in `src/data/items.json`, configurable by item, location, and economic state. All prices in centavos in code (e.g. pandesal = `1500`).

### 10.3 Purchase effects

Wallet balance, inventory, hunger, energy (where relevant), mood (small comfort bonus for a hot meal), and elapsed time.

### 10.4 MVP slice

4 vendors, 9+ items, stock + hours + price resolution through `TransactionService`.

---

## 11. Transportation

| Mode | Role | MVP |
|---|---|---|
| Walking | Free, slow, time cost only | Yes |
| Jeepney | Cheap, fixed route, 20–45 min | Yes |
| Tricycle | Short hop, door to door | Yes |
| Bus | Inter-district | No |
| Motorcycle taxi | Fast, expensive | No |
| Boat / ship | Inter-island, later regions | No |

Each mode defines fare, route, duration, stops, availability, and regional variation. Fares rise with fuel price events; the player sees the fare before boarding.

**MVP route — San Isidro Loop:** Terminal → Market → Employment Center → Clinic → Terminal. Fare ₱12, full loop 35 min, single ride 20 min. At least 3 stops must be boardable/alightable.

**MVP requirement:** walking plus one usable jeepney route with at least three stops.

---

## 12. Career and Employment

### 12.1 Industries

Food and beverage, retail, corporate, technology, construction, transportation, education, healthcare, hospitality, public service, agriculture, manufacturing, real estate, automotive.

### 12.2 Universal employment workflow

1. Find a vacancy (board, referral, phone).
2. Review qualifications and document requirements.
3. Obtain missing documents, skills, or credentials.
4. Submit an application (costs time and sometimes a fee).
5. Attend interview or assessment.
6. Receive outcome: accepted, rejected, or pending.
7. Attend orientation.
8. Start work.
9. Complete shifts and meet performance criteria.
10. Receive salary and experience.
11. Become eligible for promotion or poaching.

### 12.3 Document requirements

| Document | Source | Cost | Time |
|---|---|---|---|
| Barangay clearance | Barangay hall | ₱150 | 30 min |
| Police clearance | Regional office | ₱250 | 1 day wait |
| Medical certificate | Clinic | ₱400 | 45 min |
| NBI-equivalent clearance | Regional office | ₱300 | 2 day wait |
| Resume printing | Internet café | ₱50 | 15 min |
| Valid ID | Government office | ₱200 | 3 day wait |

Document collection is the MVP's best teaching tool: it forces travel, waiting, and budgeting before a single peso of salary arrives. **Total MVP document run ≈ ₱1,300 + 2–3 in-game days of waiting** (waits overlap with job search — never dead time).

### 12.4 MVP jobs (fully specified — JSON is source of truth)

| Field | Retail Assistant | Food Stall Helper | Office Clerk |
|---|---|---|---|
| Employer | Sari-sari chain (NPC) | Karinderya owner (NPC) | Small trading co. (NPC) |
| Pay | ₱550/day, semi-monthly | ₱450/day, weekly | ₱18,000/mo, semi-monthly |
| Hours | 8h, 6 days/wk | 8h, 6 days/wk | 8h, 5 days/wk |
| Requires | HS grad, barangay clearance, resume | Barangay clearance, medical | College grad, resume, NBI-equiv. |
| Skill match | Communication | Technical (cooking) | Intelligence |
| Promotion | Senior clerk (+₱80/day) | Stall lead (+₱100/day) | Junior officer (+₱3,000/mo) |
| Training | 1 day orientation | 1 day orientation | 3 days orientation |

All three must be completable from any background with effort (e.g. Undergraduate can study up to Office Clerk; Vocational graduate can cross-train into Retail).

### 12.5 Job listing schema

Title, employer, industry, location, qualifications, required documents, salary, pay frequency, schedule, training period, performance criteria, promotion path, vacancy count, and application deadline. See Appendix B for JSON.

### 12.6 Hiring odds

A transparent score, not a dice roll the player cannot see:

`score = 0.35×skill_match + 0.25×communication + 0.20×experience + 0.10×document_completeness + 0.10×reputation − penalties`

Score maps to acceptance bands. Every rejection shows the top reason ("lacked 1 year experience" / "no medical certificate"). Fairness requires legibility.

**Worked example:** Retail Assistant, Communication 6/10, skill_match 0.7, experience 0.3, documents 1.0, reputation 0.5 → `0.35×0.7 + 0.25×0.6 + 0.20×0.3 + 0.10×1.0 + 0.10×0.5 = 0.245+0.15+0.06+0.10+0.05 = 0.605` → **Accepted band (≥0.55)**. The UI shows this breakdown before applying.

### 12.7 Work performance & pay rules

Performance: attendance, productivity, quality, customer satisfaction, discipline, teamwork. Drives feedback, retention, promotion. Skipping shifts damages discipline; overtime raises pay and drains energy.

Pay: semi-monthly by default (15th and 30th); **weekly for daily-wage jobs** (Food Stall Helper). First paycheck is prorated. Taxes and contributions deduct automatically and appear as separate ledger lines. A player can always answer "why is my pay this amount?" — the pay stub breaks it down.

### 12.8 Career flexibility

Multiple simultaneous applications, resignation, employer changes, industry changes, reskilling, and employment combined with a side business. No irreversible career choice.

### 12.9 MVP slice

Job board, 3 jobs, document collection, application + interview + outcome with reason, orientation, shifts, performance, payroll with pay stub.

---

## 13. Business and Entrepreneurship

### 13.1 Categories

Retail (sari-sari, grocery, hardware), food (stall, carinderia, restaurant, bakery), services (laundry, salon, repair), transport operations, light manufacturing, hospitality, automotive, agriculture, entertainment.

### 13.2 Setup process

Identify opportunity → secure location → lease or buy → register and permit → buy equipment → find suppliers → stock inventory → set prices → hire → open → manage → reinvest or expand.

### 13.3 Operating model

**Revenue − Inventory − Salaries − Rent − Utilities − Other = Operating Profit**

Cash flow is tracked separately from profit. A profitable store can still fail because rent is due before customers pay.

### 13.4 Business levers

Pricing, staffing, hours, product mix, marketing spend, supplier choice, expansion. Each lever has a visible tradeoff; none is strictly dominant.

### 13.5 Long-term ownership

Multiple branches, commercial buildings, apartments, hotels, factories, warehouses, shipping, bus fleets, malls, private islands, large developments. Post-MVP.

### 13.6 MVP slice

Stub only (`BusinessService` interface + types). No playable business in v0.1 — employment is the proven loop first.

---

## 14. NPC and Society Simulation

### 14.1 Categories

Residents, students, workers, employers, business owners, customers, government personnel, service providers.

### 14.2 NPC data

Identity, home, occupation, daily schedule, finances, needs, relationships, personality, dialogue options.

### 14.3 Simulation approach

Two tiers:
- **Active tier** (on-screen, ~30 NPCs): full schedule, pathing, interaction.
- **Background tier** (off-screen, abstract): aggregate rules for customers, commuters, vacancies, and restocking.

No LLM dependency in the MVP. Dialogue is authored and templated with variable insertion.

### 14.4 MVP NPC archetypes (5)

| NPC | Role | Schedule | Interaction |
|---|---|---|---|
| Aling Rosa | Sari-sari owner | 6 AM–9 PM at store | Buy, favor (carry groceries), gossip |
| Mang Domeng | Tricycle driver | 6 AM–8 PM at terminal | Ride, fare info, tip |
| Ate Liza | Employment center staff | 8 AM–5 PM weekdays | Job board help, referral (Should-have) |
| Dr. Cruz | Clinic nurse | 8 AM–5 PM | Medical certificate, health tip |
| Kuya Ben | Karinderya owner / employer | 5 AM–7 PM | Buy meal, apply (Food Stall Helper) |

Each NPC: 3–5 authored dialogue lines + 1 favor. Names, faces, and schedules are data (`src/data/npcs.json`), not code.

### 14.5 MVP slice

5 archetypes, active-tier schedules, templated dialogue, 1 favor each. Background tier is aggregate math only.

---

## 15. Social and Personal Life

Friendship, family, romance, marriage, children, community events, festivals, sports, leisure, pets.

v0.1 includes only lightweight social texture: named neighbors, a favor system, and one recurring festival. Deep relationships are post-MVP because they compete for the same engineering hours as employment.

### 15.1 MVP slice

Favors (5 NPCs), festival (Should-have), no romance/marriage/children.

---

## 16. Visual and Audio Direction

### 16.1 Visual style

2D top-down pixel art, 32×32 tiles, 3/4 perspective, limited palette per region with warm daylight and cool night variants.

Signature elements: sari-sari store clutter, karinderya steam, jeepney art panels, barangay hall signage, wet market awnings, concrete-and-tin residential textures, tropical foliage, monsoon puddles.

### 16.5 Art pipeline (NEW)

- **Tools:** Aseprite (sprites/tiles) + Tiled (maps). Export to PNG + JSON. No hand-painted full maps.
- **Naming:** `tile_<biome>_<name>_<variant>.png`, `char_<id>_<action>_<dir>.png`, `prop_<name>.png`. Lowercase, underscores, no spaces.
- **Palette:** One `.aseprite` palette file per biome, committed to repo. New colors require palette review.
- **Style guide:** `docs/art-bible.md` (one page: tile size, outline rule, shading rule, 3/4 perspective examples, do/don't).
- **Budget:** MVP needs ~40 tiles + 6 character sprites (4-dir walk) + 15 POI building kits. Reuse kits; never one-off art for a single screen.

### 16.3 Audio direction

Ambience layers (birds, roosters, tricycles, market chatter, rain), UI feedback, transport sounds, and a small adaptive music set. Audio is desirable, not a prototype blocker; ship with placeholder ambience.

**Audio budget (MVP):** 5 ambience loops, 12 UI sounds, 3 transport sounds, 2 music tracks (day/night). All CC0 or original; license noted in `docs/audio-licenses.md`.

### 16.4 Accessibility and readability

Colorblind-safe palette, 1.25× minimum text scale, high-contrast UI mode, no essential information conveyed by color alone, and reduced-motion option for camera and weather. Target: **WCAG 2.2 AA** for all menus (see §17.6).

---

## 17. User Interface and Controls

### 17.1 HUD

Wallet, in-game clock and day, current location, hunger, energy, mood, and active objective. All values readable at a glance; no nested menus for critical state.

### 17.2 Contextual prompts

Near an interactable: Talk, Enter, Buy, Browse, Apply, Travel, Inspect. One primary action, no more than three options.

### 17.3 Smartphone interface

Job board, messages, banking, shopping, business management, news, maps, social feed, notifications. The phone is convenience, not a replacement for walking the world. Unlocked in the first 5 minutes.

### 17.4 Input

Keyboard (WASD/arrows, E interact, Esc menu) and mouse first. Touch: virtual stick plus tap-to-interact, tested on a 360px-wide viewport.

### 17.5 Feedback rules

Every action returns feedback within 100ms. Money changes animate. Time skips show a summary card, never a silent jump. Errors explain *what* failed and *what to do next* (e.g. "Not enough money — need ₱150, have ₱90. Try the karinderya for a cheaper meal.").

### 17.6 Screen inventory & accessibility (NEW)

**MVP screens:** Character creation, HUD, Shop/Buy, Job Board, Application, Interview, Pay Stub, Ledger/Bank, Inventory, Phone (home + 4 apps), Sleep/Summary, Save/Load, Settings, Help.

**Accessibility spec:**
- All menus fully keyboard-navigable with visible focus ring.
- Text scale 100% / 125% / 150% without layout break.
- High-contrast mode (WCAG AA contrast ≥4.5:1 for body text).
- Reduced motion: disables camera shake, weather particles, floating numbers.
- No information by color alone (icons + labels always paired).
- Screen-reader labels on all buttons (aria-label); game world canvas has a text alternative summary ("You are at the market. 3 shops nearby.").

### 17.7 MVP slice

HUD, prompts, shop, job board, ledger, phone (basic), settings (volume, text scale, contrast, motion). Touch controls are Should-have.

---

## 18. Save System and Persistence

### 18.1 MVP saves

Local save in IndexedDB, three slots plus autosave every in-game hour and on sleep.

Save payload: character, background, position, wallet and bank, inventory, skills and education, employment and applications, documents held, calendar and time, economy state and price seed, objectives, achievements, and save schema version.

### 18.2 Persistence roadmap

- MVP: IndexedDB, versioned schema, migration chain.
- Later: account-based cloud saves on Supabase with conflict resolution.
- Multiplayer: server-authoritative world state.

### 18.3 Save safety

Never overwrite a save that fails validation. Keep one rolling backup per slot. Expose "export save" as a JSON download so players can recover manually.

### 18.4 Schema & migrations (NEW)

- `SAVE_SCHEMA_VERSION` starts at 1. Every schema change ships a migration function + a fixture save from the previous version in `tests/fixtures/saves/`.
- Migrations run on load, are idempotent, and are covered by tests. A failed migration keeps the backup and shows a recoverable error — never a blank screen.
- Save write budget: <150ms (§27). Writes are debounced; autosave never blocks input.

### 18.5 MVP slice

3 slots + autosave + backup + export/import + migration tests.

---

## 19. Technical Architecture

### 19.1 Stack

| Technology | Responsibility |
|---|---|
| React 18 | Application shell and all menus |
| TypeScript (strict) | Type safety across engine and domain |
| Phaser 3 | 2D rendering, movement, collisions, camera |
| Vite | Dev server and build |
| Tailwind CSS | UI styling |
| Tiled | Tilemap authoring |
| Zustand | Shared application state |
| IndexedDB (idb) | Local persistence |
| Zod | Runtime validation of content and saves |
| Vitest | Unit and integration tests |
| Supabase | Future auth and cloud backend |

### 19.2 Layer boundaries

- **Game layer:** rendering, movement, collisions, camera, world interaction. Knows nothing about finance rules.
- **Domain layer:** time, economy, finance, inventory, needs, career, NPC scheduling. Pure TypeScript, no Phaser imports, fully unit-testable.
- **UI layer:** React components reading store state and dispatching commands.
- **Persistence layer:** serialization, versioning, migrations.

**Hard rule:** Phaser and React never import each other. They communicate only through the event bus and the Zustand store.

### 19.3 Simulation tick

Fixed step of 250ms of real time at 1×, each step advancing 3.75 in-game minutes. The tick is driven by an accumulator with a max catch-up of 8 steps to prevent spiral-of-death after tab stalls. All domain systems subscribe to the tick in a fixed order: time → needs → employment → economy → NPC → UI.

### 19.4 Determinism

All randomness flows through a seeded PRNG stored in the save file. Given the same seed and inputs, the economy produces the same results — this makes bug reports and balance tests reproducible.

### 19.5 Example purchase flow

1. Interaction emits `purchase:request{itemId, vendorId}`.
2. Shop service validates stock and hours.
3. Economy service resolves price.
4. Finance service checks and debits.
5. Inventory updates.
6. Needs and time effects apply.
7. Ledger row written.
8. `purchase:complete` emits for UI and audio.

If any step throws, the transaction rolls back entirely.

### 19.6 CI/CD, logging & feature flags (NEW)

- **CI (GitHub Actions):** on every PR — `npm ci` → `typecheck` → `lint` → `test` → `validate:content` → `build`. All must pass to merge. See `.github/workflows/ci.yml`.
- **Deployment:** static build to GitHub Pages (or Netlify/Vercel — pick one at M1, record in §33). Preview deploy per PR.
- **Logging:** domain layer logs via a `Logger` interface (console in dev, no-op in prod except errors). No PII in logs. Errors show a recoverable toast + log entry with save seed for bug reports.
- **Feature flags:** `src/app/flags.ts` — e.g. `moodMeter`, `festival`, `referrals`. Flags let us cut scope without deleting code (§22.5).

### 19.7 MVP slice

Stack above, layer boundaries enforced by lint/import rules, CI green, preview deploy live.

---

## 20. Project Foundation (Expanded in v2.0)

This section is the answer to "where does the first line of code go?" The repo scaffold implements every item below.

### 20.1 Repository strategy

Single Vite application, not a monorepo. One `package.json`, one build. Add workspaces only if a shared server package appears later.

**Repo:** `diskarte` (public). **Default branch:** `main` (always playable). **License:** MIT (recorded in `LICENSE`; change only by explicit decision).

### 20.2 Folder structure

```
diskarte/
├─ public/                  static assets, favicon, manifest
├─ src/
│  ├─ main.tsx              React entry
│  ├─ app/                  App shell, providers, error boundary, bootstrap, flags
│  ├─ game/
│  │  ├─ config.ts          Phaser game config
│  │  ├─ scenes/            Boot, Preload, World, UIScene
│  │  ├─ entities/          Player, NPC, Interactable
│  │  └─ systems/           movement, interaction, camera, depth
│  ├─ core/                 engine-agnostic domain logic
│  │  ├─ time/              Clock, calendar, tick scheduler
│  │  ├─ finance/           Wallet, Ledger, LoanService, TransactionService
│  │  ├─ economy/           PriceEngine, MarketState
│  │  ├─ inventory/         InventoryService
│  │  ├─ needs/             NeedsService
│  │  ├─ career/            JobBoard, ApplicationService, WorkService
│  │  ├─ business/          BusinessService (post-MVP stub)
│  │  ├─ npc/               Scheduler, Population
│  │  ├─ events/            typed EventBus
│  │  └─ rng/               seeded PRNG
│  ├─ state/                Zustand stores and slices
│  ├─ data/                 items, shops, jobs, documents, npcs, regions (JSON)
│  ├─ persistence/          SaveManager, schema, migrations
│  ├─ ui/                   HUD, Phone, Inventory, Finance, Dialogue
│  ├─ assets/               tilesets, sprites, audio, fonts
│  └─ types/                shared domain types (Centavos, Result, etc.)
├─ tests/                   unit and integration (+ fixtures/saves)
├─ docs/                    GDD, art bible, decision log, audio licenses
├─ tools/                   content validators, map exporters
└─ .github/                 CI workflow, issue/PR templates
```

### 20.3 Module contracts

Every domain module exports a service object with explicit inputs and outputs, no side effects outside its own state slice.

| Module | Owns | Public API |
|---|---|---|
| Clock | Game time, day, speed | `tick(dt)`, `now()`, `skip(minutes)`, `sleep()` |
| Wallet | Cash and bank balances | `debit()`, `credit()`, `balance()`, `canAfford()` |
| Ledger | Immutable transaction history | `record()`, `query(filter)` |
| PriceEngine | Current prices | `priceOf(itemId, vendorId)`, `applyEvent()` |
| Inventory | Player and shop stock | `add()`, `remove()`, `has()`, `stockOf()` |
| Needs | Hunger, energy, mood | `apply(effect)`, `decay(dt)` |
| JobBoard | Vacancies and listings | `list(filter)`, `get(id)`, `refresh()` |
| ApplicationService | Applications and outcomes | `submit()`, `resolve()`, `status()` |
| WorkService | Shifts and performance | `startShift()`, `endShift()`, `evaluate()` |
| SaveManager | Serialization and migration | `save(slot)`, `load(slot)`, `export()` |

Every state-changing method returns a `Result<T>` (`{ ok: true, value } | { ok: false, error }`), never a bare boolean or throw across module boundaries.

### 20.4 State shape

Zustand stores are sliced by domain: `playerStore`, `worldStore`, `financeStore`, `careerStore`, `uiStore`. Domain services are plain classes instantiated once in a composition root at `src/app/bootstrap.ts` and injected where needed. No module reaches into another store directly.

### 20.5 Bootstrap sequence (run once)

```bash
npm create vite@latest diskarte -- --template react-ts
cd diskarte
npm install phaser zustand idb zod
npm install -D tailwindcss postcss autoprefixer vitest @testing-library/react eslint prettier
# Configure path aliases: @core, @game, @ui, @data, @state, @types
# Enable strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes in tsconfig
# Create event bus, clock, placeholder WorldScene (one tile)
# Wire bootstrap.ts, mount Phaser inside React ref, confirm 60fps empty scene
# Add save round-trip test before adding any content
```

The scaffold in this repo already does steps 1–7. Run `npm install && npm run dev` to play the M1 slice.

### 20.6 Scripts

| Script | Purpose |
|---|---|
| `dev` | Vite dev server |
| `build` | Typecheck then production build |
| `preview` | Serve the build locally |
| `test` | Vitest run |
| `test:watch` | Vitest watch |
| `lint` | ESLint |
| `format` | Prettier write |
| `typecheck` | `tsc --noEmit` |
| `validate:content` | Zod-validate every JSON file in `src/data` |

### 20.7 Coding standards

- Domain code is framework-free and covered by tests before UI wiring.
- Money is always `Centavos` (a branded number type), never `number`.
- All content is data, never hardcoded in components.
- No `any`. Use `unknown` plus a Zod parse at boundaries.
- Every service method that changes state returns a result object, not a boolean.
- Conventional commits; trunk-based development; PRs under 400 changed lines.
- Import boundaries: `core/` never imports `game/` or `ui/`; `game/` never imports `core/finance` internals directly (via events/store only).

### 20.8 GitHub workflow (NEW)

- **Branching:** trunk-based. Short-lived branches `feat/<slug>`, `fix/<slug>`, `docs/<slug>`. No long-lived `dev` branch.
- **PRs:** template requires: what/why, screenshots or playtest note, tests run, save-compat note. One reviewer minimum. Squash merge.
- **Issues:** templates for bug / feature / playtest-finding / content. Labels: `m1`–`m9`, `must`/`should`, `blocked`.
- **CODEOWNERS:** `core/finance`, `core/economy`, `persistence` require owner review (money + saves are high-risk).
- **Releases:** tag `v0.1.0-m1`, … `v0.1.0`. GitHub Release notes summarize milestone exit criteria.

### 20.9 Definition of Ready / Done

**Ready:** user story + acceptance criteria + content data (if any) + save-compat note. No "Ready" without a test plan.

**Done (per feature):** merged, typed, tested at domain level, wired to UI, save-compatible, playtested once, documented in decision log. Plus: CI green, bundle budget checked (§27).

### 20.10 Team & cadence (solo-friendly)

| Role | Owns |
|---|---|
| Design | GDD, tuning, playtest script |
| Engineering | Domain, game layer, CI, saves |
| Art/Audio | Tiles, sprites, ambience, style guide |
| QA/Playtest | Appendix D runs, bug triage |

Cadence: weekly milestone demo (even solo — record a 2-min video). Backlog groomed against §24 exit criteria. No milestone may leave `main` unplayable.

### 20.11 Environment

`.env.local` holds `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (unused until cloud saves). `.env.example` is committed. No secrets in the client beyond public anon keys.

### 20.12 Foundational documents to maintain

Alongside this GDD: a one-page vision sheet, a technical design document, an art bible (`docs/art-bible.md`), a content spreadsheet (mirrors `src/data/*.json`), a decision log (`docs/decision-log.md`), and a prioritized backlog mapped to §24. See Appendix C for the backlog template.

### 20.13 Troubleshooting (NEW)

| Symptom | Fix |
|---|---|
| `npm run dev` port busy | `PORT=5174 npm run dev` or kill the process on 5173 |
| Phaser canvas blank | Check React ref mount + `game/config.ts` parent; open console for Zod errors |
| Tests fail on save load | Check `SAVE_SCHEMA_VERSION` + migration in `src/persistence/`; run `npm run test -- save` |
| Content validation fails | Run `npm run validate:content`; fix the named JSON file (error shows path + field) |
| Money mismatch in tests | Never use floats; check for `number` where `Centavos` is required |

---

## 21. Data Model

| Entity | Purpose | Key fields |
|---|---|---|
| Player | Character profile, background, attributes | id, name, backgroundId, attributes, skills, educationTier |
| Wallet | Cash, bank, savings, debt balances | cash: Centavos, bank: Centavos, savings: Centavos |
| LedgerEntry | Immutable record of every balance change | id, ts, kind, amount: Centavos, balanceAfter, reason, refId |
| Skill | Skill levels and experience | skillId, level 1–10, xp |
| Location | Regions, districts, points of interest | id, regionId, name, poiType, coords |
| Business | Establishments and ownership | id, type, ownerId, stock, prices |
| JobListing | Vacancy and requirements | id, title, employerId, pay, schedule, requires, docs |
| Application | Application state and outcome | id, jobId, status, score, reason, submittedAt |
| Item | Item definition and category | id, name, category, basePrice: Centavos, effects |
| InventorySlot | Owned items and quantities | itemId, qty, location (bag/home) |
| MarketPrice | Base and regional prices | itemId, vendorId, price: Centavos, updatedAt, cause |
| Document | Required credentials held by player | docId, obtainedAt, expiresAt? |
| Npc | Resident simulation | id, name, role, schedule, homeId, dialogue |
| GameSave | Versioned persistent state | schemaVersion, seed, player, wallet, ledger, calendar, economy |

IndexedDB object stores mirror these entities; save files are a single versioned JSON document per slot. All money fields are `Centavos` (integer). All IDs are strings (`item_pandesal`, `job_retail_assistant`).

---

## 22. MVP Scope — Version 0.1

### 22.1 MVP objective

A player creates a character, starts with limited money, explores a Filipino neighborhood, buys food, travels, collects employment documents, applies, interviews, gets hired, works, earns income, saves, and resumes later.

### 22.2 Must have

Character creation and backgrounds; Life Goals; one barangay map; movement, collision, camera; day/night; compressed clock with pause and speed; wallet, ledger, inventory; hunger and energy; three shops; walking plus one jeepney route; job board (3 jobs); document collection; application and interview; acceptance, rejection, pending with reasons; one full job loop (all 3 jobs share the framework); work performance; salary and pay cycle with pay stub; basic NPC schedules (5 archetypes); bounded dynamic prices; local save/load with migrations.

### 22.3 Should have

Mood meter; phone UI (full); referrals; one festival; save export; mobile touch controls.

### 22.4 Won't have in v0.1

Multiplayer, additional provinces, large business ownership, factories, ships, private islands, marriage and children, stock market, LLM dialogue, vehicle driving, player trading, cloud saves, loans (interface only).

### 22.5 Cut line

If schedule slips, cut in this order (each behind a feature flag, §19.6): festival → referrals → mood meter → phone polish → NPC schedule depth. **Never cut** the document collection, the ledger, or save/load.

---

## 23. MVP First Playthrough (worked example)

| Sequence | Activity | Money |
|---|---|---|
| Day 1, 6:00 AM | Wake in boarding house with ₱5,000; hunger 40% | ₱5,000.00 |
| Morning | Buy pandesal + coffee | −₱27 → ₱4,973 |
| Morning | Explore, find employment center, browse 3 vacancies | — |
| Midday | Pick Retail Assistant; see document checklist (₱1,300 total) | — |
| Afternoon | Barangay clearance (₱150, 30 min), clinic medical (₱400, 45 min) | −₱550 → ₱4,423 |
| Afternoon | Print resume at internet café (₱50) | −₱50 → ₱4,373 |
| Evening | Submit application; interview scheduled next day | — |
| Day 2 | Interview; outcome shown with reason (score breakdown) | — |
| Day 3 | Offer arrives; orientation (1 day) | — |
| Day 4 | First shift; performance evaluated | — |
| Day 15 | First prorated paycheck (~₱6,600) + utilities due (₱600) | ~₱10,373 |
| Day 5 (next mo) | Rent due (₱3,500) | Covered with buffer |

Dates and outcomes are illustrative. The player keeps full control and can pursue other opportunities while waiting. The point of the table: **every peso is accounted for in the ledger** — the player can always audit Day 1.

---

## 24. Development Milestones

| Milestone | Deliverable | Exit criteria (demo checklist) |
|---|---|---|
| M1 Foundation | Repo, tooling, empty scene | Builds, deploys, 60fps, tests run, CI green |
| M2 Movement | Map, collisions, camera | Player walks the full barangay without clipping |
| M3 Interaction | Interactables, prompts, NPCs | Ten interactables respond correctly |
| M4 Daily life | Wallet, inventory, shops, needs | Buy, eat, and see meters update; ledger correct |
| M5 Time and travel | Clock, speeds, jeepney | A full in-game day passes correctly |
| M6 Employment | Board, documents, applications | An application can be filed and resolved with reason |
| M7 Work | Shifts, performance, payroll | A paycheck lands in the ledger with pay stub |
| M8 Persistence | Save/load, economy events | Reload restores exact state; migration test passes |
| M9 Validation | Playtest, balance, bugfix | Acceptance criteria in §25 pass; 5 playtests logged |

Each milestone is demoable. No milestone may leave `main` unplayable.

---

## 25. MVP Acceptance Criteria

1. A new player can create a character and select a background + Life Goal.
2. The player can enter and navigate Barangay San Isidro.
3. Movement, collision, and camera work reliably at 60fps on a mid-range laptop.
4. The clock advances per the configured conversion and pauses when hidden.
5. Purchases correctly update wallet, inventory, and the ledger (invariant tests pass).
6. At least one public transport route works end to end.
7. A job can be discovered and its requirements reviewed (with odds breakdown).
8. Required documents can be obtained through gameplay.
9. Applications resolve into accepted, rejected, or pending with a stated reason.
10. An accepted player completes orientation and starts work.
11. Work performance and salary are reflected in the player's records (pay stub).
12. Save, close, reload, and continue without progression loss.
13. No transaction creates or destroys money outside defined sinks.
14. The game is playable on desktop and on a 360px mobile browser.
15. A first-time player reaches employment within 30 minutes unaided.

---

## 26. QA and Testing Strategy

- **Unit tests:** every domain service, especially finance, pricing bounds, and hiring odds.
- **Property tests:** random transaction sequences never produce negative balances or unbalanced ledgers.
- **Save migrations:** a fixture save from every released version must load (`tests/fixtures/saves/`).
- **Integration:** full application-to-hire flow as an automated test against the domain layer.
- **Manual passes:** fresh save, returning save, low-money state, zero-energy state, offline reload.
- **Playtest protocol:** five first-time players, think-aloud, no designer in the room, recorded friction points. Use Appendix D script; log findings as `playtest` issues.

**Test pyramid:** many unit tests (domain) → fewer integration (flows) → fewest manual (playtests). UI snapshot tests only for money-critical screens (shop, pay stub, ledger).

---

## 27. Performance and Accessibility Budgets

| Metric | Target |
|---|---|
| Frame rate | 60fps desktop, 30fps mobile |
| Initial bundle | Under 1.5 MB gzipped |
| Time to first playable | Under 3 seconds on broadband |
| Map load | Under 2 seconds |
| Save write | Under 150ms |
| Text scale | 1.25× without layout break |
| Input | Fully keyboard-navigable menus |
| Contrast | WCAG AA ≥4.5:1 body text |
| Feedback | Every action <100ms to first feedback |

Measure at M1 (baseline), M4 (daily life), M9 (gate). Record numbers in the milestone demo notes.

---

## 28. Localization

English at launch with Filipino/Tagalog UI strings for in-world signage, food names, and interjections. All strings live in a single locale file (`src/ui/locales/en.json` + `fil.json`) from day one; no hardcoded copy in components. A full Tagalog localization is a post-MVP option, not a rewrite.

**Rule:** If a string appears in two places, it lives in the locale file. Currency formatting uses `Intl.NumberFormat('fil-PH', { style: 'currency', currency: 'PHP' })` — never hand-rolled.

---

## 29. Expansion Roadmap

1. **Careers and industries** — more employers, credentials, training, promotions.
2. **Entrepreneurship** — registration, suppliers, hiring, operating costs, expansion.
3. **Housing and transport** — apartments, vehicles, rentals, transport businesses.
4. **National economy** — more regions, ports, factories, trade, large enterprises.
5. **Multiplayer society** — player businesses, player employment, partnerships, shared communities.

Each phase has its own GDD addendum and exit criteria. No phase starts until the previous phase's loop is proven fun in playtests.

---

## 30. Monetization and Fairness

Progression is earned, never sold. No item, property, or business may be purchasable with real money in a way that shortcuts the simulation. If cosmetics are introduced later, they must not touch economy balance. No loot boxes, no energy timers, no pay-to-skip waiting.

**Store policy (if ever):** cosmetics only, priced in real money, never in-game advantage, clearly labeled "cosmetic — no gameplay effect." Any monetization change requires a design review and a §33 entry.

---

## 31. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Scope creep | High | High | One neighborhood, one job framework, hard cut line §22.5 | Design |
| Too many bespoke job systems | Med | High | One configurable employment framework driven by JSON | Eng |
| Economy instability | Med | High | Bounded price deltas, seeded RNG, invariant tests | Eng |
| Art cost | High | Med | Modular tilesets, reusable kits, one palette | Art |
| NPC performance cost | Low | Med | Two-tier simulation, aggregate off-screen behavior | Eng |
| Save corruption | Low | High | Versioned schema, migrations, rolling backups, export | Eng |
| Feels like a spreadsheet | Med | High | Movement, character, sound, visible world feedback first | Design |
| Real-world inaccuracy | Low | Med | Fictional setting, configurable values, no factual claims | Design |
| Cultural flattening | Med | High | Filipino writers/artists review all content; specificity over stereotype | Design |
| Title search collision (common word) | High | Med | Subtitle + domain/handle strategy (§32.6) | Product |
| Solo-dev burnout | Med | High | Weekly demo cadence, cut line, no milestone leaves main broken | All |

---

## 32. Naming and Branding

### 32.1 Naming criteria

Filipino identity, personal agency, building a future, everyday life, one word, easy to type, available as a domain and handle.

### 32.2 Title shortlist (rated)

| Title | Meaning | Why it works | Risk | Rating |
|---|---|---|---|---|
| **Diskarte** | Resourcefulness, street-smart improvisation | The thesis of the entire game in one word; instantly understood by Filipinos; works as a verb in marketing | Widely used in PH business culture; needs subtitle for search | ★★★★★ |
| **Kita** | "To see/meet" and "earnings" | Perfect double meaning for a life-and-income sim; short and warm | Common word, weak search distinctiveness | ★★★★☆ |
| **Ahon** | To rise, to ascend | Emotional arc of the whole game; strong logo potential | Slightly aspirational, less playful | ★★★★☆ |
| **Sikap** | Diligence, effort | Names the core mechanic honestly | Can read as a motivational poster | ★★★☆☆ |
| **Puhunan** | Capital, investment | Owns the economic identity | Sounds like a finance app | ★★★☆☆ |
| **Hanapbuhay** | Livelihood | Unmistakably Filipino, warm, specific | Long, harder to type | ★★★☆☆ |

### 32.3 Recommendation (confirmed)

Lead with **DISKARTE**. It states the player fantasy in one word, doubles as a design pillar, and gives marketing a verb ("diskarte your way out"). **Decision: keep DISKARTE as the lead title** (see §33, Q1 — closed).

### 32.4 Tagline options

- Start with what you have. Build what comes next. *(lead)*
- Walang shortcut. (No shortcuts.)
- Every peso is a decision.
- You are not handed a life. You build one.

### 32.5 Naming test (for subtitle/tagline, not the lead title)

Run the subtitle + tagline past 20 Filipino players aged 16–35: recall after one exposure, assumed genre, and emotional read. Pick the one where the assumed genre matches "life sim" without explanation.

### 32.6 Search & domain strategy (NEW — solves the "common word" problem)

Because "diskarte" is a common PH word, the brand needs a modifier everywhere search matters:

- **Full display name:** `DISKARTE — Buhay at Hanapbuhay` (store listings, page title, SEO).
- **Page title:** `Diskarte — Buhay at Hanapbuhay | Filipino Life Sim`.
- **Domain priority:** `diskarte.game` → `playdiskarte.com` → `diskarte.ph`. Check all three; buy the first available.
- **Handles:** `@diskarte.game` (X/Instagram/TikTok/YouTube) — consistent across platforms.
- **Repo / package:** `diskarte` (short, internal). Public URL uses the full display name.
- **Logo lockup:** `DISKARTE` wordmark + small subtitle `BUHAY AT HANAPBUHAY` underneath. Never the wordmark alone in store art.

This keeps the one-word punch while owning search.

---

## 33. Open Questions and Decision Log

| # | Question | Owner | Status |
|---|---|---|---|
| 1 | Final title: Diskarte vs Kita vs Ahon | Product | **Closed — DISKARTE** (subtitle strategy §32.6) |
| 2 | Pay cycle: semi-monthly only, or weekly for daily-wage jobs | Design | **Closed — both** (weekly for daily-wage, §12.7) |
| 3 | Should documents expire and require renewal | Design | Leaning yes, post-MVP |
| 4 | Death/failure states: soft only, or bankruptcy ending | Design | Open — soft only for v0.1 |
| 5 | Voice and audio budget | Art | Open — placeholder ambience for MVP |
| 6 | Cloud saves at launch or after v0.1 | Tech | Post-MVP |
| 7 | Static host: GitHub Pages vs Netlify vs Vercel | Tech | Open — pick at M1, record here |
| 8 | License: MIT vs proprietary | Product | Open — scaffold defaults to MIT |

Decisions are recorded with date, rationale, and the section affected. Anything that changes Sections 1–5 requires a design review.

**Decision log template** (`docs/decision-log.md`):

```md
## YYYY-MM-DD — <Title>
- **Decision:** <one line>
- **Rationale:** <why, with alternatives considered>
- **Affects:** <GDD sections / code paths>
- **Owner:** <name/role>
```

---

## 34. Final Product Definition

DISKARTE is a Filipino life and economic simulation in which players begin with different backgrounds and limited resources, then shape a future through everyday decisions, employment, education, entrepreneurship, relationships, and asset ownership.

The first release does not simulate a country. It proves one living neighborhood and one honest journey from broke to employed.

The defining experience:

**You are not handed a successful life. You are given the freedom to build one.**

---

## Appendix A: Glossary

- **Barangay** — the smallest local government unit in the Philippines; a neighborhood-scale community.
- **Sari-sari store** — a small neighborhood variety store, often run from a home window.
- **Karinderya** — a small eatery serving affordable home-style meals.
- **Pandesal** — a soft Filipino bread roll, a standard breakfast item.
- **Diskarte** — resourcefulness; the ability to find a way with what is available.
- **Centavo** — one hundredth of a peso; the base unit of money in code.
- **Silog** — a Filipino breakfast plate (sinangag + itlog + ulam).
- **Lugaw** — Filipino rice porridge.
- **Jeepney** — iconic Philippine public transport vehicle.
- **Tricycle** — three-wheeled motorized transport for short trips.
- **Hanapbuhay** — livelihood; how one earns a living.
- **Ahon** — to rise, to ascend.
- **Kita** — to see/meet; also earnings/income.
- **Puhunan** — capital; the money invested to start something.
- **POI** — point of interest (a place the player can interact with).

---

## Appendix B: Content Examples (JSON contracts)

All content in `src/data/*.json` is validated by Zod schemas in `src/data/schemas.ts`. Run `npm run validate:content` before every PR.

**`items.json` (excerpt):**

```json
{
  "id": "item_pandesal",
  "name": "Pandesal",
  "category": "food",
  "basePriceCentavos": 1500,
  "effects": { "hunger": 25 },
  "durationMinutes": 15,
  "vendors": ["shop_bakery"]
}
```

**`jobs.json` (excerpt):**

```json
{
  "id": "job_retail_assistant",
  "title": "Retail Assistant",
  "employerId": "npc_aling_rosa",
  "industry": "retail",
  "locationId": "poi_sari_sari",
  "payCentavosPerDay": 55000,
  "payFrequency": "semi_monthly",
  "hoursPerDay": 8,
  "requires": { "educationTier": 1, "documents": ["doc_barangay_clearance", "doc_resume"] },
  "skillMatch": "communication",
  "trainingDays": 1,
  "promotion": { "title": "Senior Clerk", "payCentavosPerDay": 63000 }
}
```

**`documents.json` (excerpt):**

```json
{
  "id": "doc_barangay_clearance",
  "name": "Barangay Clearance",
  "sourcePoiId": "poi_barangay_hall",
  "costCentavos": 15000,
  "durationMinutes": 30,
  "waitDays": 0
}
```

Rules: IDs are `snake_case` with a type prefix. Money is always integer centavos. No floats. New content = new JSON + schema pass, never code changes.

---

## Appendix C: Backlog Template

```md
## <Milestone> — <Feature>
- **As a** <player type>, **I want** <goal>, **so that** <value>.
- **Acceptance:** <observable criteria>
- **Data:** <JSON files touched>
- **Save-compat:** <schema change? migration?>
- **Test plan:** <unit / integration / manual>
- **Flags:** <feature flag name>
```

Prioritize by milestone (§24), then Must → Should. Every backlog item maps to a §25 acceptance criterion or is explicitly post-MVP.

---

## Appendix D: Playtest Script (5 players, think-aloud)

**Setup:** Fresh save, Normal difficulty, no designer in the room. Observer takes notes only. Record (with consent) or timestamp friction points.

**Tasks (in order, no hints unless stuck >3 min):**
1. Create a character. (Time it — target <90s.)
2. Buy breakfast. (Did they find the bakery? Did they understand hunger?)
3. Find a job and read its requirements. (Did they understand documents cost money/time?)
4. Get one document. (Did they budget? Did they check the ledger?)
5. Apply for a job. (Did they understand the odds breakdown?)
6. Get hired and work one shift. (Did they understand pay timing?)
7. Save, close, reload. (Did they trust it worked?)

**Exit questions:**
- "How do you earn money in this game?" (confusion check)
- "What would you do next if you kept playing?" (agency check)
- "Would you start a second character? Why/why not?" (replay check)

Log every friction point as a `playtest` GitHub issue with timestamp + task number.

---

## Appendix E: GitHub Repo Setup Checklist

Use this when creating the public repo (see §20.8):

- [ ] Create repo `diskarte`, **public**, description: "Diskarte — Buhay at Hanapbuhay. A Filipino life & economic sim. Start with what you have. Build what comes next."
- [ ] Push `main` with scaffold (M1). Confirm CI green.
- [ ] Enable GitHub Pages (or chosen host, §33 Q7) from `main` / `dist`.
- [ ] Add topics: `game`, `life-sim`, `philippines`, `phaser`, `react`, `typescript`.
- [ ] Add `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `.github/` templates.
- [ ] Set CODEOWNERS for `core/finance`, `core/economy`, `persistence`.
- [ ] Create milestone labels `m1`–`m9` + `must`/`should`/`blocked`/`playtest`.
- [ ] Create M1 milestone in GitHub Issues with §24 exit criteria as checklist.
- [ ] Pin the GDD (`docs/GDD.md`) and playtest script (Appendix D) to the repo wiki or Discussions.

---

**Document status:** GDD v2.0 — perfected baseline and MVP specification
**Working title:** DISKARTE — *Buhay at Hanapbuhay*
**Next production step:** Run the M1 scaffold (`npm install && npm run dev`), confirm 60fps empty scene + green tests, then build M2 movement.
