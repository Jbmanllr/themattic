# HTML Hooks

Public `data-tm-*` HTML attributes handled by [`@themattic/core`](./package-exports.md#thematticcore).

Attributes such as `data-tm-contextual`, `data-tm-backdrop`, and `data-tm-inspect-overlay` are **Studio** internals and are not part of the **Core** contract.

## `data-tm-surface`

```tsx
// fold-start
import { Button } from "@/components/ui/button"
// fold-end
export function SurfacePanel() {
  return (
    <section data-tm-surface="card" className="rounded-lg p-4">
      <Button variant="secondary">Inspect</Button>
    </section>
  )
}
```

Opts any wrapper element into a named contextual **Surface** and overrides automatic slot-based **Surface** binding on **Synced adapters**.

Supported values:

- `"page"`: binds `--tm-zone-page-*` (automatic on `:root` and `[data-slot="sidebar-inset"]`).
- `"dialog"`: binds `--tm-zone-dialog-*` (automatic on `[data-slot="dialog-content"]`, `[data-slot="alert-dialog-content"]`, `[data-slot="drawer-popup"]`, and `[data-slot="sheet-content"]`).
- `"menu"`: binds `--tm-zone-menu-*` (automatic on `[data-slot="select-content"]`, `[data-slot="popover-content"]`, `[data-slot="combobox-content"]`, `[data-slot="hover-card-content"]`, `[data-slot="dropdown-menu-content"]`, `[data-slot="dropdown-menu-sub-content"]`, `[data-slot="context-menu-content"]`, `[data-slot="context-menu-sub-content"]`, `[data-slot="menubar-content"]`, `[data-slot="menubar-sub-content"]`, `[data-slot="navigation-menu-content"]`, and `.tm-navigation-popup`).
- `"card"`: binds `--tm-zone-card-*` (automatic on `[data-slot="card"]`).
- `"sidebar"`: binds `--tm-zone-sidebar-*` (automatic on `[data-slot="sidebar"]` and `[data-slot="sidebar-inner"]`).
- `"selected"`: binds `--tm-zone-selected-*` (automatic on `[data-slot="table-row"][data-state="selected"]`).
- `"tooltip"`: binds `--tm-zone-tooltip-*` (automatic on `[data-slot="tooltip-content"]`).
- `"custom"`: binds `--tm-zone-custom-*` (opt-in only; declare local `--tm-zone-custom-*` tokens on the wrapper or an ancestor).

Any element with `data-tm-surface` also receives `background-color: var(--_tm-zone-surface, transparent)` and `color: var(--_tm-zone-text, inherit)` inside `@layer components`, so Tailwind utility classes override them. Setting `data-tm-surface` on an automatic host (such as `<Card data-tm-surface="sidebar">`) disables its default slot selector via `:not([data-tm-surface])` and applies the requested **Surface** instead.

Any unrecognized value matches `:where([data-tm-surface])` without rebinding `--_tm-zone-*` **Roles**, inheriting the nearest ancestor **Surface**. See [`--tm-zone-*`](./tokens.md#--tm-zone-) for all 16 **Role** bindings.

Concept: [Surface](../learn/05-surfaces-and-colors.md#surface) and [Role](../learn/05-surfaces-and-colors.md#role).

## `data-tm-segmented`

```tsx
// fold-start
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
// fold-end
export function SegmentedControls() {
  return (
    <div className="flex flex-col gap-3">
      <ButtonGroup data-tm-segmented="true" aria-label="View mode">
        <Button variant="secondary" aria-pressed="true">
          List
        </Button>
        <Button variant="secondary" aria-pressed="false">
          Grid
        </Button>
      </ButtonGroup>

      <ToggleGroup data-tm-segmented="true" defaultValue={["day"]}>
        <ToggleGroupItem value="day">Day</ToggleGroupItem>
        <ToggleGroupItem value="week">Week</ToggleGroupItem>
      </ToggleGroup>

      <Tabs defaultValue="code">
        <TabsList data-tm-segmented="true">
          <TabsTrigger value="code">Code</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}
```

Controls shared segmented-control styling across `ButtonGroup`, `ToggleGroup`, and `TabsList`.

Supported values:

- `"true"`: opts a `ButtonGroup`, `ToggleGroup`, or `TabsList` into shared segmented-control container chrome (`--tm-segment-fill`, `--tm-segment-gap`, `--tm-segment-padding`, `--tm-segment-radius`, `--tm-segment-shadow`, `--tm-finish-filter`, `--tm-finish-opacity`). It also maps active and resting item tokens to [`--tm-segment-active-fill`](./tokens.md#--tm-segment-active-fill) and its branch overrides.
- `"false"`: disables implicit segmented-control styling on a `ButtonGroup` that contains direct `[aria-pressed]` children.

When omitted on a `ButtonGroup`, **Core** enables implicit segmented styling whenever the group has a direct child with `aria-pressed`. `ToggleGroup` and `TabsList` require explicit `data-tm-segmented="true"` to adopt segmented styling.

Concept: [Segmented controls](../learn/06-finishes-and-materials.md#segmented-controls).
