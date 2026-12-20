import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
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
  const [state, setState] = useState<ContrastPreviewState>(
    INITIAL_CONTRAST_PREVIEW_STATE
  )
  const snapshotRef = useRef(snapshot)
  useLayoutEffect(() => {
    snapshotRef.current = snapshot
  }, [snapshot])

  const previewStale =
    state.preview !== null &&
    !sameContrastSnapshot(state.preview.snapshot, snapshot)
  const unsolvableStale =
    state.unsolvable !== null &&
    !sameContrastSnapshot(state.unsolvable.snapshot, snapshot)
  if (previewStale || unsolvableStale) {
    setState(invalidateContrastPreview)
  }

  const setPreview = useCallback(
    (scope: "single" | "all", result: ContrastFixSuccess) => {
      setState((prev) =>
        openContrastPreview(prev, {
          scope,
          snapshot: snapshotRef.current,
          result,
        })
      )
    },
    []
  )

  const setUnsolvable = useCallback((message: string) => {
    setState((prev) =>
      setContrastUnsolvable(prev, { snapshot: snapshotRef.current, message })
    )
  }, [])

  const cancelPreview = useCallback(() => {
    setState(cancelContrastPreview)
  }, [])

  const applyPreview = useCallback(() => {
    setState(invalidateContrastPreview)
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
