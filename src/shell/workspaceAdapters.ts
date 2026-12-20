import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react"
import { formatStudioUrl } from "../routeCodec.ts"
import {
  dispatchWorkspaceShortcut,
  shallowEqual,
  type HistoryIntent,
  type ShortcutDraftController,
  type WorkspaceNavigation,
  type WorkspaceNavigationState,
} from "./workspaceNavigation.ts"

export { shallowEqual }

export type KeyDownContext = {
  readonly popupWasOpen: boolean
  readonly hasOpenPopup: () => boolean
}

export type KeyDownListener = (
  event: KeyboardEvent,
  context: KeyDownContext
) => void

export type KeyDownEventSource = {
  subscribeKeyDown(listener: KeyDownListener): () => void
}

export type WorkspaceShortcutBindings = {
  readonly preview: KeyDownEventSource
  readonly onAnnounce?: (message: string) => void
  readonly onRestoreDrawerFocus?: () => void
}

export const WorkspaceNavigationContext =
  createContext<WorkspaceNavigation | null>(null)

export function useWorkspaceNavigation(): WorkspaceNavigation {
  const nav = useContext(WorkspaceNavigationContext)
  if (!nav) {
    throw new Error(
      "useWorkspaceNavigation must be used within WorkspaceNavigationContext"
    )
  }
  return nav
}

type SelectorCache<T> =
  | { readonly hasValue: false }
  | {
      readonly hasValue: true
      readonly state: WorkspaceNavigationState
      readonly selector: (state: WorkspaceNavigationState) => T
      readonly isEqual: (a: T, b: T) => boolean
      readonly value: T
    }

export function useWorkspaceSelector<T>(
  navigation: WorkspaceNavigation,
  selector: (state: WorkspaceNavigationState) => T,
  isEqual: (a: T, b: T) => boolean = Object.is
): T {
  const cacheRef = useRef<SelectorCache<T>>({ hasValue: false })

  const getSnapshot = useCallback((): T => {
    const nextState = navigation.getState()
    const cached = cacheRef.current
    if (
      cached.hasValue &&
      cached.state === nextState &&
      cached.selector === selector &&
      cached.isEqual === isEqual
    ) {
      return cached.value
    }
    const nextValue = selector(nextState)
    if (cached.hasValue && isEqual(cached.value, nextValue)) {
      cacheRef.current = {
        hasValue: true,
        state: nextState,
        selector,
        isEqual,
        value: cached.value,
      }
      return cached.value
    }
    cacheRef.current = {
      hasValue: true,
      state: nextState,
      selector,
      isEqual,
      value: nextValue,
    }
    return nextValue
  }, [navigation, selector, isEqual])

  return useSyncExternalStore(navigation.subscribe, getSnapshot, getSnapshot)
}

function applyHistoryIntent(intent: HistoryIntent): void {
  const nextUrl = formatStudioUrl(intent.target, location.search)
  const currentUrl = location.pathname + location.search + location.hash
  if (nextUrl === currentUrl) return
  if (intent.mode === "push") {
    history.pushState(null, "", nextUrl)
  } else {
    history.replaceState(null, "", nextUrl)
  }
}

/**
 * Thin browser history adapter syncing WorkspaceNavigation state with
 * `window.history`, `popstate`, and `document.title`.
 */
export function useBrowserHistory(navigation: WorkspaceNavigation): void {
  const documentTitle = useWorkspaceSelector(navigation, (s) => s.documentTitle)

  useLayoutEffect(() => {
    if (navigation.initialNeedsReplace) {
      const currentUrl = location.pathname + location.search + location.hash
      if (navigation.initialCanonicalUrl !== currentUrl) {
        history.replaceState(null, "", navigation.initialCanonicalUrl)
      }
    }
  }, [navigation])

  useLayoutEffect(() => {
    document.title = documentTitle
  }, [documentTitle])

  useEffect(() => {
    const unsubscribeHistory = navigation.subscribeHistory(applyHistoryIntent)
    const onPopState = () => {
      navigation.syncFromLocation(location)
    }
    window.addEventListener("popstate", onPopState)
    return () => {
      unsubscribeHistory()
      window.removeEventListener("popstate", onPopState)
    }
  }, [navigation])
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (
    target === null ||
    typeof target !== "object" ||
    !("closest" in target) ||
    typeof target.closest !== "function"
  ) {
    return false
  }
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
    )
  )
}

function focusStudioSearchInput(): void {
  const input = document.querySelector<HTMLInputElement>(
    '[data-studio-search="true"]'
  )
  input?.focus()
  input?.select()
}

/**
 * Thin keyboard-shortcut adapter over two controllers (`WorkspaceNavigation`
 * and `DraftSession`), receiving cross-frame keydown and capture-phase popup
 * snapshots from `PreviewSession`.
 */
export function useWorkspaceShortcuts(
  navigation: WorkspaceNavigation,
  draft: ShortcutDraftController,
  bindings: WorkspaceShortcutBindings
): void {
  const { preview, onAnnounce, onRestoreDrawerFocus } = bindings
  const { subscribeKeyDown } = preview

  const handleKeyDown = useEffectEvent(
    (event: KeyboardEvent, context: KeyDownContext) => {
      const outcome = dispatchWorkspaceShortcut(
        {
          key: event.key,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
          isEditableTarget: isEditableTarget(event.target),
          popupOpen: context.popupWasOpen || context.hasOpenPopup(),
          preventDefault: () => event.preventDefault(),
        },
        navigation,
        draft
      )

      switch (outcome.kind) {
        case "ignored":
          return
        case "opened-search":
          if (outcome.alreadyOpen) {
            focusStudioSearchInput()
          }
          return
        case "closed-drawer":
          onRestoreDrawerFocus?.()
          onAnnounce?.(outcome.announcement)
          return
        case "exited-inspect":
        case "closed-search":
        case "exited-fullscreen":
        case "undid":
        case "redid":
          onAnnounce?.(outcome.announcement)
          return
        default: {
          const _exhaustive: never = outcome
          void _exhaustive
        }
      }
    }
  )

  useEffect(() => {
    return subscribeKeyDown((event, context) => {
      handleKeyDown(event, context)
    })
  }, [subscribeKeyDown])
}
