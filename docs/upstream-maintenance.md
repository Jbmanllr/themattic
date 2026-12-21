# Upstream shadcn/ui Base Nova Maintenance

**Core** (`@themattic/core`) targets upstream [shadcn/ui](https://github.com/shadcn-ui/ui) `base-nova` **Stock components** stored in [`packages/core/stock/`](../packages/core/stock/) and pinned in [`packages/core/gen/upstream.json`](../packages/core/gen/upstream.json). Every generated [`packages/core/rules.json`](../packages/core/rules.json) (`schemaVersion: 1`) records the pinned upstream repository, style, CLI version, 40-character commit SHA, ISO date, canonical `components.json` config, and LF-normalized UTF-8 `sha256:` digests for all tracked Stock components.

## Automated upstream drift detection

[`.github/workflows/upstream-watch.yml`](../.github/workflows/upstream-watch.yml) runs non-blocking every Monday at `08:00 UTC` (and manually via `workflow_dispatch`, with an optional `include_ignored` input defaulting to `false`):

- Fetches the live `base-nova` registry index once per run via `shadcn/registry` and materializes both canonical (`rtl: false`) and `rtl: true` component trees through the shared consumer-faithful materializer ([`packages/core/gen/upstream-fetch.mjs`](../packages/core/gen/upstream-fetch.mjs)).
- Retries transient upstream failures 3× with exponential backoff; if retries fail, the job exits non-zero without mutating any GitHub issues.
- Runs **Core**'s sync engine (`syncDirectory` in [`packages/core/src/sync.mjs`](../packages/core/src/sync.mjs)) in-process against both canonical and `rtl: true` outputs (the bundled `dist/cli.mjs` is verified separately on every PR by `cli.test.mjs` and on release by `pnpm test:pack`) and classifies drift into three tiers:
  - **Tier A (Breaking sync):** One or more Stock components fail `themattic sync` on canonical or `rtl: true` output, or a tracked Stock component was removed upstream.
  - **Tier B (Non-breaking digest drift):** Upstream file digests changed, but both canonical and `rtl: true` `themattic sync` passes cleanly.
  - **Tier C (New upstream component):** A new `registry:ui` component appeared in `base-nova` outside the tracked set and outside `upstream.json`'s `ignored` allowlist.
- Maintains a single rolling GitHub issue labeled `upstream-drift` deduplicated via `<!-- drift-fingerprint: <sha256> -->`:
  - Quietly updates the issue body on Tier B-only changes.
  - Posts a notification comment only when Tier A or Tier C changes.
  - Performs a complete no-op when the fingerprint is unchanged.
  - Auto-closes the rolling issue once drift returns to zero.
  - Never opens automated pull requests.

## 6-step maintainer upgrade runbook

1. **Triage the rolling `upstream-drift` issue.**
   Review Tier A token diffs, Tier B digest updates, and any Tier C new components. For Tier C items that do not belong in Core's surface/control token scope, add them to `ignored` in [`packages/core/gen/upstream.json`](../packages/core/gen/upstream.json) with a one-line rationale instead of tracking them.

2. **Preview and refresh Stock components locally.**
   Inspect upstream diffs first with a dry run, then apply targeted or full refreshes using the maintainer CLI:

   ```bash
   pnpm --filter @themattic/core stock:update --dry-run
   pnpm --filter @themattic/core stock:update --components button,dialog
   # Or add a new component from base-nova:
   pnpm --filter @themattic/core stock:update --add <component-name>
   # Optional explicit pin overrides:
   pnpm --filter @themattic/core stock:update --commit <40-char-sha> --date <YYYY-MM-DD>
   ```

3. **Update Core token rules and declare bounded transitions when needed.**
   - Update [`packages/core/gen/prepare.mjs`](../packages/core/gen/prepare.mjs), [`packages/core/gen/actions.mjs`](../packages/core/gen/actions.mjs), [`packages/core/gen/fields-rules.mjs`](../packages/core/gen/fields-rules.mjs), [`packages/core/gen/surfaces.mjs`](../packages/core/gen/surfaces.mjs), or [`packages/core/gen/zones.mjs`](../packages/core/gen/zones.mjs) (`SURFACE_HOSTS`) for any changed or newly added Stock classes.
   - If an upstream token rename breaks existing consumers on the previous `base-nova` snapshot and you want to ship a non-breaking patch within the current `0.x` minor, declare a declarative token delta in [`packages/core/gen/transitions.mjs`](../packages/core/gen/transitions.mjs) (`{ targetMatch?, deprecatedIn, removeIn, note, match?, remove?, replace?, add? }`, with `targetMatch` required when a `(file, key)` has multiple rules).
   - Transitions are strictly bounded: max **2** alternatives per `(file, key)` site rule, at most **one `0.x` minor release window** (e.g. `deprecatedIn: "0.1.1"` → `removeIn: "0.2.0"`), declarative token deltas only, and strictly fail-closed on structural or primitive breaks.

4. **Regenerate and run full local verification.**

   ```bash
   pnpm gen
   pnpm check
   pnpm build
   pnpm exec playwright test packages/core/tests
   pnpm test:pack
   ```

5. **Bump `@themattic/core` version and prune expired transitions.**
   Update `version` in [`packages/core/package.json`](../packages/core/package.json) according to the `^0.x.y` release cadence below. On every minor bump (`0.x.0`), remove any transitions in `packages/core/gen/transitions.mjs` whose `removeIn <= version` (unit tests enforce `removeIn > package.json version`) and re-run `pnpm gen` + `pnpm check`. Any `shadcn` CLI bump must keep `package.json#dependencies.shadcn`, `packages/core/package.json#devDependencies.shadcn`, and `packages/core/gen/upstream.json#shadcnVersion` aligned, and any PR touching `package.json` or `packages/core/package.json` requires a `Quality-change:` trailer (see [`docs/testing.md`](./testing.md)).

6. **Tag and publish via npm OIDC Trusted Publishing.**
   Merge the PR to `main`, then create and push the matching Core release tag:

   ```bash
   git tag core-v0.1.1
   git push origin core-v0.1.1
   ```

   [`.github/workflows/publish-core.yml`](../.github/workflows/publish-core.yml) runs clean-cache `pnpm test:pack` and the Node `20.18+` zero-TypeScript CLI smoke test before packing via `pnpm --filter @themattic/core pack` (rewriting `workspace:*` and `catalog:` devDependencies) and publishing the tarball via `npm publish <tarball>.tgz --provenance --access public` inside the protected `npm-release` GitHub Environment. Manual `workflow_dispatch` runs default to `dry_run: true`, exercising `verify` and `verify-node20` without queuing `npm-release`.

   > **Initial `0.1.0` bootstrap note:** Because npm requires a package to exist before binding a Trusted Publisher, run `publish-core.yml` via `workflow_dispatch` with `dry_run: true` on `main` first to verify clean-cache `pnpm test:pack` and the Linux Node `20.18` zero-TypeScript CLI smoke test. Then pack and publish `0.1.0` interactively once with maintainer 2FA (`pnpm --filter @themattic/core pack --pack-destination "$TMPDIR"` followed by `npm publish "$TMPDIR"/themattic-core-0.1.0.tgz --access public`), bind `publish-core.yml` as Trusted Publisher (`npm-release` environment, **explicitly checking `Allow npm publish`** because post-September-2026 Trusted Publisher configs default to `npm stage publish` only), validate an OIDC `0.1.1` tag publish within 2 days, and disable token-based publishing.

## `^0.x.y`-aligned patch vs minor release cadence

Under npm semver rules, caret ranges on `0.x` versions (`"@themattic/core": "^0.1.0"`) automatically accept **patch** updates (`0.1.y`) while pinning below the next **minor** (`<0.2.0`). Release bumps align strictly with consumer compatibility:

| Release kind            | Version bump      | When to use                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patch** (`0.x.y`)     | `0.1.0` → `0.1.1` | Non-breaking CSS/theme fixes, Tier B Stock refreshes that do not break existing synced consumers, new Tier C component rules, and minor upstream token renames covered by a bounded `alternatives` transition in `packages/core/gen/transitions.mjs` (emitting a non-failing stderr deprecation warning until `0.(x+1).0`). |
| **Minor** (`0.(x+1).0`) | `0.1.x` → `0.2.0` | Breaking Tier A structural or primitive changes in Stock components that cannot be bridged with a declarative token delta, removal of expired `alternatives` (`removeIn: "0.2.0"`), or breaking changes to `--tm-*` tokens / CLI flags.                                                                                     |
