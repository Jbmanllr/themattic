import { createContext, useContext, useMemo, type ReactNode } from "react"
import type {
  Mode,
  ResolvedDraft,
  Role,
  Surface,
  SurfacePlan,
  SurfacePlans,
  Tokens,
} from "@themattic/theme"
import type {
  ContrastColorMode,
  ContrastPatch,
  ContrastTarget,
} from "@themattic/theme/contrast"
import { hasActiveMaterial } from "../editor"
import { ContrastPreviewProvider } from "./ContrastPreviewProvider"
import type { ContrastSnapshot } from "./contrastPreview"

export type ColorSelection = { readonly zone: Surface; readonly key: Role }
export type PendingTokenJump = { readonly token: string; readonly tick: number }

export type ColorWorkspaceInput = {
  readonly resolved: ResolvedDraft
  readonly paletteNames: readonly string[]
  readonly compareOriginal: boolean
  readonly selection: ColorSelection
  readonly isColorsPage: boolean
  readonly surfaceOverridesOpen: boolean
  readonly pendingTokenJump: PendingTokenJump | null
  readonly setPalette: (palette: string) => void
  readonly setColorMode: (colorMode: ContrastColorMode) => void
  readonly setSurfacePlan: (targetMode: Mode, plan: SurfacePlan) => void
  readonly toggleMode: () => void
  readonly setCompareOriginal: (compare: boolean) => void
  readonly applyContrastFix: (
    patch: ContrastPatch,
    options: { readonly focusRole?: Role; readonly summary: string }
  ) => void
  readonly selectColor: (zone: Surface, key: Role) => void
  readonly selectSurface: (zone: Surface) => void
  readonly inspectColor: (zone: Surface, key: Role) => void
  readonly jumpToken: (token: string) => void
  readonly clearTokenJump: () => void
  readonly compareSurfaces: () => void
  readonly setSurfaceOverridesOpen: (open: boolean) => void
}

export type ColorWorkspaceValue = Omit<ColorWorkspaceInput, "resolved"> & {
  readonly mode: Mode
  readonly otherMode: Mode
  readonly colorMode: ContrastColorMode
  readonly plans: SurfacePlans
  readonly seeds: SurfacePlans
  readonly resolvedTokens: Tokens
  readonly modeEdits: Tokens
  readonly palette: string
  readonly material: boolean
  readonly contrastTarget: ContrastTarget
}

const ColorWorkspaceContext = createContext<ColorWorkspaceValue | null>(null)

export function ColorWorkspaceProvider({
  value,
  children,
}: {
  value: ColorWorkspaceInput
  children: ReactNode
}) {
  const { resolved, selection } = value
  const {
    draft,
    mode,
    otherMode,
    enabled,
    plans,
    seeds,
    actual: resolvedTokens,
  } = resolved
  const colorMode: ContrastColorMode = enabled ? "generated" : "tokens"
  const activePlan = plans[mode]
  const modeEdits = draft.edits[mode]
  const palette = draft.palette || ""

  const material = useMemo(
    () => hasActiveMaterial(resolvedTokens),
    [resolvedTokens]
  )

  const contrastTarget = useMemo<ContrastTarget>(
    () =>
      colorMode === "generated"
        ? {
            colorMode: "generated",
            mode,
            plan: activePlan,
            edits: modeEdits,
            resolvedTokens,
            material,
          }
        : {
            colorMode: "tokens",
            mode,
            resolvedTokens,
            edits: modeEdits,
            material,
          },
    [colorMode, mode, activePlan, modeEdits, resolvedTokens, material]
  )

  const contrastSnapshot = useMemo<ContrastSnapshot>(
    () =>
      contrastTarget.colorMode === "generated"
        ? {
            colorMode: "generated",
            mode: contrastTarget.mode,
            plan: contrastTarget.plan,
            edits: modeEdits,
            resolvedTokens,
            selectedZone: selection.zone,
            material,
          }
        : {
            colorMode: "tokens",
            mode: contrastTarget.mode,
            resolvedTokens,
            edits: modeEdits,
            material,
          },
    [contrastTarget, modeEdits, resolvedTokens, selection.zone, material]
  )

  const workspace = useMemo<ColorWorkspaceValue>(() => {
    const { resolved: _resolved, ...rest } = value
    return {
      ...rest,
      mode,
      otherMode,
      colorMode,
      plans,
      seeds,
      resolvedTokens,
      modeEdits,
      palette,
      material,
      contrastTarget,
    }
  }, [
    value,
    mode,
    otherMode,
    colorMode,
    plans,
    seeds,
    resolvedTokens,
    modeEdits,
    palette,
    material,
    contrastTarget,
  ])

  return (
    <ColorWorkspaceContext.Provider value={workspace}>
      <ContrastPreviewProvider snapshot={contrastSnapshot}>
        {children}
      </ContrastPreviewProvider>
    </ColorWorkspaceContext.Provider>
  )
}

export function useColorWorkspace(): ColorWorkspaceValue {
  const ctx = useContext(ColorWorkspaceContext)
  if (!ctx) {
    throw new Error(
      "useColorWorkspace must be used within ColorWorkspaceProvider"
    )
  }
  return ctx
}
