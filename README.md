# DISKARTE — Buhay at Hanapbuhay

A single-player Filipino life & economic simulation set in a fictional, parallel-universe Philippines. You start with **₱5,000**, no family help, and one barangay to build a life in.

> Start with what you have. Build what comes next.

## Status

**Title screen & character creation (GDD §4.1–4.2):** pick a name, a starting
background (6 options with distinct cash, education, skills and obligations) and a
difficulty (Easy ₱10,000 → Survival ₱500). Randomize button included.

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
