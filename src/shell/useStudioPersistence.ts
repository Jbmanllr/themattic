import { useCallback, useEffect, useRef, useState } from "react"
import {
  parseStoredDraft,
  serializeStoredDraft,
  truncateRecoveryPayload,
  type Draft,
} from "@themattic/theme"
import { empty, tokenValue } from "../editor"
import { STUDIO_DRAFT_RECOVERY_KEY, STUDIO_DRAFT_STORAGE_KEY } from "../storage"
import { useTimeline } from "../useTimeline"

type InitialDraftState = {
  readonly draft: Draft
  readonly statusNotice: string
  readonly pauseAutosave: boolean
  readonly pendingRecoveryRaw: string | null
  readonly storageUnavailable: boolean
}

function createEmptyDraft(defaultName: string): Draft {
  return {
    source: { kind: "preset", name: defaultName },
    palette: "",
    mode: "dark",
    edits: empty(),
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

function unreadableDraftNotice(defaultName: string, backedUp: boolean): string {
  return backedUp
    ? `Could not load the saved draft. Previewing ${defaultName} — the unreadable payload was saved to recovery storage.`
    : `Could not load the saved draft or copy it to recovery storage. Previewing ${defaultName} — edits remain active in memory. Export a themattic.json Project to save your work.`
}

function loadInitialDraft({
  defaultName,
  knownThemes,
  knownPalettes,
}: {
  defaultName: string
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
}): InitialDraftState {
  let raw: string | null
  try {
    raw = localStorage.getItem(STUDIO_DRAFT_STORAGE_KEY)
  } catch {
    return {
      draft: createEmptyDraft(defaultName),
      statusNotice:
        "Browser storage is unavailable. Edits remain active in memory — export a themattic.json Project to save your work.",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: true,
    }
  }
  if (!raw) {
    return {
      draft: createEmptyDraft(defaultName),
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }

  const parsed = parseStoredDraft(raw, {
    knownThemes,
    knownPalettes,
    validateToken: (k, v) => tokenValue(k, v),
  })
  if (parsed.kind === "ok") {
    return {
      draft: parsed.draft,
      statusNotice: "",
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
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
    return {
      draft: parsed.draft,
      statusNotice: parts.join(" "),
      pauseAutosave: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }

  const backedUp = writeRecoveryOnce(raw)
  return {
    draft: createEmptyDraft(defaultName),
    statusNotice: unreadableDraftNotice(defaultName, backedUp),
    pauseAutosave: true,
    pendingRecoveryRaw: backedUp ? null : raw,
    storageUnavailable: false,
  }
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
    loadInitialDraft({ defaultName, knownThemes, knownPalettes })
  )
  const { draft, setDraft, undo, redo } = useTimeline(initial.draft, sameDraft)
  const [statusNotice, setStatusNotice] = useState(initial.statusNotice)

  const storageWarnedRef = useRef(initial.storageUnavailable)
  const pendingRecoveryRef = useRef<string | null>(initial.pendingRecoveryRaw)
  const hasMutatedRef = useRef(!initial.pauseAutosave)

  useEffect(() => {
    if (draft !== initial.draft) {
      hasMutatedRef.current = true
    }
    if (!hasMutatedRef.current) return
    if (pendingRecoveryRef.current !== null) {
      // Wait until the unreadable payload is backed up before overwriting it.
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
    statusNotice,
    setStatusNotice,
    emptyDraft,
  }
}
