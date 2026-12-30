# Contributing to DISKARTE

Thanks for helping build Diskarte. This repo is the living implementation of [`docs/GDD.md`](docs/GDD.md) — read it first; the GDD is the source of truth for intent, and code is how we honor it.

## Before you start

1. Read the GDD, especially §20 (Project Foundation) and the MVP scope.
2. Check open issues and the project board so you don't duplicate work.
3. For anything non-trivial, open an issue describing the change before writing code.

## Setup

```bash
npm install
npm run dev
```

## Branching

- `main` is protected — always branch from it.
- Branch names: `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Keep branches small and single-purpose. One branch = one clear goal.

## Definition of Done

- [ ] `npm run typecheck` passes.
- [ ] `npm run lint` passes.
- [ ] `npm test` passes (add tests for new behavior).
- [ ] `npm run validate:content` passes if data changed.
- [ ] No money is ever represented as a plain `number`.
- [ ] The ledger records every transaction.
- [ ] Playtested in a real browser (not just unit tests).

## Pull requests

- Title: imperative, specific (`Add weekly price drift`).
- Body: what changed, why, and how you verified it (screenshot or steps).
- Reference the issue it closes.
- Keep diffs reviewable. Large PRs get large review latency.

## Commit style

Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.

## Code of conduct

Be kind, be direct, assume good intent. Harassment and personal attacks are not tolerated. For the full policy see the [Contributor Covenant](https://www.contributor-covenant.org/).

## Need help?

Open a GitHub Discussion or an issue tagged `question`.
