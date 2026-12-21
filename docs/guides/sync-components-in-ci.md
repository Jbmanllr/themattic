# Check synced components in CI

Run [`themattic sync`](../reference/cli.md#themattic-sync) with [`--check`](../reference/cli.md#--check) in continuous integration to catch drift, hand-authored file collisions, and stale orphan files before merging.

## What it assumes

- [Stock component](../learn/02-stock-and-sync.md#stock-component)
- [Synced adapter](../learn/02-stock-and-sync.md#synced-adapter)
- [Token-level sync](../learn/02-stock-and-sync.md#token-level-sync)
- Node.js `>=20.18.0` and [`@themattic/core`](../reference/package-exports.md#thematticcore) installed in `devDependencies`.

## Steps

### 1. Add sync and check scripts to `package.json`

Define a write script using [`--replace`](../reference/cli.md#--replace) and [`--prune`](../reference/cli.md#--prune). Define a read-only check script using [`--check`](../reference/cli.md#--check).

Do not combine [`--check`](../reference/cli.md#--check) with [`--replace`](../reference/cli.md#--replace) or [`--prune`](../reference/cli.md#--prune). [`themattic sync`](../reference/cli.md#themattic-sync) rejects that combination with exit code `2`.

```json
{
  "scripts": {
    "ui:sync": "themattic sync --from stock --out src/components/ui --replace --prune",
    "ui:check": "themattic sync --from stock --out src/components/ui --check"
  }
}
```

### 2. Run the read-only check locally

Run `ui:check` before pushing changes.

```bash
pnpm run ui:check
```

If [`themattic sync`](../reference/cli.md#themattic-sync) exits with `1`, fix any reported source mismatch and run `pnpm run ui:sync`. If it exits with `2`, fix the CLI arguments, paths, or [`@themattic/core/rules.json`](../reference/package-exports.md#thematticcorerulesjson) input (see exit codes in [`themattic sync`](../reference/cli.md#themattic-sync)).

### 3. Re-sync after changing or removing Stock components

After adding, editing, or removing a file in `stock/`, run [`themattic sync`](../reference/cli.md#themattic-sync) with [`--replace`](../reference/cli.md#--replace) and [`--prune`](../reference/cli.md#--prune), then confirm with [`--check`](../reference/cli.md#--check).

[`--replace`](../reference/cli.md#--replace) updates banner-marked [Synced adapters](../learn/02-stock-and-sync.md#synced-adapter) in [`--out`](../reference/cli.md#--out). [`--prune`](../reference/cli.md#--prune) removes stale banner-marked orphans ([token-level sync](../learn/02-stock-and-sync.md#token-level-sync)).

```bash
pnpm exec themattic sync --from stock --out src/components/ui --replace --prune
pnpm exec themattic sync --from stock --out src/components/ui --check
```

### 4. Add the check step to GitHub Actions

Execute `pnpm run ui:check` on pull requests and branch pushes.

```yaml not-code
- name: Check Synced adapters
  run: pnpm run ui:check
```

## Complete result

GitHub Actions workflow (`.github/workflows/ui-sync.yml`):

```yaml not-code
name: Check Synced adapters

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  ui-sync:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up pnpm
        uses: pnpm/action-setup@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "24"
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Check Synced adapters
        run: pnpm run ui:check
```
