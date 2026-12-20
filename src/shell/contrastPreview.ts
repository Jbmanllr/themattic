import type { Mode, Surface, SurfacePlan, Tokens } from "@themattic/theme"
import type { ContrastFixSuccess } from "@themattic/theme/contrast"

export type ContrastSnapshot =
  | {
      readonly colorMode: "tokens"
      readonly mode: Mode
      readonly resolvedTokens: Tokens
      readonly edits: Tokens
      readonly material: boolean
    }
  | {
      readonly colorMode: "generated"
      readonly mode: Mode
      readonly plan: SurfacePlan
      readonly edits: Tokens
      readonly resolvedTokens: Tokens
      readonly selectedZone: Surface
      readonly material: boolean
    }

export type ActiveContrastPreview = {
  readonly scope: "single" | "all"
  readonly snapshot: ContrastSnapshot
  readonly result: ContrastFixSuccess
}

export type ActiveContrastUnsolvable = {
  readonly snapshot: ContrastSnapshot
  readonly message: string
}

export type ContrastPreviewState = {
  readonly preview: ActiveContrastPreview | null
  readonly unsolvable: ActiveContrastUnsolvable | null
  readonly openPanels: ReadonlySet<string>
}

export const INITIAL_CONTRAST_PREVIEW_STATE: ContrastPreviewState = {
  preview: null,
  unsolvable: null,
  openPanels: new Set<string>(),
}

export function sameContrastSnapshot(
  a: ContrastSnapshot,
  b: ContrastSnapshot
): boolean {
  if (a === b) return true
  if (a.colorMode !== b.colorMode || a.mode !== b.mode) return false
  if (a.resolvedTokens !== b.resolvedTokens) return false
  if (a.edits !== b.edits) return false
  if (a.material !== b.material) return false
  if (a.colorMode === "generated" && b.colorMode === "generated") {
    return a.plan === b.plan && a.selectedZone === b.selectedZone
  }
  return true
}

export function invalidateContrastPreview(
  state: ContrastPreviewState
): ContrastPreviewState {
  if (state.preview === null && state.unsolvable === null) return state
  return {
    preview: null,
    unsolvable: null,
    openPanels: state.openPanels,
  }
}

export function openContrastPreview(
  state: ContrastPreviewState,
  preview: ActiveContrastPreview
): ContrastPreviewState {
  return {
    preview,
    unsolvable: null,
    openPanels: state.openPanels,
  }
}

export function setContrastUnsolvable(
  state: ContrastPreviewState,
  unsolvable: ActiveContrastUnsolvable
): ContrastPreviewState {
  return {
    preview: null,
    unsolvable,
    openPanels: state.openPanels,
  }
}

export function cancelContrastPreview(
  state: ContrastPreviewState
): ContrastPreviewState {
  if (state.preview === null) return state
  return {
    preview: null,
    unsolvable: state.unsolvable,
    openPanels: state.openPanels,
  }
}

export function applyContrastPreview(
  state: ContrastPreviewState
): ContrastPreviewState {
  return invalidateContrastPreview(state)
}

export function setContrastPanelOpen(
  state: ContrastPreviewState,
  panelId: string,
  open: boolean
): ContrastPreviewState {
  if (open) {
    if (state.openPanels.has(panelId)) return state
    const nextOpen = new Set(state.openPanels)
    nextOpen.add(panelId)
    return {
      preview: state.preview,
      unsolvable: state.unsolvable,
      openPanels: nextOpen,
    }
  }
  if (!state.openPanels.has(panelId)) return state
  const nextOpen = new Set(state.openPanels)
  nextOpen.delete(panelId)
  if (nextOpen.size === 0) {
    return {
      preview: null,
      unsolvable: null,
      openPanels: nextOpen,
    }
  }
  return {
    preview: state.preview,
    unsolvable: state.unsolvable,
    openPanels: nextOpen,
  }
}

export function resolveActivePreview(
  state: ContrastPreviewState,
  currentSnapshot: ContrastSnapshot
): ActiveContrastPreview | null {
  return state.preview &&
    sameContrastSnapshot(state.preview.snapshot, currentSnapshot)
    ? state.preview
    : null
}

export function resolveActiveUnsolvable(
  state: ContrastPreviewState,
  currentSnapshot: ContrastSnapshot
): string {
  return state.unsolvable &&
    sameContrastSnapshot(state.unsolvable.snapshot, currentSnapshot)
    ? state.unsolvable.message
    : ""
}
