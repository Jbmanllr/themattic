import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { ColorPanel } from "../ColorPanel";
import { MaterialPaint, paintTargetByKey } from "../MaterialPaint";
import { Picker, choices } from "../Picker";
import { ShadowEditor } from "../ShadowEditor";
import { Percent, Spacing, type Links } from "../Sizing";
import { bars, dots, gradientBars } from "../finishes";
import { isGlassTint } from "../editor";
import type { Plan, Role, Surface } from "../chroma";
import type { PaintTarget } from "../paintTargets";
import {
  ChoiceField,
  SharedGlassControls,
  StudioSection,
  TokenField,
} from "./StudioField";
import { paintSummary, shadowSummary } from "./summary";
import type { FoundationSection, InspectorHelpers } from "./types";

const sharedShadowKeys = ["tm-surface-shadow", "tm-control-shadow"] as const;
const sharedPaintKeys = [
  "tm-material-image",
  "tm-canvas-image",
  "tm-surface-image",
  "tm-page-image",
  "tm-chart-image",
] as const;
const sharedPaintLabels: Record<string, string> = {
  "tm-surface-image": "Shared panels",
};
const directOverrideKeys = [
  "primary",
  "primary-foreground",
  "tm-action-primary-hover",
  "tm-button-primary-hover",
  "tm-action-neutral-hover",
  "secondary",
  "tm-action-secondary-hover",
  "accent",
  "background",
  "foreground",
] as const;

function fontChoices(stacks: string[]) {
  const seen = new Set<string>();
  return stacks.flatMap((value) => {
    if (!value) return [];
    const label =
      value === "var(--font-sans)"
        ? "Body font"
        : value === "var(--font-serif)"
          ? "Theme serif"
          : value === "var(--font-mono)"
            ? "Theme mono"
            : value.split(",")[0].trim().replaceAll(/['"]/g, "");
    if (seen.has(label)) return [];
    seen.add(label);
    return [{ value, label }];
  });
}

function showControls(el: HTMLDivElement | null) {
  el?.scrollIntoView({ block: "start" });
}

export function FoundationsTab({
  helpers,
  section,
  setSection,
  themeName,
  palette,
  paletteNames,
  onPaletteChange,
  paletteScore,
  enabled,
  plan,
  initialPlan,
  otherPlan,
  onColorChange,
  onUpdateOther,
  onToggleContextual,
  selection,
  onSelectColor,
  page,
  onCompareSurfaces,
  links,
  onLinkChange,
  typefaces,
  autoScrollMaterials,
}: {
  helpers: InspectorHelpers;
  section: FoundationSection | "";
  setSection: (next: FoundationSection | "") => void;
  themeName: string;
  palette: string;
  paletteNames: string[];
  onPaletteChange: (next: string) => void;
  paletteScore: number | undefined;
  enabled: boolean;
  plan: Plan;
  initialPlan: Plan;
  otherPlan: Plan;
  onColorChange: (plan: Plan) => void;
  onUpdateOther: (plan: Plan) => void;
  onToggleContextual: (enabled: boolean) => void;
  selection: { zone: Surface; key: Role };
  onSelectColor: (zone: Surface, key: Role) => void;
  page: string;
  onCompareSurfaces: () => void;
  links: Links;
  onLinkChange: (group: "spacing" | "padding" | "gap", value: boolean) => void;
  typefaces: string[];
  autoScrollMaterials: boolean;
}) {
  const { actual, base, edits, mode, pixels, edit, write, reset, indicate } =
    helpers;
  const [sharedPaint, setSharedPaint] = useState<PaintTarget>(
    () =>
      paintTargetByKey.get("tm-surface-image") ??
      paintTargetByKey.get("tm-material-image")!,
  );

  const sizing = useMemo(
    () => ({ tokens: actual, pixels, reset, write }),
    [actual, pixels, reset, write],
  );

  const hasMaterial = useMemo(
    () =>
      Object.entries(actual).some(
        ([k, v]) =>
          (k.endsWith("-image") && v !== "none") ||
          (isGlassTint(k) && parseFloat(v) < 100),
      ),
    [actual],
  );

  const directOverrideCount = useMemo(
    () =>
      directOverrideKeys.filter((k) => Object.hasOwn(edits[mode], k)).length,
    [edits, mode],
  );

  const bodyFonts = useMemo(
    () =>
      fontChoices([
        actual["font-sans"] || "system-ui",
        ...typefaces,
        '"Inter Variable", sans-serif',
        '"Geist Variable", sans-serif',
        '"Source Serif 4 Variable", serif',
        '"JetBrains Mono Variable", monospace',
        "system-ui",
      ]),
    [actual, typefaces],
  );

  const headingFonts = useMemo(
    () =>
      fontChoices([
        actual["tm-heading-font"] || "var(--font-sans)",
        "var(--font-sans)",
        "var(--font-serif)",
        "var(--font-mono)",
        ...typefaces,
      ]),
    [actual, typefaces],
  );

  const elevationSummary = useMemo(() => {
    const sh = shadowSummary(actual, sharedShadowKeys);
    const pt = paintSummary(actual, sharedPaintKeys, [
      "tm-surface-",
      "tm-control-",
    ]);
    if (pt.active) return pt;
    return sh;
  }, [actual]);

  const paletteItems = useMemo(
    () => [{ value: "", label: "From theme" }, ...choices(paletteNames)],
    [paletteNames],
  );

  const presetPaint =
    (mode === "dark" ? base.dark[sharedPaint.key] : undefined) ??
    base.light[sharedPaint.key];

  return (
    <div className="inspector-sections">
      <StudioSection
        title="Colors"
        open={section === "colors"}
        onOpenChange={(next) => setSection(next ? "colors" : "")}
        badge={palette || (enabled ? "Contextual" : undefined)}
        active={Boolean(palette || enabled)}
      >
        <div className="line">
          <Label htmlFor="palette-choice">Palette</Label>
          <Picker
            id="palette-choice"
            label="Palette"
            value={palette}
            items={paletteItems}
            onChange={onPaletteChange}
          />
        </div>
        {paletteScore !== undefined && paletteScore < 4.5 && (
          <small role="status" className="hint">
            Primary text on primary is {paletteScore.toFixed(2)}:1 in this
            palette. Adjust either color below to reach 4.5:1.
          </small>
        )}
        <ColorPanel
          edits={edits[mode]}
          material={hasMaterial}
          enabled={enabled}
          plan={plan}
          other={otherPlan}
          updateOther={onUpdateOther}
          initial={initialPlan}
          mode={mode}
          onEnabled={onToggleContextual}
          selection={selection}
          select={onSelectColor}
          onChange={onColorChange}
        />
        {page !== "Colors" && (
          <Button size="sm" variant="outline" onClick={onCompareSurfaces}>
            Compare surfaces
          </Button>
        )}
        <Collapsible defaultOpen={false} className="sub-disclosure">
          <CollapsibleTrigger
            render={<Button variant="ghost" size="sm" className="sub-trigger" />}
          >
            <ChevronRight data-icon="inline-start" />
            <span>Advanced · Direct overrides</span>
            {directOverrideCount > 0 && (
              <span className="fold-badge fold-badge-active">
                {directOverrideCount}
              </span>
            )}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="sub-fields">
              <p>
                Direct overrides in {mode} mode take priority over generated
                colors. Reset a value to restore its link.
              </p>
              <TokenField
                helpers={helpers}
                label="Primary"
                token="primary"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Text on primary"
                token="primary-foreground"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Action hover"
                token="tm-action-primary-hover"
                fallback={actual["tm-zone-page-action-hover"] || actual.primary}
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Button hover"
                token="tm-button-primary-hover"
                fallback={
                  actual["tm-action-primary-hover"] ||
                  actual["tm-zone-page-action-hover"] ||
                  actual.primary
                }
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Neutral hover"
                token="tm-action-neutral-hover"
                fallback={actual["tm-zone-page-hover"] || actual.muted}
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Secondary"
                token="secondary"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Secondary hover"
                token="tm-action-secondary-hover"
                fallback={actual["tm-zone-page-hover"] || actual.secondary}
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Accent surface"
                token="accent"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Background"
                token="background"
                kind="color"
              />
              <TokenField
                helpers={helpers}
                label="Foreground"
                token="foreground"
                kind="color"
              />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </StudioSection>

      <StudioSection
        title="Scale & Radius"
        open={section === "scale"}
        onOpenChange={(next) => setSection(next ? "scale" : "")}
        badge={actual["tm-scale"] ?? "100%"}
        active={Boolean(actual["tm-scale"] && actual["tm-scale"] !== "100%")}
      >
        <Percent {...sizing} />
        <Spacing
          key={themeName}
          {...sizing}
          links={links}
          link={onLinkChange}
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token="radius"
          fallback="0.625rem"
          kind="length"
          limit={32}
        />
        <small className="hint">
          Radius links preset corners to the scale. Component edits take
          priority. Reset restores preset shapes.
        </small>

        <div className="studio-subgroup">
          <div className="subgroup-head">
            <b>Shared controls</b>
            <small className="hint">
              Buttons, Inputs, and Selects inherit height, radius, and padding
              from these defaults unless overridden.
            </small>
          </div>
          <div
            onFocusCapture={() => indicate("tm-control-scale")}
            onPointerDownCapture={() => indicate("tm-control-scale")}
          >
            <Percent control {...sizing} />
          </div>
          <TokenField
            helpers={helpers}
            label="Base height"
            token="tm-control-height"
            fallback={
              actual["tm-control-base-height"] ??
              "var(--tm-control-base-height)"
            }
            kind="length"
            limit={64}
          />
          <TokenField
            helpers={helpers}
            label="Base radius"
            token="tm-control-radius"
            fallback={actual["tm-control-radius"] || "var(--tm-control-radius)"}
            kind="length"
            limit={32}
          />
          <TokenField
            helpers={helpers}
            label="Action padding"
            token="tm-action-padding"
            fallback={actual["tm-action-padding"] || "var(--tm-action-padding)"}
            kind="length"
            limit={40}
          />
          <TokenField
            helpers={helpers}
            label="Field padding"
            token="tm-field-padding"
            fallback="var(--tm-field-padding)"
            kind="length"
            limit={40}
          />
        </div>
      </StudioSection>

      <StudioSection
        title="Typography"
        open={section === "typography"}
        onOpenChange={(next) => setSection(next ? "typography" : "")}
      >
        <div className="line font">
          <Label htmlFor="font-choice">Body font</Label>
          <Picker
            id="font-choice"
            label="Body font"
            value={actual["font-sans"] || "system-ui"}
            items={bodyFonts}
            onChange={(font) => edit("font-sans", font)}
          />
        </div>
        <div className="line font">
          <Label htmlFor="heading-choice">Heading font</Label>
          <Picker
            id="heading-choice"
            label="Heading font"
            value={actual["tm-heading-font"] || "var(--font-sans)"}
            items={headingFonts}
            onChange={(v) => edit("tm-heading-font", v)}
          />
        </div>
        <TokenField
          helpers={helpers}
          label="Heading size"
          token="tm-heading-size"
          fallback="1.55rem"
          kind="length"
          limit={72}
        />
        <TokenField
          helpers={helpers}
          label="Action size"
          token="tm-action-size"
          kind="length"
          limit={24}
        />
        <TokenField
          helpers={helpers}
          label="Action weight"
          token="tm-action-weight"
          kind="text"
        />
        <TokenField
          helpers={helpers}
          label="Action line height"
          token="tm-action-leading"
          kind="text"
        />
        <TokenField
          helpers={helpers}
          label="Action tracking"
          token="tm-action-tracking"
          fallback="normal"
          kind="text"
        />
        <TokenField
          helpers={helpers}
          label="Field size"
          token="tm-field-size"
          kind="length"
          limit={24}
        />
        <TokenField
          helpers={helpers}
          label="Label size"
          token="tm-label-size"
          fallback="var(--text-sm)"
          kind="text"
        />
        <TokenField
          helpers={helpers}
          label="Card title size"
          token="tm-title-size"
          fallback="var(--text-base)"
          kind="text"
        />
      </StudioSection>

      <StudioSection
        title="Materials & Elevation"
        open={section === "materials"}
        onOpenChange={(next) => setSection(next ? "materials" : "")}
        badge={elevationSummary.label}
        active={elevationSummary.active}
        optional
        contentRef={autoScrollMaterials ? showControls : undefined}
      >
        <div className="studio-subgroup studio-subgroup-first">
          <b className="subgroup-title">Shared shadows</b>
          <ShadowEditor
            key={themeName + "-shared-shadows"}
            tokens={actual}
            mode={mode}
            edit={edit}
            reset={reset}
            allowedTargets={sharedShadowKeys}
          />
        </div>

        <div className="studio-subgroup">
          <b className="subgroup-title">Shared surfaces &amp; patterns</b>
          <ChoiceField
            helpers={helpers}
            label="Page texture"
            token="tm-page-image"
            options={{ Off: "none", Dots: dots }}
          />
          {actual["tm-page-image"] && actual["tm-page-image"] !== "none" && (
            <TokenField
              helpers={helpers}
              label="Texture repeat"
              token="tm-page-period"
              fallback="auto"
              kind="length"
              limit={64}
            />
          )}
          <ChoiceField
            helpers={helpers}
            label="Chart bars"
            token="tm-chart-image"
            options={{
              Solid: "linear-gradient(var(--primary),var(--primary))",
              Segments: bars,
              Gradient: gradientBars,
            }}
            fallback="linear-gradient(var(--primary),var(--primary))"
          />
          <MaterialPaint
            key={themeName + mode + "-shared-paint"}
            target={sharedPaint}
            choose={setSharedPaint}
            mode={mode}
            write={write}
            tokens={actual}
            preset={presetPaint}
            edit={edit}
            reset={reset(sharedPaint.key)}
            allowedTargets={sharedPaintKeys}
            labelOverrides={sharedPaintLabels}
          />
        </div>

        <div className="studio-subgroup">
          <b className="subgroup-title">Shared glass</b>
          <SharedGlassControls helpers={helpers} part="surface" />
          <SharedGlassControls helpers={helpers} part="control" />
          <small className="hint">
            Lower tint opacity below 100% to reveal frosted backdrops. Per-component
            overrides live in the Components tab.
          </small>
        </div>
      </StudioSection>

      <StudioSection
        title="Focus"
        open={section === "focus"}
        onOpenChange={(next) => setSection(next ? "focus" : "")}
      >
        <TokenField
          helpers={helpers}
          label="Ring color"
          token="ring"
          kind="color"
        />
        <TokenField
          helpers={helpers}
          label="Width"
          token="tm-focus-width"
          kind="length"
          limit={8}
        />
        <TokenField
          helpers={helpers}
          label="Opacity"
          token="tm-focus-opacity"
          kind="length"
          limit={100}
        />
        <p>Press Tab in the preview to inspect keyboard focus.</p>
      </StudioSection>
    </div>
  );
}
