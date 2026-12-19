import { Suspense, useMemo } from "react"
import { arc, presetToken, requirePaintTarget } from "@themattic/theme"
import { COMPONENT_FAMILIES, requireGlassScope } from "../componentFamilies"
import {
  ChoiceField,
  LocalGlassControls,
  StudioSection,
  TokenField,
} from "../StudioField"
import { ornamentsSummary, paintSummary, shadowSummary } from "../summary"
import type { InspectorHelpers } from "../types"
import {
  FrameStyleControls,
  InlinePaintDisclosure,
  MaterialPaint,
  ShadowEditor,
} from "./shared"

const spec = COMPONENT_FAMILIES.cards
const paintTargets =
  spec.paint.kind === "targets" ? spec.paint.targets : undefined
const cardTarget = requirePaintTarget(spec.paint.defaultTarget)
const cardGlass = requireGlassScope(cardTarget)

export function CardsFamily({
  helpers,
  themeName,
  cardsShadowOpen,
  setCardsShadowOpen,
}: {
  helpers: InspectorHelpers
  themeName: string
  cardsShadowOpen: boolean
  setCardsShadowOpen: (open: boolean) => void
}) {
  const { actual, base, mode, edit, write, reset } = helpers

  const shadows = useMemo(
    () => shadowSummary(actual, spec.shadowKeys),
    [actual]
  )
  const paint = useMemo(
    () => paintSummary(actual, spec.paintSummaryKeys, spec.glassPrefixes),
    [actual]
  )
  const ornaments = useMemo(() => ornamentsSummary(actual, "card"), [actual])

  const cardFrameEnabled =
    (actual["tm-card-frame"] ?? actual["tm-finish-frame"]) === "block" ||
    (actual["tm-dialog-frame"] ?? actual["tm-finish-frame"]) === "block"

  return (
    <div className="inspector-sections">
      <StudioSection title="Layout & Border" defaultOpen>
        <TokenField
          helpers={helpers}
          label="Card fill"
          token="tm-card-fill"
          fallback={actual.card}
          kind="color"
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token="tm-card-radius"
          kind="length"
          limit={40}
        />
        <TokenField
          helpers={helpers}
          label="Spacing"
          token="tm-card-space"
          fallback="calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps,4))"
          kind="length"
          limit={40}
        />
        <TokenField
          helpers={helpers}
          label="Small card"
          token="tm-card-space-sm"
          fallback="calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps-sm,3))"
          kind="length"
          limit={40}
        />
        <TokenField
          helpers={helpers}
          label="Border width"
          token="tm-card-width"
          fallback="1px"
          kind="length"
          limit={5}
        />
        <TokenField
          helpers={helpers}
          label="Border color"
          token="tm-card-border"
          fallback={actual.border}
          kind="color"
        />
      </StudioSection>

      <StudioSection
        title="Shadow"
        open={cardsShadowOpen}
        onOpenChange={setCardsShadowOpen}
        optional
        badge={shadows.label}
        active={shadows.active}
      >
        <Suspense
          fallback={<small className="hint">Loading shadow editor…</small>}
        >
          <ShadowEditor
            key={themeName + "-card-shadow"}
            tokens={actual}
            base={base}
            mode={mode}
            edit={edit}
            reset={reset}
            allowedTargets={spec.shadowKeys}
          />
        </Suspense>
      </StudioSection>

      <StudioSection
        title="Material & Glass"
        defaultOpen={false}
        optional
        badge={paint.label}
        active={paint.active}
      >
        <Suspense
          fallback={<small className="hint">Loading paint editor…</small>}
        >
          <MaterialPaint
            key={themeName + mode + "-card-paint"}
            target={cardTarget}
            choose={() => {}}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetToken(base, mode, cardTarget.key)}
            edit={edit}
            reset={reset(cardTarget.key)}
            allowedTargets={paintTargets}
          />
        </Suspense>
        <LocalGlassControls
          helpers={helpers}
          label="Card"
          prefix={cardGlass.prefix}
          base={cardGlass.base}
          frostValue={cardGlass.frost}
        />
      </StudioSection>

      <StudioSection
        title="Frames & Ornaments"
        defaultOpen={false}
        optional
        badge={ornaments.label}
        active={ornaments.active}
      >
        <ChoiceField
          helpers={helpers}
          label="Inset frame"
          token="tm-finish-frame"
          options={{ Off: "none", On: "block" }}
        />
        <ChoiceField
          helpers={helpers}
          label="Card frame"
          token="tm-card-frame"
          options={{ Inherit: "initial", On: "block", Off: "none" }}
          fallback="initial"
        />
        {cardFrameEnabled && (
          <FrameStyleControls helpers={helpers} themeName={themeName} />
        )}

        <div className="studio-subgroup">
          <ChoiceField
            helpers={helpers}
            label="Card edge"
            token="tm-card-rule"
            options={{
              Off: "0px",
              Top: "3px 0 0",
              Left: "0 0 0 3px",
              Bottom: "0 0 3px",
            }}
            fallback="0px"
          />
          <TokenField
            helpers={helpers}
            label="Line color"
            token="tm-finish-color"
            fallback="var(--primary)"
            kind="color"
          />
          <TokenField
            helpers={helpers}
            label="Title rule"
            token="tm-title-rule-height"
            fallback="0px"
            kind="length"
            limit={24}
          />
          <InlinePaintDisclosure
            helpers={helpers}
            themeName={themeName}
            targetKey="tm-title-rule-image"
            title="Title gradient"
          />
        </div>

        <div className="studio-subgroup">
          <b className="subgroup-title">Header art &amp; mask</b>
          <ChoiceField
            helpers={helpers}
            label="Header art"
            token="tm-action-image"
            options={{ Off: "none", Arc: arc }}
          />
          <InlinePaintDisclosure
            helpers={helpers}
            themeName={themeName}
            targetKey="tm-action-image"
            title="Header art layers"
            labelOverride="Header art"
          />
          {actual["tm-action-image"] &&
            actual["tm-action-image"] !== "none" && (
              <>
                <TokenField
                  helpers={helpers}
                  label="Art height"
                  token="tm-action-height"
                  fallback="100%"
                  kind="length"
                  limit={240}
                />
                <InlinePaintDisclosure
                  helpers={helpers}
                  themeName={themeName}
                  targetKey="tm-action-mask-image"
                  title="Header mask"
                  labelOverride="Header mask"
                />
              </>
            )}
        </div>
      </StudioSection>
    </div>
  )
}
