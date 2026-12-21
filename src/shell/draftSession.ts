import {
  applyImportCss,
  applyResetDraft,
  applySetLink,
  applySetMode,
  applySetPalette,
  applySurfacePlanChange,
  applySwitchPreset,
  applyTokenEdits,
  countDraftEdits,
  createPresetDraft,
  otherMode,
  parseStoredDraft,
  sameDraft,
  serializeStoredDraft,
  truncateRecoveryPayload,
  type CssBrowserCheck,
  type Draft,
  type DraftSource,
  type ImportCssInput,
  type Mode,
  type ResolvedDraft,
  type SpacingGroup,
  type SurfacePlan,
  type SurfacePlans,
  type Theme,
  type Tokens,
} from "@themattic/theme"

export const IMPORTED_THEME_LABEL = "Imported"
export const UNDO_ANNOUNCEMENT = "Undid change."
export const REDO_ANNOUNCEMENT = "Redid change."

/** Display name of what a **Draft** starts from: its **Preset**, or the imported **Theme**. */
export function draftThemeLabel(source: DraftSource): string {
  return source.kind === "preset" ? source.name : IMPORTED_THEME_LABEL
}

const MAX_HISTORY_STEPS = 80
const COALESCE_WINDOW_MS = 650

const STORAGE_UNAVAILABLE_NOTICE =
  "Browser storage is unavailable. Edits remain active in memory — export a themattic.json Project to save your work."
const STORAGE_FULL_NOTICE =
  "Browser storage is full or unavailable. Your edits remain active in memory — export a themattic.json Project to save your work."
const LATE_RECOVERY_SAVED_NOTICE =
  "The previously unreadable saved draft was saved to recovery storage."

export type DraftStorage = {
  readonly readDraft: () => string | null
  readonly writeDraft: (payload: string) => void
  readonly writeRecovery: (payload: string) => void
}

export type DraftClock = () => number

export type CoalesceKey =
  | { readonly kind: "gesture"; readonly token: symbol }
  | { readonly kind: "input"; readonly token: symbol | object }
  | null

export type GetCoalesceKey = () => CoalesceKey

export type DraftSessionSnapshot = {
  readonly draft: Draft
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly statusNotice: string
  readonly switchNotice: boolean
  readonly validationError: string
  readonly compareOriginal: boolean
}

export type TokenEditContext = {
  readonly source: Theme
  readonly base: Theme
  readonly actual: Readonly<Tokens>
}

export type SurfacePlanContext = Pick<ResolvedDraft, "contextual" | "seeds">

export type EditTokensResult =
  | { readonly ok: true; readonly changed: boolean }
  | { readonly ok: false; readonly key: string; readonly error: string }

export type ContrastFixInput =
  | {
      readonly kind: "tokens"
      readonly changes: Readonly<Tokens>
      readonly source: Theme
      readonly base: Theme
      readonly actual: Readonly<Tokens>
    }
  | {
      readonly kind: "surfacePlan"
      readonly mode: Mode
      readonly plan: SurfacePlan
      readonly contextual: boolean
      readonly seeds: SurfacePlans
    }

export type SwitchPresetResult = {
  readonly changed: boolean
  readonly replacesEdits: boolean
}

export type DraftSessionOptions = {
  readonly defaultName: string
  readonly knownThemes: ReadonlySet<string>
  readonly knownPalettes: ReadonlySet<string>
  readonly storage: DraftStorage
  readonly clock?: DraftClock
  readonly getCoalesceKey?: GetCoalesceKey
  readonly browserCheck?: CssBrowserCheck
}

export type DraftSession = {
  readonly subscribe: (listener: () => void) => () => void
  readonly getSnapshot: () => DraftSessionSnapshot
  readonly editTokens: (
    changes: Readonly<Tokens>,
    context: TokenEditContext
  ) => EditTokensResult
  readonly resetToken: (key: string, context: TokenEditContext) => boolean
  readonly updateSurfacePlan: (
    mode: Mode,
    plan: SurfacePlan,
    context: SurfacePlanContext
  ) => boolean
  readonly toggleContextual: (
    enabled: boolean,
    context: SurfacePlanContext
  ) => boolean
  readonly applyContrastFix: (fix: ContrastFixInput) => EditTokensResult
  readonly switchPreset: (name: string) => SwitchPresetResult
  readonly setMode: (mode: Mode) => boolean
  readonly toggleMode: () => Mode
  readonly setPalette: (palette: string) => boolean
  readonly setLink: (group: SpacingGroup, linked: boolean) => boolean
  readonly importProject: (draft: Draft) => boolean
  readonly importCss: (input: ImportCssInput) => boolean
  readonly reset: () => boolean
  readonly undo: () => boolean
  readonly redo: () => boolean
  readonly setCompareOriginal: (next: boolean) => void
  readonly setValidationError: (message: string) => void
  readonly clearValidationError: () => void
  readonly dismissSwitchNotice: () => void
  readonly dismissStatusNotice: () => void
}

type HistoryState = {
  readonly past: readonly Draft[]
  readonly present: Draft
  readonly future: readonly Draft[]
  readonly coalesceKey: CoalesceKey
  readonly coalesceTime: number
}

function sameCoalesceKey(
  a: NonNullable<CoalesceKey>,
  b: NonNullable<CoalesceKey>
): boolean {
  return a.kind === b.kind && a.token === b.token
}

function unreadableDraftNotice(defaultName: string, backedUp: boolean): string {
  return backedUp
    ? `Could not load the saved draft. Previewing ${defaultName} — the unreadable payload was saved to recovery storage.`
    : `Could not load the saved draft or copy it to recovery storage. Previewing ${defaultName} — edits remain active in memory. Export a themattic.json Project to save your work.`
}

function writeRecoveryOnce(storage: DraftStorage, raw: string): boolean {
  try {
    storage.writeRecovery(truncateRecoveryPayload(raw))
    return true
  } catch {
    return false
  }
}

type InitialLoadState = {
  readonly draft: Draft
  readonly statusNotice: string
  readonly autosavePaused: boolean
  readonly pendingRecoveryRaw: string | null
  readonly storageUnavailable: boolean
}

function loadInitialDraft({
  defaultName,
  knownThemes,
  knownPalettes,
  storage,
  browserCheck,
}: {
  readonly defaultName: string
  readonly knownThemes: ReadonlySet<string>
  readonly knownPalettes: ReadonlySet<string>
  readonly storage: DraftStorage
  readonly browserCheck?: CssBrowserCheck
}): InitialLoadState {
  let raw: string | null
  try {
    raw = storage.readDraft()
  } catch {
    return {
      draft: createPresetDraft(defaultName, "dark"),
      statusNotice: STORAGE_UNAVAILABLE_NOTICE,
      autosavePaused: false,
      pendingRecoveryRaw: null,
      storageUnavailable: true,
    }
  }
  if (!raw || raw.trim() === "") {
    return {
      draft: createPresetDraft(defaultName, "dark"),
      statusNotice: "",
      autosavePaused: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }

  const parsed = parseStoredDraft(raw, {
    knownThemes,
    knownPalettes,
    browserCheck,
  })
  if (parsed.kind === "ok") {
    return {
      draft: parsed.draft,
      statusNotice: "",
      autosavePaused: false,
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
      autosavePaused: false,
      pendingRecoveryRaw: null,
      storageUnavailable: false,
    }
  }

  const backedUp = writeRecoveryOnce(storage, raw)
  return {
    draft: createPresetDraft(defaultName, "dark"),
    statusNotice: unreadableDraftNotice(defaultName, backedUp),
    autosavePaused: true,
    pendingRecoveryRaw: backedUp ? null : raw,
    storageUnavailable: false,
  }
}

export function createDraftSession({
  defaultName,
  knownThemes,
  knownPalettes,
  storage,
  clock = Date.now,
  getCoalesceKey = () => null,
  browserCheck,
}: DraftSessionOptions): DraftSession {
  const initial = loadInitialDraft({
    defaultName,
    knownThemes,
    knownPalettes,
    storage,
    browserCheck,
  })

  let history: HistoryState = {
    past: [],
    present: initial.draft,
    future: [],
    coalesceKey: null,
    coalesceTime: 0,
  }
  let statusNotice = initial.statusNotice
  let switchNotice = false
  let validationError = ""
  let compareOriginal = false

  let autosavePaused = initial.autosavePaused
  let pendingRecoveryRaw = initial.pendingRecoveryRaw
  let storageWarned = initial.storageUnavailable

  const listeners = new Set<() => void>()

  function buildSnapshot(): DraftSessionSnapshot {
    return {
      draft: history.present,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      statusNotice,
      switchNotice,
      validationError,
      compareOriginal,
    }
  }

  function persistCurrentDraft(): void {
    if (autosavePaused) return
    if (pendingRecoveryRaw !== null) {
      // Never overwrite the unreadable payload until recovery backup succeeds.
      if (!writeRecoveryOnce(storage, pendingRecoveryRaw)) {
        if (!storageWarned && statusNotice === "") {
          storageWarned = true
          statusNotice = STORAGE_FULL_NOTICE
        }
        return
      }
      pendingRecoveryRaw = null
      storageWarned = false
      statusNotice = LATE_RECOVERY_SAVED_NOTICE
    }
    try {
      storage.writeDraft(serializeStoredDraft(history.present))
    } catch {
      if (!storageWarned) {
        storageWarned = true
        statusNotice = STORAGE_FULL_NOTICE
      }
    }
  }

  if (!autosavePaused && !initial.storageUnavailable) {
    persistCurrentDraft()
  }

  let snapshot: DraftSessionSnapshot = buildSnapshot()

  function emit(): void {
    snapshot = buildSnapshot()
    for (const listener of listeners) {
      listener()
    }
  }

  function commit(
    next: Draft,
    options: { readonly discrete: boolean; readonly switchNotice?: boolean }
  ): boolean {
    if (next === history.present || sameDraft(next, history.present)) {
      return false
    }

    const key = options.discrete ? null : getCoalesceKey()
    const now = clock()
    const canCoalesce =
      key !== null &&
      history.coalesceKey !== null &&
      sameCoalesceKey(key, history.coalesceKey) &&
      (key.kind === "gesture" ||
        now - history.coalesceTime < COALESCE_WINDOW_MS)

    const stepStart = canCoalesce ? history.past.at(-1) : undefined
    if (stepStart && sameDraft(next, stepStart)) {
      history = {
        past: history.past.slice(0, -1),
        present: stepStart,
        future: [],
        coalesceKey: null,
        coalesceTime: 0,
      }
    } else {
      history = {
        past: canCoalesce
          ? history.past
          : [...history.past.slice(-(MAX_HISTORY_STEPS - 1)), history.present],
        present: next,
        future: [],
        coalesceKey: options.discrete ? null : key,
        coalesceTime: options.discrete ? 0 : now,
      }
    }

    compareOriginal = false
    switchNotice = Boolean(options.switchNotice)
    validationError = ""
    autosavePaused = false
    persistCurrentDraft()
    emit()
    return true
  }

  function move(back: boolean): boolean {
    const dest = back ? history.past.at(-1) : history.future[0]
    if (!dest) return false
    history = {
      present: dest,
      past: back
        ? history.past.slice(0, -1)
        : [...history.past, history.present],
      future: back
        ? [history.present, ...history.future]
        : history.future.slice(1),
      coalesceKey: null,
      coalesceTime: 0,
    }
    compareOriginal = false
    switchNotice = false
    validationError = ""
    persistCurrentDraft()
    emit()
    return true
  }

  function setValidationError(message: string): void {
    if (validationError === message) return
    validationError = message
    emit()
  }

  function clearValidationError(): void {
    setValidationError("")
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot() {
      return snapshot
    },
    editTokens(changes, context) {
      const result = applyTokenEdits({
        draft: history.present,
        changes,
        source: context.source,
        base: context.base,
        actual: context.actual,
        fromField: true,
        browserCheck,
      })
      if (!result.ok) return result
      const changed = commit(result.draft, { discrete: false })
      if (!changed) clearValidationError()
      return { ok: true, changed }
    },
    resetToken(key, context) {
      const result = applyTokenEdits({
        draft: history.present,
        changes: { [key]: "" },
        source: context.source,
        base: context.base,
        actual: context.actual,
        fromField: true,
        browserCheck,
      })
      if (!result.ok) return false
      const changed = commit(result.draft, { discrete: true })
      if (!changed) clearValidationError()
      return changed
    },
    updateSurfacePlan(mode, plan, context) {
      const next = applySurfacePlanChange(
        history.present,
        { [mode]: plan },
        context
      )
      const changed = commit(next, { discrete: false })
      if (!changed) clearValidationError()
      return changed
    },
    toggleContextual(enabled, context) {
      const next = applySurfacePlanChange(history.present, { enabled }, context)
      const changed = commit(next, { discrete: true })
      if (!changed) clearValidationError()
      return changed
    },
    applyContrastFix(fix) {
      if (fix.kind === "tokens") {
        const result = applyTokenEdits({
          draft: history.present,
          changes: fix.changes,
          source: fix.source,
          base: fix.base,
          actual: fix.actual,
          fromField: true,
          browserCheck,
        })
        if (!result.ok) return result
        const changed = commit(result.draft, { discrete: true })
        if (!changed) clearValidationError()
        return { ok: true, changed }
      }
      const next = applySurfacePlanChange(
        history.present,
        { [fix.mode]: fix.plan },
        { contextual: fix.contextual, seeds: fix.seeds }
      )
      const changed = commit(next, { discrete: true })
      if (!changed) clearValidationError()
      return { ok: true, changed }
    },
    switchPreset(name) {
      if (!knownThemes.has(name)) {
        return { changed: false, replacesEdits: false }
      }
      if (
        history.present.source.kind === "preset" &&
        history.present.source.name === name
      ) {
        clearValidationError()
        return { changed: false, replacesEdits: false }
      }
      const replacesEdits =
        countDraftEdits(history.present) > 0 ||
        history.present.source.kind === "imported"
      const next = applySwitchPreset(history.present, name)
      const changed = commit(next, {
        discrete: true,
        switchNotice: replacesEdits,
      })
      if (!changed) clearValidationError()
      return { changed, replacesEdits: changed && replacesEdits }
    },
    setMode(mode) {
      const changed = commit(applySetMode(history.present, mode), {
        discrete: true,
      })
      if (!changed) clearValidationError()
      return changed
    },
    toggleMode() {
      const nextMode = otherMode(history.present.mode)
      commit(applySetMode(history.present, nextMode), { discrete: true })
      return nextMode
    },
    setPalette(palette) {
      if (palette !== "" && !knownPalettes.has(palette)) return false
      const changed = commit(applySetPalette(history.present, palette), {
        discrete: true,
      })
      if (!changed) clearValidationError()
      return changed
    },
    setLink(group, linked) {
      const changed = commit(applySetLink(history.present, group, linked), {
        discrete: true,
      })
      if (!changed) clearValidationError()
      return changed
    },
    importProject(draft) {
      const changed = commit(draft, { discrete: true })
      if (!changed) clearValidationError()
      return changed
    },
    importCss(input) {
      const changed = commit(applyImportCss(history.present, input), {
        discrete: true,
      })
      if (!changed) clearValidationError()
      return changed
    },
    reset() {
      const changed = commit(applyResetDraft(history.present), {
        discrete: true,
      })
      if (!changed) clearValidationError()
      return changed
    },
    undo() {
      return move(true)
    },
    redo() {
      return move(false)
    },
    setCompareOriginal(next) {
      if (compareOriginal === next) return
      compareOriginal = next
      emit()
    },
    setValidationError,
    clearValidationError,
    dismissSwitchNotice() {
      if (!switchNotice) return
      switchNotice = false
      emit()
    },
    dismissStatusNotice() {
      if (statusNotice === "") return
      statusNotice = ""
      emit()
    },
  }
}
