import { useId, useState } from "react";
import { ChevronRight, Pipette, RotateCcw } from "lucide-react";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Picker } from "./Picker";
import { Scale } from "./StudioControls";
import { TailwindColorPicker } from "./TailwindColorPicker";
import { StudioSubsection } from "./inspector/StudioField";
import type { Mode, Tokens } from "./editor";
import { auditRow } from "./colorTheme";
import {
  checks,
  clipped,
  compute,
  cssVal,
  difference,
  fixAA,
  fromCss,
  getRule,
  hex,
  labels,
  matrix,
  oklch,
  origins,
  parent,
  planSchema,
  roles,
  setRule,
  sources,
  surfaces,
  zones,
  type Color,
  type Origin,
  type Plan,
  type Role,
  type Row,
  type Rule,
  type Surface,
} from "./chroma";
import "./color-panel.css";

type PanelProps = {
  edits: Tokens;
  material: boolean;
  plan: Plan;
  initial: Plan;
  other: Plan;
  updateOther: (plan: Plan) => void;
  mode: Mode;
  onChange: (plan: Plan) => void;
  selection: { zone: Surface; key: Role };
  select: (zone: Surface, key: Role) => void;
  page: string;
  onCompareSurfaces: () => void;
  surfaceOverridesOpen: boolean;
  onSurfaceOverridesOpenChange: (open: boolean) => void;
};
type EditColor = (color: Color) => void;

function Swatch({ color }: { color: Color }) {
  return (
    <i
      className="cp-swatch"
      aria-hidden="true"
      style={{ backgroundColor: cssVal(color) }}
    />
  );
}

function Reset({
  label,
  reset,
  disabled,
}: {
  label: string;
  reset: () => void;
  disabled: boolean;
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      className="revert"
      aria-label={label}
      title={label}
      onClick={reset}
      disabled={disabled}
    >
      <RotateCcw />
    </Button>
  );
}

function Measure({
  name,
  caption,
  value,
  min,
  max,
  step,
  change,
}: {
  name: string;
  caption: string;
  value: number;
  min: number;
  max: number;
  step: number;
  change: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const number = draft === undefined ? value : Number(draft.replace(",", "."));
  const valid =
    draft === undefined ||
    (/^[-+]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(draft) &&
      number >= min &&
      number <= max);
  return (
    <Field
      orientation="horizontal"
      className="cp-measure"
      data-invalid={!valid}
    >
      <FieldLabel htmlFor={id}>{caption}</FieldLabel>
      <Scale
        label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={change}
      />
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={name}
        aria-invalid={!valid}
        title={name + " (" + min + " to " + max + ")"}
        value={draft ?? value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={() => {
          if (draft !== undefined && valid && number !== value) change(number);
          setDraft(undefined);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setDraft(undefined);
            e.currentTarget.select();
          } else if (e.key === "Enter") {
            if (valid) e.currentTarget.blur();
          } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const by = (e.shiftKey ? 10 : e.altKey ? 0.1 : 1) * step;
            const next =
              (valid ? number : value) + (e.key === "ArrowUp" ? by : -by);
            setDraft(undefined);
            change(Math.min(max, Math.max(min, +next.toFixed(5))));
          }
        }}
      />
      {!valid && (
        <FieldError>
          Enter a value between {min} and {max}.
        </FieldError>
      )}
    </Field>
  );
}

const derived = zones.filter((z) => z !== "page");
const channels = [
  { name: "L", max: 100, step: 0.1 },
  { name: "C", max: 150, step: 0.1 },
  { name: "H", max: 360, step: 1 },
  { name: "A", max: 1, step: 0.01 },
];

function Channels({
  name,
  value,
  relative,
  change,
}: {
  name: string;
  value: Color;
  relative: boolean;
  change: EditColor;
}) {
  return channels.map(({ name: channel, max, step }, i) => (
    <Measure
      key={channel}
      caption={(relative ? "Δ" : "") + channel}
      name={name + " " + channel}
      value={value[i]}
      min={relative ? -max : 0}
      max={max}
      step={step}
      change={(x) => {
        const next: Color = [...value];
        next[i] = x;
        change(next);
      }}
    />
  ));
}

declare const EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> };

function CssColor({
  name,
  value,
  change,
}: {
  name: string;
  value: Color;
  change: EditColor;
}) {
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState("");
  const id = useId();
  const invalid = draft !== undefined && !fromCss(draft.trim());
  const canSample = typeof EyeDropper !== "undefined";
  function apply(text: string) {
    const color = fromCss(text.trim());
    if (!color) return;
    setError("");
    setDraft(undefined);
    change(color);
  }
  async function pick() {
    if (!canSample) return;
    try {
      apply((await new EyeDropper().open()).sRGBHex);
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError"))
        setError("Could not sample a color. Enter a CSS color instead.");
    }
  }
  const swatchHex = hex(value).slice(0, 7);
  function pickNative(nextHex: string) {
    const color = fromCss(nextHex);
    if (!color) return;
    setError("");
    setDraft(undefined);
    change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]]);
  }
  return (
    <Field className="cp-css" data-invalid={invalid}>
      <FieldLabel htmlFor={id}>CSS</FieldLabel>
      <div className="cp-css-pill">
        <span
          className={cn("color-swatch-wrap", value[3] === 0 && "is-transparent")}
        >
          <Input
            type="color"
            className="color-swatch-input"
            aria-label={name + " color picker"}
            value={swatchHex}
            onChange={(e) => pickNative(e.target.value)}
          />
        </span>
        <Input
          id={id}
          type="text"
          className="color-text-input"
          aria-label={name + " CSS"}
          aria-invalid={invalid}
          aria-describedby={invalid ? id + "-error" : undefined}
          value={draft ?? cssVal(value)}
          title="Paste a CSS color, including HEX, LCH or OKLCH"
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setError("");
            setDraft(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setDraft(undefined);
              setError("");
            } else if (e.key === "Enter" && !invalid) e.currentTarget.blur();
          }}
          onBlur={() => {
            if (draft !== undefined) apply(draft);
          }}
        />
        <TailwindColorPicker
          label={name}
          value={swatchHex}
          onSelect={(swatch) => apply(swatch.oklch)}
        />
      </div>
      {canSample && (
        <Button
          variant="ghost"
          size="icon-xs"
          title="Sample a screen color"
          aria-label={"Sample " + name.toLowerCase() + " color"}
          onClick={pick}
        >
          <Pipette />
        </Button>
      )}
      {(invalid || error) && (
        <FieldError id={id + "-error"}>
          {error ||
            "Invalid color. Try #6366f1, LCH or OKLCH. Esc restores the current value."}
        </FieldError>
      )}
    </Field>
  );
}

function Seed({
  name,
  value,
  initial,
  change,
}: {
  name: string;
  value: Color;
  initial: Color;
  change: EditColor;
}) {
  const [open, setOpen] = useState(false);
  const swatchHex = hex(value).slice(0, 7);
  function applyQuick(css: string) {
    const color = fromCss(css);
    if (color) change(color);
  }
  function pickQuick(nextHex: string) {
    const color = fromCss(nextHex);
    if (color) change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]]);
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="cp-row">
        {!open && (
          <span
            className={cn(
              "color-swatch-wrap cp-seed-swatch",
              value[3] === 0 && "is-transparent",
            )}
          >
            <Input
              type="color"
              className="color-swatch-input"
              aria-label={name + " color picker"}
              value={swatchHex}
              onChange={(e) => pickQuick(e.target.value)}
            />
          </span>
        )}
        <CollapsibleTrigger
          aria-label={name + " color"}
          render={<Button className="cp-seed" variant="ghost" size="sm" />}
        >
          {open && <Swatch color={value} />}
          {name}
          <code>{hex(value)}</code>
          <ChevronRight data-icon="inline-end" />
        </CollapsibleTrigger>
        {!open && (
          <TailwindColorPicker
            label={name}
            value={swatchHex}
            onSelect={(swatch) => applyQuick(swatch.oklch)}
          />
        )}
        <Reset
          label={"Reset " + name.toLowerCase() + " color"}
          disabled={initial.every((n, i) => n === value[i])}
          reset={() => change(initial)}
        />
      </div>
      <CollapsibleContent>
        <div className="cp-settings">
          <CssColor
            key={cssVal(value)}
            name={name}
            value={value}
            change={change}
          />
          <Channels
            name={name}
            value={value}
            change={change}
            relative={false}
          />
          {clipped(value) && <p>Outside sRGB. HEX shows the fallback.</p>}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Resolved({ value }: { value: Color }) {
  return (
    <div className="cp-result">
      <Swatch color={value} />
      <div>
        <code>{hex(value)}</code>
        {clipped(value) && <span> · outside sRGB</span>}
        <code>{cssVal(value)}</code>
        <code>{oklch(value)}</code>
      </div>
    </div>
  );
}

function SurfaceEditor({
  plan,
  initial,
  zone,
  onChange,
  row,
}: Pick<PanelProps, "plan" | "initial" | "onChange"> & {
  zone: Surface;
  row: Row;
}) {
  const name = surfaces[zone];
  const field = zone === "page" ? "base" : zone;
  const change = (color: Color) => onChange({ ...plan, [field]: color });
  return (
    <>
      <div className="cp-row">
        <p>{zone === "page" ? "Page base" : "Offsets from the page base"}</p>
        <Reset
          label={"Reset " + name + " surface"}
          disabled={initial[field].every((n, i) => n === plan[field][i])}
          reset={() => change(initial[field])}
        />
      </div>
      <CssColor
        key={cssVal(row.surface)}
        name="Surface"
        value={row.surface}
        change={(color) =>
          change(zone === "page" ? color : difference(color, plan.base))
        }
      />
      <Channels
        name="Surface"
        relative={zone !== "page"}
        value={plan[field]}
        change={change}
      />
    </>
  );
}

function originColor(plan: Plan, row: Row, origin: Origin) {
  return origin === "base" || origin === "accent" ? plan[origin] : row[origin];
}

function RoleEditor({
  plan,
  mode,
  onChange,
  selection,
  row,
}: Pick<PanelProps, "plan" | "mode" | "selection" | "onChange"> & {
  row: Row;
}) {
  const { zone, key } = selection;
  const own = plan.overrides[zone + "/" + key];
  const [explicitLocal, setLocal] = useState<boolean>();
  const local = explicitLocal ?? Boolean(own);
  const [error, setError] = useState("");
  const scope = local ? zone : "all";
  const rule = plan.overrides[scope + "/" + key];
  const effective = getRule(plan, zone, key);
  const scopeName = surfaces[zone] + " only";
  const visibleSource =
    effective?.kind === "fixed" ? undefined : (effective?.from ?? parent[key]);
  const visibleDelta =
    visibleSource &&
    difference(row[key], originColor(plan, row, visibleSource));

  function change(next: Rule | undefined) {
    const checked = planSchema.safeParse(setRule(plan, scope, key, next));
    if (!checked.success) {
      setError(checked.error.issues[0].message);
      return;
    }
    setError("");
    onChange(checked.data);
  }

  function choose(kind: string) {
    if (kind === "auto") return change(undefined);
    // Keep an exception out of the initial value for an all-surfaces edit.
    const current =
      !local && own ? compute(plan, mode, "all", row.surface) : row;
    const basis = local ? effective : rule;
    const from = basis && basis.kind !== "fixed" ? basis.from : parent[key];
    if (kind === "token") change({ kind, from });
    if (kind === "fixed") change({ kind, value: current[key] });
    if (kind === "relative")
      change({
        kind,
        from,
        value: difference(current[key], originColor(plan, current, from)),
      });
  }

  const allowed = sources(key);
  return (
    <>
      <div className="cp-setting">
        <span>Apply to</span>
        <Picker
          label="Color scope"
          value={scope}
          items={[
            { value: "all", label: "All surfaces" },
            { value: zone, label: scopeName },
          ]}
          onChange={(value) => {
            setLocal(value === zone);
            setError("");
          }}
        />
      </div>
      <div className="cp-setting">
        <span>Value</span>
        <div className="cp-row">
          <Picker
            label="Color rule"
            value={rule?.kind ?? "auto"}
            items={[
              { value: "auto", label: local ? "Inherit" : "Auto" },
              { value: "relative", label: "Relative" },
              { value: "token", label: "Reference" },
              { value: "fixed", label: "Fixed" },
            ]}
            onChange={choose}
          />
          <Reset
            label="Reset color rule"
            disabled={!rule}
            reset={() => change(undefined)}
          />
        </div>
      </div>
      {rule && rule.kind !== "fixed" && (
        <div className="cp-setting">
          <span>Source</span>
          <Picker
            label="Color source"
            value={rule.from}
            items={allowed.map((value) => ({
              value,
              label: origins[value],
              icon: <Swatch color={originColor(plan, row, value)} />,
            }))}
            onChange={(value) => {
              const from = allowed.find((x) => x === value);
              if (from) change({ ...rule, from });
            }}
          />
        </div>
      )}
      {error && <FieldError>{error}</FieldError>}
      {!local && own && (
        <p className="cp-warning">
          The {surfaces[zone]} exception still takes priority. Choose “
          {scopeName}” to edit it.
        </p>
      )}
      {rule && rule.kind !== "token" && (
        <div className="cp-settings" key={scope + rule.kind}>
          {rule.kind === "fixed" && (
            <CssColor
              key={cssVal(rule.value)}
              name="Token"
              value={rule.value}
              change={(value) => change({ ...rule, value })}
            />
          )}
          <Channels
            name="Token"
            value={rule.value}
            relative={rule.kind === "relative"}
            change={(value) => change({ ...rule, value })}
          />
        </div>
      )}
      <div className="cp-trace">
        <p>
          {own ? scopeName : effective ? "All surfaces" : "Auto"}
          {" · "}
          {visibleSource
            ? (effective?.kind === "token" ? "Linked to " : "From ") +
              origins[visibleSource]
            : "Fixed"}
        </p>
        {visibleDelta && effective?.kind !== "token" && (
          <code>
            {channels
              .map(
                ({ name }, i) =>
                  "Δ" + name + " " + Number(visibleDelta[i].toFixed(3)),
              )
              .join("  ")}
          </code>
        )}
      </div>
    </>
  );
}

function ColorDiff({
  before,
  after,
  mode,
}: {
  before: Plan;
  after: Plan;
  mode: Mode;
}) {
  const prior = matrix(before, mode);
  const next = matrix(after, mode);
  const changed = zones.flatMap((zone) =>
    roles.flatMap((role) => {
      const from = prior[zone][role],
        to = next[zone][role];
      return cssVal(from) === cssVal(to) ? [] : [{ zone, role, from, to }];
    }),
  );
  const misses = (rows: Record<Surface, Row>) =>
    zones
      .flatMap((zone) => checks(rows[zone]))
      .filter((t) => t.unknown || t.score < t.target).length;
  return (
    <div className="cp-diff">
      <p>
        {mode === "dark" ? "Dark" : "Light"} · {changed.length} generated colors
        changed
      </p>
      <p>
        Failed or unknown checks · {misses(prior)} → {misses(next)}
      </p>
      {changed.length > 0 && (
        <div
          className="cp-window"
          tabIndex={0}
          role="region"
          aria-label="Color changes"
        >
          {changed.map(({ zone, role, from, to }) => (
            <div key={zone + "/" + role}>
              <b>
                {surfaces[zone]} · {labels[role]}
              </b>
              <div className="cp-samples">
                <Swatch color={from} />
                <code title={cssVal(from)}>{hex(from)}</code>→{" "}
                <Swatch color={to} />
                <code title={cssVal(to)}>{hex(to)}</code>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function describe(rule: Rule | undefined) {
  if (!rule) return "Inherited";
  if (rule.kind === "fixed") return cssVal(rule.value);
  return (
    origins[rule.from] +
    (rule.kind === "token" ? "" : " Δ " + rule.value.join(" "))
  );
}

function Transfer({ plan, mode, other, updateOther }: PanelProps) {
  const target = mode === "dark" ? "light" : "dark";
  const [picked, choose] = useState<string[]>([]);
  const next: Plan = { ...other, overrides: { ...other.overrides } };
  const items: { key: string; label: string; before: string; after: string }[] =
    [];
  for (const field of ["base", "accent", "contrast", ...derived] as const) {
    const label =
      field === "base"
        ? "Base"
        : field === "accent"
          ? "Accent"
          : field === "contrast"
            ? "Contrast"
            : surfaces[field] + " offsets";
    function describeValue(p: Plan) {
      if (field === "contrast") return p[field] + "%";
      if (field === "base" || field === "accent") return cssVal(p[field]);
      return "Δ " + p[field].join(" ");
    }
    const before = describeValue(other),
      after = describeValue(plan);
    if (before === after) continue;
    items.push({ key: field, label, before, after });
    if (picked.includes(field)) {
      if (field === "contrast") next.contrast = plan.contrast;
      else next[field] = plan[field];
    }
  }
  for (const zone of ["all", ...zones] as const)
    for (const role of roles) {
      const key = zone + "/" + role;
      const rule = plan.overrides[key];
      if (!rule) continue;
      const before = describe(other.overrides[key]),
        after = describe(rule);
      if (before === after) continue;
      const label =
        labels[role] +
        " · " +
        (zone === "all" ? "All surfaces" : surfaces[zone]);
      items.push({ key, label, before, after });
      if (picked.includes(key)) next.overrides[key] = rule;
    }
  const attempt = items.some((item) => picked.includes(item.key))
    ? planSchema.safeParse(next)
    : undefined;
  return (
    <Collapsible onOpenChange={() => choose([])}>
      <CollapsibleTrigger
        aria-label={"Copy to " + target}
        render={<Button size="sm" variant="ghost" className="cp-seed" />}
      >
        <ChevronRight data-icon="inline-start" /> Copy to {target}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="cp-settings">
          <p>
            {items.length
              ? "Choose inputs or rules to copy once. Unselected settings stay in place."
              : "No different inputs or rules to copy."}
          </p>
          {items.length > 0 && (
            <div className="cp-window">
              {items.map(({ key, label, before, after }) => (
                <Label key={key} className="cp-transfer">
                  <Checkbox
                    checked={picked.includes(key)}
                    aria-label={"Copy " + label}
                    onCheckedChange={(on) =>
                      choose((prev) =>
                        on ? [...prev, key] : prev.filter((k) => k !== key),
                      )
                    }
                  />
                  <span>
                    {label}
                    {picked.includes(key) && (
                      <code>
                        {before} → {after}
                      </code>
                    )}
                  </span>
                </Label>
              ))}
            </div>
          )}
          {attempt &&
            (attempt.success ? (
              <>
                <ColorDiff before={other} after={attempt.data} mode={target} />
                <div className="cp-row">
                  <Button variant="ghost" size="sm" onClick={() => choose([])}>
                    Clear selection
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      updateOther(attempt.data);
                      choose([]);
                    }}
                  >
                    Apply to {target}
                  </Button>
                </div>
              </>
            ) : (
              <FieldError>{attempt.error.issues[0].message}</FieldError>
            ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ContrastAudit({
  edits,
  material,
  plan,
  mode,
  zone,
  row,
  apply,
}: {
  plan: Plan;
  mode: Mode;
  zone: Surface;
  row: Row;
  apply: (plan: Plan, fg: Role) => void;
  edits: Tokens;
  material: boolean;
}) {
  const { tests, locked } = auditRow(row, zone, edits);
  const blocked = new Set(tests.filter((t) => t.pinned).map((t) => t.fg));
  const failed = tests.filter((t) => !t.unknown && t.score < t.target);
  const unknownCount = tests.filter((t) => t.unknown).length;
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    before: Plan;
    after: Plan;
    fg: Role;
  }>();
  const candidate =
    preview &&
    !blocked.has(preview.fg) &&
    JSON.stringify(preview.before) === JSON.stringify(plan)
      ? preview
      : undefined;
  const estimates = candidate
    ? auditRow(compute(candidate.after, mode, zone), zone, edits).tests
    : undefined;
  function fix(fg: Role) {
    setPreview(undefined);
    const next = fixAA(plan, mode, zone, fg);
    if (!next) {
      setError(
        "No adjustment works for all pairs. Try changing the background.",
      );
      return;
    }
    setError("");
    setPreview({ before: plan, after: next, fg });
  }
  return (
    <Collapsible
      onOpenChange={() => {
        setPreview(undefined);
        setError("");
      }}
    >
      <CollapsibleTrigger
        render={<Button size="sm" variant="ghost" className="cp-seed" />}
      >
        <ChevronRight data-icon="inline-start" /> Contrast checks
        <code>
          {failed.length && unknownCount
            ? `${failed.length} below · ${unknownCount} unknown`
            : failed.length
              ? `${failed.length} below target`
              : unknownCount
                ? "Backdrop needed"
                : "All passed"}
        </code>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="cp-settings">
          <p>
            {surfaces[zone]} · Text 4.5:1, fields and focus 3:1. Checks use
            unrounded scores.
            {failed.length > 0 &&
              " Fix creates a local override. Primary foreground fixes can also adjust both primary fills."}
          </p>
          {locked.size > 0 && (
            <p>
              Direct overrides are included. Reset the override to unlock
              automatic fixes for affected pairs.
            </p>
          )}
          {material && (
            <p>
              Solid colors only. Check the final contrast over gradients and
              translucent layers in the preview.
            </p>
          )}
          {tests.map(({ fg, bg, target, score, unknown }, i) => (
            <div className="cp-pair" key={fg + "/" + bg}>
              <span>
                {labels[fg]} on {labels[bg].toLowerCase()}
              </span>
              <code
                data-low={!unknown && score < target}
                title={"Target " + target + ":1"}
              >
                {unknown ? "Unknown backdrop" : score.toFixed(2) + ":1"}
                {estimates && estimates[i].score !== score && (
                  <>
                    {" "}
                    →{" "}
                    {estimates[i].unknown
                      ? "?"
                      : estimates[i].score.toFixed(2) + ":1"}
                  </>
                )}
              </code>
              {blocked.has(fg) && <small>Override</small>}
              {!blocked.has(fg) && !candidate && !unknown && score < target && (
                <Button
                  size="xs"
                  variant="outline"
                  aria-label={"Fix " + labels[fg] + " on " + labels[bg]}
                  onClick={() => fix(fg)}
                >
                  Fix
                </Button>
              )}
            </div>
          ))}
          {error && <FieldError>{error}</FieldError>}
          {candidate && (
            <>
              <ColorDiff before={plan} after={candidate.after} mode={mode} />
              <div className="cp-row">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreview(undefined)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    apply(candidate.after, candidate.fg);
                    setPreview(undefined);
                  }}
                >
                  Apply fix
                </Button>
              </div>
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ColorSettings(props: PanelProps) {
  const {
    plan,
    initial,
    mode,
    selection,
    select,
    onChange,
    page,
    onCompareSurfaces,
    surfaceOverridesOpen,
    onSurfaceOverridesOpenChange,
  } = props;
  const { zone, key } = selection;
  const rows = matrix(plan, mode);
  const row = rows[zone];
  const surfaceOverrideCount =
    Object.keys(plan.overrides).length +
    derived.filter((z) => !initial[z].every((n, i) => n === plan[z][i])).length;
  return (
    <>
      <div className="cp-settings">
        <div className="cp-row">
          <b>Theme inputs</b>
          <Button
            size="xs"
            variant="ghost"
            disabled={JSON.stringify(initial) === JSON.stringify(plan)}
            onClick={() => onChange(initial)}
          >
            <RotateCcw data-icon="inline-start" /> Reset {mode}
          </Button>
        </div>
        <Seed
          name="Base"
          value={plan.base}
          initial={initial.base}
          change={(base) => onChange({ ...plan, base })}
        />
        <Seed
          name="Accent"
          value={plan.accent}
          initial={initial.accent}
          change={(accent) => onChange({ ...plan, accent })}
        />
        <div className="cp-row cp-contrast">
          <Measure
            name="Theme contrast"
            caption="Contrast %"
            value={plan.contrast}
            min={50}
            max={150}
            step={1}
            change={(contrast) => onChange({ ...plan, contrast })}
          />
          <Reset
            label="Reset contrast"
            disabled={initial.contrast === plan.contrast}
            reset={() => onChange({ ...plan, contrast: initial.contrast })}
          />
        </div>
      </div>
      <ContrastAudit
        edits={props.edits}
        material={props.material}
        key={zone + mode}
        plan={plan}
        mode={mode}
        zone={zone}
        row={row}
        apply={(p, fg) => {
          onChange(p);
          select(zone, fg);
        }}
      />
      <Transfer {...props} />
      {page !== "Colors" && (
        <Button size="sm" variant="outline" onClick={onCompareSurfaces}>
          Compare surfaces
        </Button>
      )}
      <StudioSubsection
        title="Surface overrides"
        open={surfaceOverridesOpen}
        onOpenChange={onSurfaceOverridesOpenChange}
        count={surfaceOverrideCount}
      >
        <Collapsible>
          <CollapsibleTrigger
            aria-label="Derived surfaces"
            render={<Button variant="ghost" size="sm" className="cp-seed" />}
          >
            <ChevronRight data-icon="inline-start" /> Derived surfaces
            <span className="cp-chips">
              {derived.map((z) => (
                <Swatch key={z} color={rows[z].surface} />
              ))}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="cp-list">
              {derived.map((z) => (
                <Button
                  key={z}
                  size="sm"
                  variant="ghost"
                  className="cp-seed"
                  aria-label={"Edit " + surfaces[z] + " surface"}
                  title={cssVal(rows[z].surface)}
                  onClick={() => select(z, "surface")}
                >
                  <Swatch color={rows[z].surface} />
                  {surfaces[z]}
                  <code>
                    ΔL {+plan[z][0].toFixed(3)} · ΔC {+plan[z][1].toFixed(3)}
                  </code>
                </Button>
              ))}
              <p>Select a surface to edit its offsets below.</p>
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className="cp-inspect cp-settings">
          <b>Inspect color</b>
          <div className="cp-setting">
            <span>Surface</span>
            <Picker
              label="Color surface"
              value={zone}
              items={zones.map((value) => ({
                value,
                label: surfaces[value],
                icon: <Swatch color={rows[value].surface} />,
              }))}
              onChange={(value) => {
                const z = zones.find((x) => x === value);
                if (z) select(z, key);
              }}
            />
          </div>
          <div className="cp-setting">
            <span>Role</span>
            <Picker
              label="Color role"
              value={key}
              items={roles.map((value) => ({
                value,
                label: labels[value],
                icon: <Swatch color={row[value]} />,
              }))}
              onChange={(value) => {
                const role = roles.find((x) => x === value);
                if (role) select(zone, role);
              }}
            />
          </div>
          <Resolved value={row[key]} />
          {key === "surface" ? (
            <SurfaceEditor {...props} key={zone} row={row} zone={zone} />
          ) : (
            <RoleEditor {...props} key={zone + key} row={row} />
          )}
        </div>
      </StudioSubsection>
    </>
  );
}

export function ColorPanel(props: PanelProps) {
  return (
    <div className="color-panel">
      <ColorSettings key={props.mode} {...props} />
    </div>
  );
}
