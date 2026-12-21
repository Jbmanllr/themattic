# Studio workflows

Editing a **Theme** across light mode, dark mode, **Palettes**, and **Surface plans** spans multiple sessions and teammates. **Studio** separates your live editing state from portable snapshots and consumer CSS exports.

## Draft

While refining a **Theme** in **Studio**, you switch **Presets**, layer a **Palette**, tune light and dark tokens, adjust **Surface plans**, and unlink spacing axes. Without structured session persistence and history, a browser reload or wrong edit would force starting over.

A **Draft** is your single active working state in **Studio**. It stores six fields:

- `source`: either a named **Preset** (`{ "kind": "preset", "name": "..." }`) or an imported **Theme** (`{ "kind": "imported", "theme": { "light": ..., "dark": ... } }`).
- `palette`: the active **Palette** name, or `""` when using the source's own colors.
- `mode`: the active preview mode (`"light"` or `"dark"`).
- `edits`: in-progress CSS token overrides for both `light` and `dark` modes.
- `surfacePlans`: optional per-**Palette** **Surface plan** state, including whether **Generated mode** (`enabled: true`) or **Tokens mode** (`enabled: false`) is active.
- `links`: optional spacing-axis link flags (`spacing`, `padding`, `gap`) when an axis pair is unlinked.

**Studio** autosaves the active **Draft** to browser storage. It tracks up to 80 steps of undo and redo history, coalescing rapid slider drags and typing within 650 ms. You can also toggle a preview of the unmodified base **Theme**. Switching to a different **Preset** starts a fresh **Draft** for that **Preset** while keeping the previous **Draft** in undo history. If stored browser data cannot be parsed on reload, **Studio** saves the raw payload to recovery storage (up to 256 KB) and pauses autosave rather than overwriting it.

```json
{
  "source": {
    "kind": "preset",
    "name": "Linear"
  },
  "palette": "",
  "mode": "dark",
  "edits": {
    "light": {
      "radius": "0.375rem"
    },
    "dark": {
      "primary": "oklch(0.68 0.17 265)"
    }
  },
  "links": {
    "padding": false
  }
}
```

## Project

Exporting `theme.css` or `shadcn.css` flattens a **Draft** into resolved CSS custom properties. Re-importing that CSS restores the final values, but it cannot recover which **Preset** or **Palette** you started from, your **Surface plan** base, accent, contrast, and relative **Role** rules, or your spacing-axis link flags. Browser storage also stays confined to one browser profile.

A **Project** (`themattic.json`) is a portable, lossless JSON snapshot of a **Draft** exported from **Studio** (**Export → Files → Editable project**). It wraps the **Draft** in a versioned envelope (`"format": "themattic.project"`, `"version": 1`). When you reopen a **Project** through **Import** in the toolbar, **Studio** validates the **Preset** name, **Palette** name, **Surface plan** graph (rejecting cycles), and every CSS declaration before replacing the active **Draft**.

```json
{
  "format": "themattic.project",
  "version": 1,
  "draft": {
    "source": {
      "kind": "preset",
      "name": "Linear"
    },
    "palette": "",
    "mode": "dark",
    "edits": {
      "light": {
        "radius": "0.375rem"
      },
      "dark": {
        "primary": "oklch(0.68 0.17 265)"
      }
    },
    "links": {
      "padding": false
    }
  }
}
```

Alongside `themattic.json`, **Studio** exports three consumer outputs from the active **Draft** (see [Export a Studio Draft to Core and Figma](../guides/export-studio-theme-to-core.md) for export steps and color format options):

- `theme.css`: light-and-dark consumer **Theme** CSS for [`@themattic/core`](../reference/package-exports.md#thematticcore), omitting **Studio**-only overview tokens.
- `shadcn.css`: standard shadcn/ui variables for both modes with zero `--tm-*` tokens and contextual **Surfaces** flattened to one chosen **Surface**.
- `Light.tokens.json` and `Dark.tokens.json`: 105-token W3C DTCG sRGB files per mode for Figma Variables (**Generated mode** only).

<details>
<summary>Importing CSS from shadcn/ui v4, tweakcn, and Tailwind v3</summary>

The **Import** dialog in **Studio** accepts `.css` files and pasted CSS parsed with PostCSS. It supports **Themattic** **Theme** CSS files (`--tm-*` and shadcn/ui variables), shadcn/ui v4 and tweakcn CSS files, and Tailwind v3 bare HSL triplets (such as `222.2 84% 4.9%` or `214.3 31.8% 91.4% / 0.5`, normalized to `hsl(...)`).

The importer reads mode blocks from `:root`, `:host`, `html`, `.light`, `[data-theme="light"]`, `.dark`, `[data-theme="dark"]`, `@layer` wrappers, and `@media (prefers-color-scheme: light|dark)`. Tailwind v4 `@theme` and `@theme inline` bridge blocks are ignored so self-referencing aliases do not leak. Unrecognized variables, `!important` declarations, private (`--_tm-*`, `--studio-*`) tokens, and invalid CSS values are skipped and grouped in a live dry-run preview before import.

You choose between two import modes:

- **Replace** (default): Starts a fresh `Imported` **Draft** in **Tokens mode**. Complete **Themattic** **Theme** CSS files (containing `--tm-*` tokens alongside `:root` `--background`, `--foreground`, `--card`, `--primary`, and `--border`) are preserved verbatim. External CSS files (shadcn/ui v4, tweakcn, Tailwind v3) or partial snippets layer onto clean Base Nova defaults and the `Default` neutral **Palette** with zero prior materials or frames.
- **Merge into current theme**: Overlays imported declarations onto your current **Draft** edits while preserving the active **Preset**'s typography, scale, radii, and materials. In **Generated mode**, merged color tokens apply as direct CSS overrides.

</details>

## Next

- Follow [Export a Studio Theme to Core](../guides/export-studio-theme-to-core.md) to move your `theme.css` into an application.
- Browse all [Guides](../README.md#guides) and [Reference](../README.md#reference) pages from the [documentation hub](../README.md).
