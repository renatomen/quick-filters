# Quick Filters

Start with [engineering practices](docs/engineering/practices.md) and [architecture](ARCHITECTURE.md). The [workflow plan](docs/plans/2026-12-13-1148-chore-development-workflow-plan.md) sets the rollout order. The [ledger](docs/build-log.md#development-workflow-2026-12-13) records progress. Older plans and dated findings describe history.

**Feature freeze:** finish the baseline repairs before adding behaviour. Verify the latest integrated SHA on [GitHub](https://github.com/renatomen/quick-filters/actions) and [SonarQube](https://sonarcloud.io/dashboard?id=renatomen_quick-filters). Only green Linux checks, a computed passing gate and zero open issues on that same revision lift the freeze.

- Agree an example, see the intended failure, make it pass and integrate one small increment. Use the [local ATDD rules](compound-packs/atdd/examples.md) declared in [compound.yaml](compound.yaml).
- Use Node 22.12+ on the 22 line. Run `npm ci`, `npm run build`, `npm run lint`, `npm run test:unit`, `node --test test/sonar/verdict.test.mjs` and `npm run test:coverage`. Run `npm run test:acceptance` only on an isolated display. Linux CI provides one.
- Start from published `main`. Keep unrelated local work, personal vaults, credentials and `.compound-engineering/` untouched. Stage explicit paths. Owner authorship only. Never add agent attribution to commits or PRs. Push and merge only within the owner's authorization. Releases require a separate owner decision.

## Review guidelines

Read [SECURITY.md](SECURITY.md) and the [threat model](docs/threat-model.md) when reviewing changes. Trace vault data and contributor-controlled inputs to any new rendering, save, network or credential boundary.

Use the native Codex GitHub app for advisory review. Flag changes that weaken an example, bypass a required job, hide a SonarQube finding or use untrusted code with scan credentials. Check for private Bases access outside `src/bases/`, writes while switching and selectors outside the concrete driver. Name the affected behaviour and a way to reproduce it. No review receipt, bot response or extra CI review job is required.
