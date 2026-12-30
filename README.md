# DISKARTE — Buhay at Hanapbuhay

A single-player Filipino life & economic simulation set in a fictional, parallel-universe Philippines. You start with **₱5,000**, no family help, and one barangay to build a life in.

> Start with what you have. Build what comes next.

## Status

**M1 foundation** — playable prototype of the core loop: walk the barangay, watch the clock, manage needs, and see the ledger. Full design lives in [`docs/GDD.md`](docs/GDD.md).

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
                inventory, needs, career, business, npc, events, rng
  data/         Static content (JSON) + Zod schemas
  state/        Zustand store wiring domain services together
  persistence/  Save/load
  ui/           React components (HUD, panels, canvas host)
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
