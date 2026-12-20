import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  applyGestureFocusLeave,
  commitTimeline,
  createTimeline,
  moveTimeline,
  resolveTimelineInput,
  type TimelineElement,
  type TimelineGesture,
  type TimelineNode,
} from "../../src/useTimeline.ts"

type Draft = { opacity: number; blur: number }
const sameDraft = (a: Draft, b: Draft) =>
  a.opacity === b.opacity && a.blur === b.blur

class FakeElement implements TimelineElement {
  readonly id: string
  readonly children: FakeElement[] = []
  private readonly editable: boolean

  constructor(id: string, { editable = false } = {}) {
    this.id = id
    this.editable = editable
  }

  append(child: FakeElement): FakeElement {
    this.children.push(child)
    return child
  }

  contains(other: TimelineNode | null): boolean {
    if (!other) return false
    if (other === this) return true
    return this.children.some((child) => child.contains(other))
  }

  matches(selector: string): boolean {
    return this.editable && selector === "input:not([type=file]),[role=slider]"
  }
}

describe("useTimeline state machine", () => {
  it("ignores no-op fresh objects with equal content without pushing empty Undo or wiping Redo", () => {
    const t0 = createTimeline<Draft>({ opacity: 20, blur: 10 })
    const t1 = commitTimeline(
      t0,
      { opacity: 40, blur: 10 },
      null,
      100,
      sameDraft
    )
    const undone = moveTimeline(t1, true)
    assert.deepEqual(undone.present, { opacity: 20, blur: 10 })
    assert.equal(undone.past.length, 0)
    assert.equal(undone.future.length, 1)

    // Re-importing identical JSON/CSS, re-clicking active swatch, or clamped ArrowDown
    // produces a fresh object with identical content.
    const afterNoop = commitTimeline(
      undone,
      { opacity: 20, blur: 10 },
      null,
      200,
      sameDraft
    )
    assert.equal(afterNoop, undone)
    assert.equal(afterNoop.past.length, 0)
    assert.equal(afterNoop.future.length, 1)
    assert.deepEqual(moveTimeline(afterNoop, false).present, {
      opacity: 40,
      blur: 10,
    })
  })

  it("drops the Undo step when a grouped drag returns to its starting value", () => {
    const step = Symbol("drag")
    const t0 = createTimeline<Draft>({ opacity: 20, blur: 10 })
    const t1 = commitTimeline(
      t0,
      { opacity: 50, blur: 10 },
      step,
      100,
      sameDraft
    )
    assert.equal(t1.past.length, 1)

    const back = commitTimeline(
      t1,
      { opacity: 20, blur: 10 },
      step,
      200,
      sameDraft
    )
    assert.equal(back.past.length, 0)
    assert.deepEqual(back.present, { opacity: 20, blur: 10 })
    assert.equal(back.input, null)
  })

  it("keeps held pointer drag split from keyboard focus edits on another control without cross-control or cross-drag merging", () => {
    const body = new FakeElement("body")
    const aside = body.append(new FakeElement("aside"))
    const sliderA = aside.append(new FakeElement("slider-opacity"))
    const rangeA = sliderA.append(
      new FakeElement("range-opacity", { editable: true })
    )
    const blurInput = aside.append(
      new FakeElement("input-blur", { editable: true })
    )

    // 1. Start dragging sliderA; focus lands on sliderA's range input (or ancestor aside)
    let gesture: TimelineGesture | null = {
      step: Symbol("drag-1"),
      slider: sliderA,
      split: false,
    }
    // Ancestor focus (e.g. aside) or child range focus does NOT split the gesture
    gesture = applyGestureFocusLeave(gesture, aside, body)
    assert.equal(gesture?.split, false)
    gesture = applyGestureFocusLeave(gesture, rangeA, body)
    assert.equal(gesture?.split, false)

    let timeline = createTimeline<Draft>({ opacity: 20, blur: 10 })
    const input1 = resolveTimelineInput({
      gesture,
      activeElement: rangeA,
      body,
    })
    assert.equal(input1, gesture?.step)
    timeline = commitTimeline(
      timeline,
      { opacity: 40, blur: 10 },
      input1,
      100,
      sameDraft
    )
    // Pausing > 650ms inside the same drag still groups
    timeline = commitTimeline(
      timeline,
      { opacity: 50, blur: 10 },
      resolveTimelineInput({ gesture, activeElement: rangeA, body }),
      2000,
      sameDraft
    )
    assert.equal(timeline.past.length, 1)

    // 2. While still holding pointer on sliderA, Tab moves focus to blurInput
    gesture = applyGestureFocusLeave(gesture, blurInput, body)
    assert.ok(
      gesture !== null,
      "held gesture must remain tracked until pointerup"
    )
    assert.equal(gesture.split, true)

    // 3. Typing into blurInput while pointer is still held must NOT group with drag
    //    AND must NOT record blurInput as s.input
    const blurStepInput = resolveTimelineInput({
      gesture,
      activeElement: blurInput,
      body,
    })
    assert.equal(blurStepInput, null)
    timeline = commitTimeline(
      timeline,
      { opacity: 50, blur: 33 },
      blurStepInput,
      2050,
      sameDraft
    )
    assert.equal(timeline.past.length, 2)

    // 4. Continuing to drag the still-held sliderA within 650ms must NOT merge
    //    into blurInput's step
    const postSplitDragInput = resolveTimelineInput({
      gesture,
      activeElement: blurInput,
      body,
    })
    assert.equal(postSplitDragInput, null)
    timeline = commitTimeline(
      timeline,
      { opacity: 70, blur: 33 },
      postSplitDragInput,
      2100,
      sameDraft
    )
    assert.equal(timeline.past.length, 3)

    // 5. Ending drag 1 and immediately starting drag 2 (< 650ms) and tabbing to
    //    blurInput must also NEVER merge drag 2 into drag 1
    const drag2 = applyGestureFocusLeave(
      { step: Symbol("drag-2"), slider: sliderA, split: false },
      blurInput,
      body
    )
    const drag2Input = resolveTimelineInput({
      gesture: drag2,
      activeElement: blurInput,
      body,
    })
    assert.equal(drag2Input, null)
    timeline = commitTimeline(
      timeline,
      { opacity: 80, blur: 33 },
      drag2Input,
      2150,
      sameDraft
    )
    assert.equal(timeline.past.length, 4)

    // Undo steps stay strictly isolated
    const undo1 = moveTimeline(timeline, true)
    assert.deepEqual(undo1.present, { opacity: 70, blur: 33 })
    const undo2 = moveTimeline(undo1, true)
    assert.deepEqual(undo2.present, { opacity: 50, blur: 33 })
    const undo3 = moveTimeline(undo2, true)
    assert.deepEqual(undo3.present, { opacity: 50, blur: 10 })
    const undo4 = moveTimeline(undo3, true)
    assert.deepEqual(undo4.present, { opacity: 20, blur: 10 })
  })

  it("never groups while a pointer gesture is active and focus is already on another control outside the slider", () => {
    const body = new FakeElement("body")
    const aside = body.append(new FakeElement("aside"))
    const sliderA = aside.append(new FakeElement("slider-a"))
    const otherInput = aside.append(
      new FakeElement("input-other", { editable: true })
    )

    // Focus was already on otherInput BEFORE pointerdown (no focusin fired)
    const gesture: TimelineGesture = {
      step: Symbol("drag-pre-focused-elsewhere"),
      slider: sliderA,
      split: false,
    }
    assert.equal(
      resolveTimelineInput({ gesture, activeElement: otherInput, body }),
      null
    )

    // Focus on body or ancestor aside is NOT ambiguous
    assert.equal(
      resolveTimelineInput({ gesture, activeElement: body, body }),
      gesture.step
    )
    assert.equal(
      resolveTimelineInput({ gesture, activeElement: aside, body }),
      gesture.step
    )
  })

  it("isolates newStep commits before and after, and keeps regular input grouping within 650ms", () => {
    const body = new FakeElement("body")
    const input = body.append(new FakeElement("field", { editable: true }))

    let timeline = createTimeline<Draft>({ opacity: 20, blur: 10 })
    const fieldInput = resolveTimelineInput({
      gesture: null,
      activeElement: input,
      body,
    })
    assert.equal(fieldInput, input)

    timeline = commitTimeline(
      timeline,
      { opacity: 20, blur: 11 },
      fieldInput,
      100,
      sameDraft
    )
    timeline = commitTimeline(
      timeline,
      { opacity: 20, blur: 12 },
      fieldInput,
      400,
      sameDraft
    )
    assert.equal(timeline.past.length, 1)

    // Standalone newStep never joins previous step
    timeline = commitTimeline(
      timeline,
      { opacity: 99, blur: 99 },
      resolveTimelineInput({
        gesture: null,
        activeElement: input,
        body,
        newStep: true,
      }),
      450,
      sameDraft
    )
    assert.equal(timeline.past.length, 2)

    // Subsequent edit never joins the newStep either
    timeline = commitTimeline(
      timeline,
      { opacity: 99, blur: 98 },
      fieldInput,
      500,
      sameDraft
    )
    assert.equal(timeline.past.length, 3)
  })
})
