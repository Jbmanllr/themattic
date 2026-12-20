import type { CssImportResult } from "./importCss.ts"

type ImportFileKind = "css" | "project"

type ImportInputState =
  | {
      readonly kind: "css"
      readonly text: string
      readonly filename: string
      readonly dryRunSource: string
      readonly dryRunResult: CssImportResult | null
    }
  | {
      readonly kind: "project"
      readonly filename: string
      readonly text: string
    }

type ImportSessionState = {
  readonly dragging: boolean
  readonly merge: boolean
  readonly fileError: string
  readonly activeReadSeq: number | null
  readonly input: ImportInputState
}

const EMPTY_CSS_INPUT: ImportInputState = {
  kind: "css",
  text: "",
  filename: "",
  dryRunSource: "",
  dryRunResult: null,
}

export const INITIAL_IMPORT_SESSION_STATE: ImportSessionState = {
  dragging: false,
  merge: false,
  fileError: "",
  activeReadSeq: null,
  input: EMPTY_CSS_INPUT,
}

type ImportSessionAction =
  | { readonly type: "reset" }
  | { readonly type: "setDragging"; readonly dragging: boolean }
  | { readonly type: "setMerge"; readonly merge: boolean }
  | { readonly type: "editCss"; readonly text: string }
  | { readonly type: "clearCss" }
  | { readonly type: "clearProject" }
  | { readonly type: "rejectFile"; readonly filename: string }
  | { readonly type: "startFileRead"; readonly seq: number }
  | {
      readonly type: "finishFileRead"
      readonly seq: number
      readonly filename: string
      readonly kind: ImportFileKind
      readonly text: string
    }
  | {
      readonly type: "failFileRead"
      readonly seq: number
      readonly filename: string
    }
  | {
      readonly type: "finishDryRun"
      readonly source: string
      readonly result: CssImportResult
    }

export function classifyImportFile(filename: string): ImportFileKind | null {
  const lower = filename.toLowerCase()
  if (lower.endsWith(".css")) return "css"
  if (lower.endsWith(".json")) return "project"
  return null
}

let readSeqCounter = 0

export function nextImportReadSeq(): number {
  readSeqCounter += 1
  return readSeqCounter
}

export function importSessionReducer(
  state: ImportSessionState,
  action: ImportSessionAction
): ImportSessionState {
  switch (action.type) {
    case "reset":
      return INITIAL_IMPORT_SESSION_STATE
    case "setDragging":
      return state.dragging === action.dragging
        ? state
        : { ...state, dragging: action.dragging }
    case "setMerge":
      return state.merge === action.merge
        ? state
        : { ...state, merge: action.merge }
    case "editCss": {
      const filename = state.input.kind === "css" ? state.input.filename : ""
      const trimmedEmpty = !action.text.trim()
      return {
        ...state,
        activeReadSeq: null,
        fileError: "",
        input: {
          kind: "css",
          text: action.text,
          filename,
          dryRunSource: trimmedEmpty
            ? ""
            : state.input.kind === "css"
              ? state.input.dryRunSource
              : "",
          dryRunResult: trimmedEmpty
            ? null
            : state.input.kind === "css"
              ? state.input.dryRunResult
              : null,
        },
      }
    }
    case "clearCss":
    case "clearProject":
      return {
        ...state,
        activeReadSeq: null,
        fileError: "",
        input: EMPTY_CSS_INPUT,
      }
    case "rejectFile":
      return {
        ...state,
        activeReadSeq: null,
        fileError: `Unsupported file “${action.filename}”. Choose a .css stylesheet or themattic.json Project file.`,
      }
    case "startFileRead":
      return {
        ...state,
        activeReadSeq: action.seq,
        fileError: "",
      }
    case "finishFileRead": {
      if (state.activeReadSeq !== action.seq) return state
      if (action.kind === "project") {
        return {
          ...state,
          activeReadSeq: null,
          fileError: "",
          input: {
            kind: "project",
            filename: action.filename,
            text: action.text,
          },
        }
      }
      const reusedDryRun =
        state.input.kind === "css" &&
        state.input.text === action.text &&
        state.input.dryRunSource === action.text &&
        state.input.dryRunResult !== null
          ? {
              dryRunSource: state.input.dryRunSource,
              dryRunResult: state.input.dryRunResult,
            }
          : { dryRunSource: "", dryRunResult: null }
      return {
        ...state,
        activeReadSeq: null,
        fileError: "",
        input: {
          kind: "css",
          filename: action.filename,
          text: action.text,
          ...reusedDryRun,
        },
      }
    }
    case "failFileRead":
      if (state.activeReadSeq !== action.seq) return state
      return {
        ...state,
        activeReadSeq: null,
        fileError: `Could not read “${action.filename}”.`,
      }
    case "finishDryRun":
      if (state.input.kind !== "css" || state.input.text !== action.source) {
        return state
      }
      return {
        ...state,
        input: {
          ...state.input,
          dryRunSource: action.source,
          dryRunResult: action.result,
        },
      }
    default: {
      const _exhaustive: never = action
      return _exhaustive
    }
  }
}

export function deriveCssDryRunState(state: ImportSessionState): {
  readonly activeDryRun: CssImportResult | null
  readonly isDryRunPending: boolean
} {
  if (state.input.kind !== "css") {
    return { activeDryRun: null, isDryRunPending: false }
  }
  const hasCss = state.input.text.trim().length > 0
  const isFresh = hasCss && state.input.dryRunSource === state.input.text
  return {
    activeDryRun: isFresh ? state.input.dryRunResult : null,
    isDryRunPending: hasCss && !isFresh,
  }
}
