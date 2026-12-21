# Themattic Documentation

Documentation for **Themattic**, covering **Studio** (the interactive web editor) and **Core** ([`@themattic/core`](reference/package-exports.md#thematticcore), the standalone CSS token layer and component-sync CLI for shadcn/ui Base Nova).

## Quick starts

- [Core quick start](quick-starts/core.md) — Install **Core**, sync shadcn/ui Base Nova **Stock components**, and import a **Preset** in a Tailwind CSS v4 app.
- [Studio quick start](quick-starts/studio.md) — Run **Studio** locally or open the web app to edit a **Theme** and export CSS or a **Project**.

## Learn

Read these chapters in order. Each chapter builds only on concepts introduced earlier.

1. [Why Themattic](learn/01-why-themattic.md) — The styling limits of upstream Base Nova components and how **Themattic**, **Studio**, and **Core** divide the work.
2. [Stock components and sync](learn/02-stock-and-sync.md) — **Stock components**, **Synced adapters**, and **Token-level sync**.
3. [Themes and Presets](learn/03-themes-and-presets.md) — **Themes**, **Presets**, the **Stylesheet cascade**, and **Consumer-owned fonts**.
4. [Sizing and spacing](learn/04-sizing-and-spacing.md) — **Control scale**, **Axis spacing**, and **Per-card spacing**.
5. [Surfaces and colors](learn/05-surfaces-and-colors.md) — **Surfaces**, **Roles**, **Surface plans**, **Palettes**, **Generated mode**, and **Tokens mode**.
6. [Finishes and materials](learn/06-finishes-and-materials.md) — **Finishes and frames**, **Materials and glass**, and **Segmented controls**.
7. [Studio workflows](learn/07-studio-workflows.md) — **Drafts**, **Projects**, CSS imports, and **Studio** exports.

## Guides

- [Sync Stock components in CI](guides/sync-components-in-ci.md) — Verify **Synced adapters**, detect drift, and prune stale files in continuous integration.
- [Configure Tailwind CSS v4 sources](guides/configure-tailwind-sources.md) — Include **Synced adapters** and exclude unmodified **Stock components** with `@source`.
- [Load Preset fonts](guides/load-preset-fonts.md) — Install and import `@fontsource*` packages for any **Preset** or exported **Theme**.
- [Customize card spacing and Surfaces](guides/customize-card-spacing-and-surfaces.md) — Override per-card spacing variables and attach contextual **Surfaces** to custom containers.
- [Export a Studio Theme to Core](guides/export-studio-theme-to-core.md) — Move a **Draft** from **Studio** into an application running **Core**.

## Reference

- [Package exports](reference/package-exports.md) — Public entry points of [`@themattic/core`](reference/package-exports.md#thematticcore).
- [CLI](reference/cli.md) — Commands, flags, and exit codes for [`themattic sync`](reference/cli.md#themattic-sync).
- [Presets](reference/presets.md) — All 23 built-in **Preset** CSS imports, **Surface** coverage, and required font packages.
- [HTML hooks](reference/html-hooks.md) — Public [`data-tm-surface`](reference/html-hooks.md#data-tm-surface) and [`data-tm-segmented`](reference/html-hooks.md#data-tm-segmented) attributes.
- [Tokens](reference/tokens.md) — Public `--tm-*` custom properties, **Surface** **Role** slots, and unprefixed per-card exceptions.
- [Environment variables](reference/environment.md) — Build-time configuration variables for self-hosting **Studio**.

## Maintainer docs

- [Glossary](../GLOSSARY.md) — Canonical terms and usage rules across code and docs.
- [Testing and verification](testing.md) — Four-tier verification pyramid, CI gates, budgets, and quality register.
- [Upstream maintenance](upstream-maintenance.md) — Refreshing tracked shadcn/ui Base Nova **Stock components** and rule lifecycles.
- Architecture decision records:
  - [ADR 0001: Workspace and package boundaries](adr/0001-workspace-and-package-boundaries.md)
  - [ADR 0002: Studio hosting and media delivery](adr/0002-studio-hosting-and-media-delivery.md)
  - [ADR 0003: Core package and CLI contract](adr/0003-core-package-and-cli-contract.md)
  - [ADR 0004: Domain seams and enforceable architecture](adr/0004-domain-seams-and-enforceable-architecture.md)
  - [ADR 0005: Canonical architecture and toolchain enforcement](adr/0005-canonical-architecture-and-toolchain-enforcement.md)
