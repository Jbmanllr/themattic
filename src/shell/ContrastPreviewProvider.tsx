import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { ContrastFixSuccess } from "@themattic/theme/contrast"
import {
  INITIAL_CONTRAST_PREVIEW_STATE,
  cancelContrastPreview,
  invalidateContrastPreview,
  openContrastPreview,
  resolveActivePreview,
  resolveActiveUnsolvable,
  sameContrastSnapshot,
  setContrastPanelOpen,
  setContrastUnsolvable,
  type ActiveContrastPreview,
  type ContrastPreviewState,
  type ContrastSnapshot,
} from "./contrastPreview"

export type ContrastPreviewContextValue = {
  readonly activePreview: ActiveContrastPreview | null
  readonly unsolvableMsg: string
  readonly setPreview: (
    scope: "single" | "all",
    result: ContrastFixSuccess
  ) => void
  readonly setUnsolvable: (message: string) => void
  readonly cancelPreview: () => void
  readonly applyPreview: () => void
  readonly setPanelOpen: (panelId: string, open: boolean) => void
}

const ContrastPreviewContext =
  createContext<ContrastPreviewContextValue | null>(null)

export function ContrastPreviewProvider({
  snapshot,
  children,
}: {
  snapshot: ContrastSnapshot
  children: ReactNode
}) {
  const [prevSnapshot, setPrevSnapshot] = useState(snapshot)
  const [state, setState] = useState<ContrastPreviewState>(
    INITIAL_CONTRAST_PREVIEW_STATE
  )

  if (!sameContrastSnapshot(prevSnapshot, snapshot)) {
    setPrevSnapshot(snapshot)
    if (state.preview !== null || state.unsolvable !== null) {
      setState((prev) => invalidateContrastPreview(prev))
    }
  }

  const setPreview = useCallback(
    (scope: "single" | "all", result: ContrastFixSuccess) => {
      setState((prev) => openContrastPreview(prev, { scope, snapshot, result }))
    },
    [snapshot]
  )

  const setUnsolvable = useCallback(
    (message: string) => {
      setState((prev) => setContrastUnsolvable(prev, { snapshot, message }))
    },
    [snapshot]
  )

  const cancelPreview = useCallback(() => {
    setState((prev) => cancelContrastPreview(prev))
  }, [])

  const applyPreview = useCallback(() => {
    setState((prev) => invalidateContrastPreview(prev))
  }, [])

  const setPanelOpen = useCallback((panelId: string, open: boolean) => {
    setState((prev) => setContrastPanelOpen(prev, panelId, open))
  }, [])

  const activePreview = resolveActivePreview(state, snapshot)
  const unsolvableMsg = resolveActiveUnsolvable(state, snapshot)

  const value = useMemo<ContrastPreviewContextValue>(
    () => ({
      activePreview,
      unsolvableMsg,
      setPreview,
      setUnsolvable,
      cancelPreview,
      applyPreview,
      setPanelOpen,
    }),
    [
      activePreview,
      unsolvableMsg,
      setPreview,
      setUnsolvable,
      cancelPreview,
      applyPreview,
      setPanelOpen,
    ]
  )

  return (
    <ContrastPreviewContext.Provider value={value}>
      {children}
    </ContrastPreviewContext.Provider>
  )
}

export function useContrastPreview(): ContrastPreviewContextValue {
  const ctx = useContext(ContrastPreviewContext)
  if (!ctx) {
    throw new Error(
      "useContrastPreview must be used within ContrastPreviewProvider"
    )
  }
  return ctx
}
