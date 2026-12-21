# Stock components and sync

**Core** keeps upstream shadcn/ui Base Nova code separate from generated token hooks so you never hand-edit generated component files or lose changes on upstream upgrades.

## Stock component

Running the shadcn CLI directly into `src/components/ui/` mixes upstream code with styling edits. Updating a component later overwrites local changes or forces manual file-by-file merges.

A **Stock component** is an unmodified upstream shadcn/ui Base Nova `.tsx` file kept in a dedicated source directory (by default `stock/`). **Core** reads **Stock components** as input and never mutates them. Your application code does not import from `stock/`.

Keeping **Stock components** in `stock/` separate from `src/components/ui/` lets upstream updates replace files in `stock/` cleanly without touching application imports:

```text
stock/                 # Unmodified upstream shadcn/ui Base Nova files (input only)
  button.tsx
  card.tsx
src/components/ui/     # Generated output directory imported by your application
  button.tsx
  card.tsx
```

To keep unused stock utility classes out of your CSS bundle, see [Exclude Stock components from Tailwind CSS v4](../guides/configure-tailwind-sources.md).

**Core** tracks 58 canonical Base Nova **Stock components** in [`@themattic/core/rules.json`](../reference/package-exports.md#thematticcorerulesjson).

## Synced adapter

A **Stock component** uses fixed Tailwind utilities such as `h-8`, `px-2.5`, and `rounded-xl`. Those utilities ignore **Core**'s CSS custom properties.

A **Synced adapter** is the generated `.tsx` component file produced by [`themattic sync`](../reference/cli.md#themattic-sync) in your output directory (by default `src/components/ui/`). Your application keeps importing components from `@/components/ui/*` as usual.

Every **Synced adapter** satisfies three guarantees:

1. It begins with a generated header banner marking it as owned by [`themattic sync`](../reference/cli.md#themattic-sync) (see the [CLI reference](../reference/cli.md#themattic-sync) for the exact banner format).
2. It replaces fixed styling utilities with CSS token hooks while keeping the exact React props, exports, and `data-slot` attributes of the **Stock component**.
3. It preserves Tailwind utility merging through `cn`, so any local `className` prop overrides the token hook on that instance.

```tsx
// fold-start
import { Button } from "@/components/ui/button"

export function ActionRow() {
  return (
    <div className="flex gap-2">
      {/* fold-end */}
      <Button size="sm">Save</Button>
      <Button size="sm" variant="outline" className="rounded-none px-6">
        Cancel
      </Button>
      {/* fold-start */}
    </div>
  )
}
// fold-end
```

Any file in [`--out`](../reference/cli.md#--out) without the generated banner is treated as hand-authored and is never overwritten or deleted by [`themattic sync`](../reference/cli.md#themattic-sync).

## Token-level sync

Verbatim string replacement breaks as soon as Prettier reorders Tailwind classes, an application enables `rtl: true` logical utilities, or an author adds a utility class to a **Stock component**.

**Token-level sync** parses each `.tsx` **Stock component** with a bundled pure-JS `@babel/parser` and applies structured class-list rules from [`@themattic/core/rules.json`](../reference/package-exports.md#thematticcorerulesjson). Each rule targets a named JSX or `cva` class-list site and matches, removes, replaces, or adds individual utility tokens instead of comparing full class strings.

This approach has four properties:

- **Format resilience:** Reordered classes, extra unrelated utilities, custom `cn` import paths, no-substitution template literals, and RTL logical equivalents match without error.
- **Fail-closed writes:** If any required utility token is missing or a class-list site matches more than once, [`themattic sync`](../reference/cli.md#themattic-sync) aborts the entire batch before writing any files and prints a per-file, per-site token diff to stderr.
- **Explicit overwrites:** Updating existing banner-marked **Synced adapters** requires [`--replace`](../reference/cli.md#--replace).
- **Read-only CI verification:** Passing [`--check`](../reference/cli.md#--check) verifies drift, protected file conflicts, and stale generated files without writing to disk.

```bash
pnpm exec themattic sync --from stock --out src/components/ui --replace
pnpm exec themattic sync --from stock --out src/components/ui --check
```

See the [CLI reference](../reference/cli.md#themattic-sync) for every flag ([`--from`](../reference/cli.md#--from), [`--out`](../reference/cli.md#--out), [`--check`](../reference/cli.md#--check), [`--replace`](../reference/cli.md#--replace), [`--prune`](../reference/cli.md#--prune), [`--help`](../reference/cli.md#--help), [`--version`](../reference/cli.md#--version)) and exact exit codes.

<details>
<summary>Orphan files and deprecation transitions</summary>

When you delete a **Stock component** from [`--from`](../reference/cli.md#--from), its generated **Synced adapter** remains in [`--out`](../reference/cli.md#--out) as a stale banner-marked orphan. Passing [`--check`](../reference/cli.md#--check) fails when stale banner-marked orphans exist. Run [`themattic sync`](../reference/cli.md#themattic-sync) with [`--prune`](../reference/cli.md#--prune) (without [`--check`](../reference/cli.md#--check)) to remove banner-marked orphans. Hand-authored files without the banner are never touched.

Rules in [`@themattic/core/rules.json`](../reference/package-exports.md#thematticcorerulesjson) can declare deprecated fallback alternatives to cover upstream shadcn/ui class changes across minor releases. When a **Stock component** matches a deprecated fallback, [`themattic sync`](../reference/cli.md#themattic-sync) writes a warning to stderr and still generates the **Synced adapter** (see [`themattic sync`](../reference/cli.md#themattic-sync) and [`@themattic/core/rules.json`](../reference/package-exports.md#thematticcorerulesjson) for exit codes and rule schema details).

</details>

## Next

- Continue to [Themes and Presets](03-themes-and-presets.md) to supply CSS custom properties to your **Synced adapters** and load matching fonts.
- For CI setup, see [Sync Stock components in CI](../guides/sync-components-in-ci.md) and [Configure Tailwind CSS v4 sources](../guides/configure-tailwind-sources.md).
