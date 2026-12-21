# Themattic

The shared vocabulary for the Themattic theme system, its interactive web editor, and its consumer package.

## Language

**Themattic**:
The product and theme ecosystem as a whole, encompassing **Studio** and **Core**.
_Avoid_: Themattic Core Lab, the theme editor

**Studio**:
The interactive web application where users browse **Presets**, edit tokens, materials, and colors, inspect live demos, and export **Themes**.
_Avoid_: Core Lab, the lab, legacy editor

**Core**:
The standalone CSS token layer and component-sync CLI (`@themattic/core`) that consumer applications install to apply **Themattic** **Themes** to shadcn/ui Base Nova **Stock components** without shipping the **Studio** runtime.
_Avoid_: local package, core tarball, prototype package

**Stock component**:
An unmodified upstream shadcn/ui Base Nova component template kept as the clean input to **Core**'s sync transform.
_Avoid_: raw component, stock copy, upstream UI file

**Synced adapter**:
A generated component file produced by **Core** from a **Stock component**, replacing fixed styling utilities with **Themattic** token hooks while preserving the component API and caller overrides.
_Avoid_: adapted component, generated UI file, patched shadcn file, installed adapter

**Theme**:
A complete, cohesive light-and-dark visual design for **Themattic**—spanning colors, **Surfaces**, typography, spacing, scale, radii, borders, shadows, and materials—that can be previewed in **Studio** and applied through **Core**.
_Avoid_: Skin, stylesheet, design system, color scheme

**Preset**:
A curated, built-in **Theme** shipped with **Themattic** that serves as a ready-to-use design or starting point for customization in **Studio**.
_Avoid_: Built-in theme, template, flagship, original

**Palette**:
A standalone light-and-dark color set that can be layered onto any **Preset** or **Draft** in **Studio** to swap its colors without changing its typography, geometry, or materials.
_Avoid_: Color preset, color scheme, swatch set

**Surface**:
A named visual container layer within a **Theme** (such as page, card, dialog, menu, sidebar, selection, or tooltip) with its own background tone and contextually derived foreground, control, border, and focus colors. Tokens and code identifiers spell a **Surface** `zone` (`--tm-zone-<surface>-<role>`): the same concept under its token-family name, because `--tm-surface-*` already names the material tokens that all panels share.
_Avoid_: Zone (in prose and UI), elevation layer, container theme

**Surface plan**:
A per-mode set of base, accent, contrast, **Surface** offset, and **Role** rules that generates the contextual colors of a **Theme** across all seven **Surfaces**.
_Avoid_: Color recipe, chroma plan, surface rules, color-generation settings

**Role**:
One of the named semantic color slots computed for every **Surface** in a **Surface plan** (such as surface, foreground, control, hover, border, primary, field, and ring).
_Avoid_: Color key, token (when referring to a Surface slot)

**Generated mode**:
The **Studio** color-editing mode that derives the **Surface** and **Role** colors of a **Theme** from per-mode **Surface plans** and exports 105-token Figma DTCG files per mode.
_Avoid_: Chroma mode, auto mode, surface-plan mode

**Tokens mode**:
The **Studio** color-editing mode that edits raw CSS color tokens directly without deriving them from a **Surface plan**.
_Avoid_: Manual mode, raw mode, direct-token mode

**Draft**:
The user's single active working state in **Studio**—combining a chosen **Preset** or imported **Theme**, an optional **Palette**, **Surface plans**, and in-progress edits across light and dark modes.
_Avoid_: Session state, workspace state, revision, working copy

**Project**:
A portable, lossless snapshot of a **Draft** exported from **Studio** so the complete editing state—including both modes, **Surface plans**, and overrides—can be saved, shared, and reopened later without flattening.
_Avoid_: Save file, backup, config dump, theme export
