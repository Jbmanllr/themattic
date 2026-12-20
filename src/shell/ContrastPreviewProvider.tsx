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
  applyContrastPreview,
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
  readonly snapshot: ContrastSnapshot
  readonly activePreview: ActiveContrastPreview | null
  readonly unsolvableMsg: string
  readonly setPreview: (
    scope: "single" | "all",
    snapshot: ContrastSnapshot,
    result: ContrastFixSuccess
  ) => void
  readonly setUnsolvable: (snapshot: ContrastSnapshot, message: string) => void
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
    (
      scope: "single" | "all",
      forSnapshot: ContrastSnapshot,
      result: ContrastFixSuccess
    ) => {
      setState((prev) =>
        openContrastPreview(prev, { scope, snapshot: forSnapshot, result })
      )
    },
    []
  )

  const setUnsolvable = useCallback(
    (forSnapshot: ContrastSnapshot, message: string) => {
      setState((prev) =>
        setContrastUnsolvable(prev, { snapshot: forSnapshot, message })
      )
    },
    []
  )

  const cancelPreview = useCallback(() => {
    setState((prev) => cancelContrastPreview(prev))
  }, [])

  const applyPreview = useCallback(() => {
    setState((prev) => applyContrastPreview(prev))
  }, [])

  const setPanelOpen = useCallback((panelId: string, open: boolean) => {
    setState((prev) => setContrastPanelOpen(prev, panelId, open))
  }, [])

  const activePreview = resolveActivePreview(state, snapshot)
  const unsolvableMsg = resolveActiveUnsolvable(state, snapshot)

  const value = useMemo<ContrastPreviewContextValue>(
    () => ({
      snapshot,
      activePreview,
      unsolvableMsg,
      setPreview,
      setUnsolvable,
      cancelPreview,
      applyPreview,
      setPanelOpen,
    }),
    [
      snapshot,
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
