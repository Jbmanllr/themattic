import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { parseCssImport } from "../../src/inspector/importCss.ts"
import {
  INITIAL_IMPORT_SESSION_STATE,
  classifyImportFile,
  deriveCssDryRunState,
  importSessionReducer,
  nextImportReadSeq,
} from "../../src/inspector/importSession.ts"

describe("importSession reducer and selectors", () => {
  it("classifies .css and .json filenames case-insensitively and rejects other extensions", () => {
    assert.equal(classifyImportFile("theme.css"), "css")
    assert.equal(classifyImportFile("THEME.CSS"), "css")
    assert.equal(classifyImportFile("themattic.json"), "project")
    assert.equal(classifyImportFile("BACKUP.JSON"), "project")
    assert.equal(classifyImportFile("notes.txt"), null)
    assert.equal(classifyImportFile("archive.tar.gz"), null)
  })

  it("tracks CSS edits, debounced dry-run freshness, and ignores stale dry-run results", () => {
    let state = INITIAL_IMPORT_SESSION_STATE
    const cssA = ":root { --primary: #2563eb; }"
    const cssB = ":root { --primary: #16a34a; }"

    state = importSessionReducer(state, { type: "editCss", text: cssA })
    assert.equal(state.input.kind, "css")
    assert.deepEqual(deriveCssDryRunState(state), {
      activeDryRun: null,
      isDryRunPending: true,
    })

    const parsedA = parseCssImport(cssA)
    state = importSessionReducer(state, {
      type: "finishDryRun",
      source: cssA,
      result: parsedA,
    })
    assert.equal(deriveCssDryRunState(state).isDryRunPending, false)
    assert.equal(deriveCssDryRunState(state).activeDryRun, parsedA)

    // Editing to cssB immediately marks dry-run pending again
    state = importSessionReducer(state, { type: "editCss", text: cssB })
    assert.equal(deriveCssDryRunState(state).isDryRunPending, true)
    assert.equal(deriveCssDryRunState(state).activeDryRun, null)

    // Stale dry-run for cssA must be ignored
    const afterStale = importSessionReducer(state, {
      type: "finishDryRun",
      source: cssA,
      result: parsedA,
    })
    assert.equal(afterStale, state)

    // Clearing to whitespace cancels pending dry-run state
    const blank = importSessionReducer(state, { type: "editCss", text: "   " })
    assert.deepEqual(deriveCssDryRunState(blank), {
      activeDryRun: null,
      isDryRunPending: false,
    })
  })

  it("drops stale async file reads when superseded by newer reads, typing, clearing, or reset", () => {
    const seq1 = nextImportReadSeq()
    const seq2 = nextImportReadSeq()
    assert.ok(seq2 > seq1)

    let state = importSessionReducer(INITIAL_IMPORT_SESSION_STATE, {
      type: "startFileRead",
      seq: seq1,
    })
    assert.equal(state.activeReadSeq, seq1)

    // Second file read supersedes seq1
    state = importSessionReducer(state, { type: "startFileRead", seq: seq2 })
    assert.equal(state.activeReadSeq, seq2)

    // Late resolution of seq1 is ignored
    const ignored = importSessionReducer(state, {
      type: "finishFileRead",
      seq: seq1,
      filename: "old.css",
      kind: "css",
      text: ":root { --primary: red; }",
    })
    assert.equal(ignored, state)

    // Resolution of seq2 loads project mode cleanly
    state = importSessionReducer(state, {
      type: "finishFileRead",
      seq: seq2,
      filename: "themattic.json",
      kind: "project",
      text: '{"format":"themattic-project"}',
    })
    assert.equal(state.activeReadSeq, null)
    assert.deepEqual(state.input, {
      kind: "project",
      filename: "themattic.json",
      text: '{"format":"themattic-project"}',
    })
    assert.deepEqual(deriveCssDryRunState(state), {
      activeDryRun: null,
      isDryRunPending: false,
    })

    // Clearing project returns to empty CSS input
    state = importSessionReducer(state, { type: "clearProject" })
    assert.equal(state.input.kind, "css")
    assert.equal(state.input.text, "")

    // Rejecting unsupported file cancels an active read and records error
    const seq3 = nextImportReadSeq()
    state = importSessionReducer(state, { type: "startFileRead", seq: seq3 })
    state = importSessionReducer(state, {
      type: "rejectFile",
      filename: "theme.yaml",
    })
    assert.equal(state.activeReadSeq, null)
    assert.match(state.fileError, /Unsupported file “theme\.yaml”/)

    // Stale read failure for seq3 is ignored after rejectFile
    const ignoredFail = importSessionReducer(state, {
      type: "failFileRead",
      seq: seq3,
      filename: "slow.css",
    })
    assert.equal(ignoredFail, state)

    // Active read failure surfaces readable error; reset clears all state
    const seq4 = nextImportReadSeq()
    state = importSessionReducer(state, { type: "setMerge", merge: true })
    state = importSessionReducer(state, { type: "setDragging", dragging: true })
    state = importSessionReducer(state, { type: "startFileRead", seq: seq4 })
    state = importSessionReducer(state, {
      type: "failFileRead",
      seq: seq4,
      filename: "broken.css",
    })
    assert.equal(state.fileError, "Could not read “broken.css”.")

    const reset = importSessionReducer(state, { type: "reset" })
    assert.equal(reset, INITIAL_IMPORT_SESSION_STATE)
  })

  it("preserves fresh dry-run results when uploading a .css file with text identical to existing CSS input", () => {
    const css = ":root { --primary: #2563eb; }"
    const parsed = parseCssImport(css)
    let state = importSessionReducer(INITIAL_IMPORT_SESSION_STATE, {
      type: "editCss",
      text: css,
    })
    state = importSessionReducer(state, {
      type: "finishDryRun",
      source: css,
      result: parsed,
    })
    assert.equal(deriveCssDryRunState(state).isDryRunPending, false)
    assert.equal(deriveCssDryRunState(state).activeDryRun, parsed)

    // Uploading a .css file whose contents match the already-checked text must
    // preserve the fresh dry-run result instead of resetting into pending state.
    const seq = nextImportReadSeq()
    state = importSessionReducer(state, { type: "startFileRead", seq })
    state = importSessionReducer(state, {
      type: "finishFileRead",
      seq,
      filename: "same.css",
      kind: "css",
      text: css,
    })
    assert.equal(state.input.kind, "css")
    if (state.input.kind === "css") {
      assert.equal(state.input.filename, "same.css")
      assert.equal(state.input.text, css)
    }
    assert.deepEqual(deriveCssDryRunState(state), {
      activeDryRun: parsed,
      isDryRunPending: false,
    })

    // Uploading a .css file with different text still invalidates the prior dry-run.
    const nextCss = ":root { --primary: #16a34a; }"
    const seq2 = nextImportReadSeq()
    state = importSessionReducer(state, { type: "startFileRead", seq: seq2 })
    state = importSessionReducer(state, {
      type: "finishFileRead",
      seq: seq2,
      filename: "other.css",
      kind: "css",
      text: nextCss,
    })
    assert.deepEqual(deriveCssDryRunState(state), {
      activeDryRun: null,
      isDryRunPending: true,
    })
  })
})
