import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import {
  parseStoredDraft,
  serializeStoredDraft,
  truncateRecoveryPayload,
  type Draft,
  type Mode,
} from "@themattic/theme"
import { empty, tokenValue } from "../editor"
import {
  STUDIO_DRAFT_RECOVERY_KEY,
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_THEME_STORAGE_KEY,
  studioThemePrefSchema,
  type StudioThemePref,
} from "../storage"
import { useTimeline } from "../useTimeline"

export type StudioInitialState = {
  readonly draft: Draft
  readonly studioThemePref: StudioThemePref
  readonly statusNotice: string
  readonly pauseAutosave: boolean
  readonly pendingRecoveryRaw: string | null
  readonly storageUnavailable: boolean
}

export function createEmptyDraft(defaultName: string): Draft {
  return {
    source: { kind: "preset", name: defaultName },
    palette: "",
    mode: "dark",
    edits: empty(),
  }
}

export function loadStudioThemePref(): StudioThemePref {
  try {
    const parsed = studioThemePrefSchema.safeParse(
      localStorage.getItem(STUDIO_THEME_STORAGE_KEY)
    )
    if (parsed.success) return parsed.data
  } catch {
    /* Storage is optional. */
  }
  return "light"
}

export function applyStudioThemeToDom(resolved: Mode): void {
  document.documentElement.dataset.studioTheme = resolved
  document.documentElement.classList.toggle("dark", resolved === "dark")
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  )
  if (meta) {
    meta.content = resolved === "dark" ? "#232323" : "#f5f5f5"
  }
}

function sameDraft(a: Draft, b: Draft): boolean {
  return serializeStoredDraft(a) === serializeStoredDraft(b)
}

function writeRecoveryOnce(raw: string): boolean {
  try {
    localStorage.setItem(
      STUDIO_DRAFT_RECOVERY_KEY,
      truncateRecoveryPayload(raw)
    )
    return true
  } catch {
    return false
  }
}

/**
 * What the user is told about a saved draft that could not be read. It claims
 * a recovery copy only once one is written; until then the payload stays where
 * it was and autosave waits.
 */
function unreadableDraftNotice(defaultName: string, backedUp: boolean): string {
  return backedUp
    ? `Could not load the saved draft. Previewing ${defaultName} — the unreadable payload was saved to recovery storage.`
    : `Could not load the saved draft or copy it to recovery storage. Previewing ${defaultName} — edits remain active in memory. Export a themattic.json Project to save your work.`
}

/**
 * Loads the persisted Studio draft and chrome theme preference on mount,
 * sanitizing or backing up corrupt payloads once and applying the resolved
 * chrome theme to the DOM before first paint.
 */
export function loadStudioInitialState({
  defaultName,
  knownThemes,
  knownPalettes,
}: {
  defaultName: string
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
}): StudioInitialState {
  const studioThemePref = loadStudioThemePref()
  const finish = (
    result: Omit<StudioInitialState, "studioThemePref">
  ): StudioInitialState => {
    applyStudioThemeToDom(
      studioThemePref === "match" ? result.draft.mode : studioThemePref
    )
    return { ...result, studioThemePref }
  }

  let raw: string | null
  try {
    raw = localStorage.getItem(STUDIO_DRAFT_STORAGE_KEY)
  } catch {
    return finish({
      draft: createEmptyDraft(defaultName),
      statusNotice:
        "Browser storage is unavailable. Edits remain active in memory — export a themattic.json Project to save your work.",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: true,
    })
  }
  if (!raw) {
    return finish({
      draft: createEmptyDraft(defaultName),
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    })
  }

  const parsed = parseStoredDraft(raw, {
    knownThemes,
    knownPalettes,
    validateToken: (k, v) => tokenValue(k, v),
  })
  if (parsed.kind === "ok") {
    return finish({
      draft: parsed.draft,
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    })
  }
  if (parsed.kind === "sanitized") {
    const parts: string[] = []
    if (parsed.prunedTokens.length > 0) {
      parts.push(
        `Removed ${parsed.prunedTokens.length} invalid CSS ${parsed.prunedTokens.length === 1 ? "declaration" : "declarations"} from the saved draft.`
      )
    }
    if (parsed.resetUnknownPalette) {
      parts.push("Unknown palette was reset to theme defaults.")
    }
    return finish({
      draft: parsed.draft,
      statusNotice: parts.join(" "),
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    })
  }

  const backedUp = writeRecoveryOnce(raw)
  return finish({
    draft: createEmptyDraft(defaultName),
    statusNotice: unreadableDraftNotice(defaultName, backedUp),
    pauseAutosave: true,
    pendingRecoveryRaw: backedUp ? null : raw,
    storageUnavailable: false,
  })
}

export function useStudioPersistence({
  defaultName,
  knownThemes,
  knownPalettes,
}: {
  defaultName: string
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
}) {
  const [initial] = useState(() =>
    loadStudioInitialState({ defaultName, knownThemes, knownPalettes })
  )
  const { draft, setDraft, undo, redo } = useTimeline(initial.draft, sameDraft)
  const [studioThemePref, setStudioThemePref] = useState<StudioThemePref>(
    initial.studioThemePref
  )
  const [statusNotice, setStatusNotice] = useState(initial.statusNotice)

  const resolvedStudioTheme: Mode =
    studioThemePref === "match" ? draft.mode : studioThemePref

  useLayoutEffect(() => {
    applyStudioThemeToDom(resolvedStudioTheme)
  }, [resolvedStudioTheme])

  const handleStudioThemePrefChange = useCallback((next: StudioThemePref) => {
    setStudioThemePref(next)
    try {
      localStorage.setItem(STUDIO_THEME_STORAGE_KEY, next)
    } catch {
      /* Storage is optional. */
    }
  }, [])

  const storageWarnedRef = useRef(initial.storageUnavailable)
  const pendingRecoveryRef = useRef<string | null>(initial.pendingRecoveryRaw)
  const hasMutatedRef = useRef(!initial.pauseAutosave)

  useEffect(() => {
    if (draft !== initial.draft) {
      hasMutatedRef.current = true
    }
    if (!hasMutatedRef.current) return
    if (pendingRecoveryRef.current !== null) {
      // The unreadable payload has no copy yet: saving the draft over it
      // would destroy it. Try the copy again on every change, and save only
      // after it is written.
      if (!writeRecoveryOnce(pendingRecoveryRef.current)) return
      pendingRecoveryRef.current = null
      setStatusNotice(unreadableDraftNotice(defaultName, true))
    }
    try {
      localStorage.setItem(
        STUDIO_DRAFT_STORAGE_KEY,
        serializeStoredDraft(draft)
      )
    } catch {
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true
        setStatusNotice(
          "Browser storage is full or unavailable. Your edits remain active in memory — export a themattic.json Project to save your work."
        )
      }
    }
  }, [draft, initial, defaultName])

  const emptyDraft = useCallback(
    () => createEmptyDraft(defaultName),
    [defaultName]
  )

  return {
    draft,
    setDraft,
    undo,
    redo,
    studioThemePref,
    resolvedStudioTheme,
    handleStudioThemePrefChange,
    statusNotice,
    setStatusNotice,
    emptyDraft,
  }
}
