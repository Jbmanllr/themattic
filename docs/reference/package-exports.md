# Package Exports

Public entry points declared in `packages/core/package.json#exports` for `@themattic/core`.

**Core** requires Node.js `>=20.18.0` and declares zero runtime dependencies and zero `peerDependencies`.

## `@themattic/core`

```css
@import "@themattic/core";
```

Resolves to `./core.css` under both the `style` and `default` export conditions, and through the package's legacy `"style"` field.

Loads the complete **Core** CSS layer: Tailwind v4 `@theme` bindings, `@custom-variant dark (&:is(.dark *))`, `@layer base` defaults, `@layer components` finish and contextual **Surface** rules, and axis-aware spacing `@utility` definitions.

Follow the import order in [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade). If a strict SSR bundler cannot resolve the root specifier, use [`@themattic/core/core.css`](#thematticcorecorecss).

Concept: [Core](../learn/01-why-themattic.md#core) and [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade).

## `@themattic/core/core.css`

```css
@import "@themattic/core/core.css";
```

Resolves directly to `./core.css`.

Loads the same **Core** CSS layer as [`@themattic/core`](#thematticcore) using an explicit `.css` subpath. Use this entry point when a bundler or SSR configuration (such as strict Next.js Turbopack setups) requires an explicit CSS file specifier instead of a package root import.

Concept: [Core](../learn/01-why-themattic.md#core) and [Stylesheet cascade](../learn/03-themes-and-presets.md#stylesheet-cascade).

## `@themattic/core/themes/*.css`

```css
@import "@themattic/core/themes/linear.css";
```

Wildcard export mapping `./themes/*.css` to the 23 standalone **Preset** CSS files shipped in `packages/core/themes/`.

Each file declares complete light (`:root`) and dark (`.dark`) custom properties for one **Preset**. See [Presets](./presets.md) for each file's **Surface** coverage and required font packages.

**Core** ships zero font binaries. Load any required `@fontsource*` packages before importing the **Preset** file.

Concept: [Preset](../learn/03-themes-and-presets.md#preset) and [Consumer-owned fonts](../learn/03-themes-and-presets.md#consumer-owned-fonts).

## `@themattic/core/rules.json`

```ts
import rules from "@themattic/core/rules.json" with { type: "json" }

export const schemaVersion: number = rules.schemaVersion
export const adaptedFiles: string[] = Object.keys(rules.files)
export const upstreamComponents: string[] = Object.keys(
  rules.upstream.components
)
```

Resolves to `./rules.json`, the structured token-level rule catalog read by [`themattic sync`](./cli.md#themattic-sync).

The JSON object contains three top-level fields:

- `schemaVersion`: integer schema identifier, currently `1`.
- `upstream`: pinned shadcn/ui Base Nova metadata (`repo`, `style`, `shadcnVersion`, `commit`, `date`, `config`, and `components`, a map of 58 **Stock component** filenames to `sha256:` content hashes).
- `files`: map of 46 adapted **Stock component** filenames to ordered rule arrays (`key`, optional `match`, `remove`, `replace`, `add`, and optional deprecated `alternatives`). The remaining 12 **Stock components** require no class rewrites and pass through with only the generated banner.

`themattic sync` validates `rules.json` at startup and throws a usage error (exit code `2`) if `schemaVersion` is not `1` or any rule entry is malformed.

Concept: [Token-level sync](../learn/02-stock-and-sync.md#token-level-sync) and [Synced adapter](../learn/02-stock-and-sync.md#synced-adapter).

## `@themattic/core/package.json`

```ts
import pkg from "@themattic/core/package.json" with { type: "json" }

export const coreName: string = pkg.name
export const coreVersion: string = pkg.version
```

Resolves to `./package.json`.

Exposes standard package metadata (`name`, `version`, `license`, `engines`, `bin`, `exports`, and `files`) for tooling, version inspection, and build checks without relying on deep internal paths.

Concept: [Core](../learn/01-why-themattic.md#core).
