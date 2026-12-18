import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Picker } from "./Picker";
import { Scale, Segments } from "./StudioControls";
import { TailwindColorPicker } from "./TailwindColorPicker";
import { useId, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import {
  layer,
  layers,
  encodeLayers,
  off,
  layerLimit,
  type Layer,
} from "./shadows";
import { safe, type Tokens, type Mode, type Theme } from "./editor";
import "./shadow-editor.css";

export const shadowTargets: Record<string, string> = {
  "tm-card-shadow": "Card",
  "tm-control-shadow": "Shared controls",
  "tm-segment-shadow": "Grouped choices",
  "tm-menu-shadow": "Menu",
  "tm-dialog-shadow": "Dialog",
  "tm-surface-shadow": "Shared panels",
  "tm-field-shadow": "Fields",
  "tm-pressed-shadow": "Button press",
  "tm-switch-shadow": "Switch track",
  "tm-thumb-shadow": "Switch thumb",
  "tm-slider-shadow": "Slider thumb",
  "tm-select-shadow": "Select",
  "tm-tab-shadow": "Active tab",
  "tm-segment-rest-shadow": "Resting choices",
  "tm-button-primary-shadow": "Primary button",
  "tm-button-secondary-shadow": "Secondary button",
  "tm-button-outline-shadow": "Outline button",
  "tm-button-destructive-shadow": "Destructive button",
};

const axes = ["x", "y", "blur", "spread"] as const;
const labels = {
  x: "X",
  y: "Y",
  blur: "Blur",
  spread: "Spread",
  alpha: "opacity",
};

function Measure({
  kind,
  value,
  change,
}: {
  kind: keyof typeof labels;
  value: number;
  change: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const min = kind === "blur" || kind === "alpha" ? 0 : -96;
  const max = kind === "blur" ? 160 : kind === "alpha" ? 100 : 96;
  function parse(s: string) {
    const n = Number(s.replace(",", "."));
    if (/^-?(?:\d*[.,])?\d+$/.test(s) && n >= min && n <= max) return n;
  }
  return (
    <Input
      className="shadow-number"
      inputMode="decimal"
      aria-label={"Layer " + labels[kind]}
      value={draft ?? String(value)}
      aria-invalid={draft !== undefined && parse(draft) === undefined}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = parse(e.target.value);
        if (n !== undefined) change(n);
      }}
      onBlur={() => setDraft(undefined)}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const step = e.shiftKey ? 10 : e.altKey ? 0.5 : 1;
          setDraft(undefined);
          change(
            Math.max(
              min,
              Math.min(max, value + (e.key === "ArrowUp" ? step : -step)),
            ),
          );
        }
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
    />
  );
}

function Stack({
  value,
  hasPreset,
  commit,
  mode,
}: {
  value: string;
  hasPreset: boolean;
  commit: (s: string) => void;
  mode: Mode;
}) {
  const [selected, select] = useState(0);
  const [previous, remember] = useState<Layer[]>();
  const colorId = useId();
  const list = useMemo(() => layers(value), [value]);
  const index = Math.max(0, Math.min(selected, (list?.length ?? 0) - 1));
  const current = list?.[index];
  const source =
    value === "initial"
      ? "Auto"
      : value === off
        ? "None"
        : list
          ? "Layers"
          : "CSS";
  function save(next: Layer[], focus = index) {
    select(Math.max(0, focus));
    if (next.length) commit(encodeLayers(next));
    else {
      if (list?.length) remember(list);
      commit(off);
    }
  }
  function choose(next: string) {
    if (next === source) return;
    if (next === "Layers") {
      save(previous ?? [layer()], 0);
      return;
    }
    if (list?.length) remember(list);
    select(0);
    commit(next === "Auto" ? (hasPreset ? "initial" : "") : off);
  }
  function patch(values: Partial<Layer>) {
    if (list)
      save(
        list.map((item, i) => (i === index ? { ...item, ...values } : item)),
      );
  }
  function move(delta: number) {
    if (!list) return;
    const next = list.slice();
    next.splice(index + delta, 0, next.splice(index, 1)[0]);
    save(next, index + delta);
  }
  return (
    <>
      <div className="shadow-toolbar">
        <Segments
          label="Shadow source"
          items={["Auto", "None", "Layers"]}
          value={source}
          onChange={choose}
        />
        <Button
          size="sm"
          variant="ghost"
          aria-label="Add shadow layer"
          title="Add shadow layer"
          disabled={!list || list.length >= layerLimit}
          onClick={() => {
            if (list) save([...list, layer()], list.length);
          }}
        >
          <Plus data-icon="inline-start" /> {list?.length ?? "–"}/{layerLimit}
        </Button>
      </div>
      {current && list ? (
        <>
          <div className="shadow-table">
            <div className="shadow-header" aria-hidden="true">
              <span>#</span>
              <span>X</span>
              <span>Y</span>
              <span>Blur</span>
              <span>Spread</span>
              <span>Alpha</span>
            </div>
            <ToggleGroup
              aria-label="Shadow layers"
              size="sm"
              orientation="vertical"
              className="w-full flex-col"
              value={[String(index)]}
              onValueChange={([next]) => {
                if (next) select(Number(next));
              }}
            >
              {list.map((item, i) => (
                <ToggleGroupItem
                  value={String(i)}
                  key={i}
                  className="shadow-row"
                  aria-label={"Select layer " + (i + 1)}
                >
                  <span>
                    {i + 1}
                    <i style={{ backgroundColor: item.color }} />
                  </span>
                  {axes.map((k) => (
                    <span key={k}>{item[k]}</span>
                  ))}
                  <span>{item.alpha}%</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="shadow-detail" key={index}>
            <div className="shadow-actions">
              <b>Layer {index + 1}</b>
              <span>· px</span>
              <div className="spacer" />
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Move layer up"
                title="Move up"
                disabled={!index}
                onClick={() => move(-1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Move layer down"
                title="Move down"
                disabled={index === list.length - 1}
                onClick={() => move(1)}
              >
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Remove layer"
                title="Remove layer"
                onClick={() =>
                  save(
                    list.filter((_, i) => i !== index),
                    index - 1,
                  )
                }
              >
                <Trash2 />
              </Button>
            </div>
            <div className="shadow-axes">
              {axes.map((k) => (
                <Label key={k}>
                  {labels[k]}
                  <Measure
                    kind={k}
                    value={current[k]}
                    change={(n) => patch({ [k]: n })}
                  />
                </Label>
              ))}
            </div>
            <div className="line">
              <div className="shadow-color-field">
                <Label htmlFor={colorId}>Color</Label>
                <span className="shadow-color-pill">
                  <Input
                    id={colorId}
                    type="color"
                    aria-label="Shadow color"
                    value={current.color}
                    onChange={(e) => patch({ color: e.target.value })}
                  />
                  <code>{current.color}</code>
                  <TailwindColorPicker
                    label="Shadow color"
                    value={current.color}
                    onSelect={(swatch) => patch({ color: swatch.hex })}
                  />
                </span>
              </div>
              <Label className="shadow-inset-toggle">
                <Checkbox
                  aria-label="Inset shadow"
                  checked={!!current.inset}
                  onCheckedChange={(inset) => patch({ inset })}
                />
                Inset
              </Label>
            </div>
            <div className="line">
              <span>Opacity</span>
              <Scale
                label="Layer opacity"
                max={100}
                step={0.5}
                value={current.alpha}
                onChange={(alpha) => patch({ alpha })}
              />
              <Measure
                kind="alpha"
                value={current.alpha}
                change={(alpha) => patch({ alpha })}
              />
              <span>%</span>
            </div>
          </div>
        </>
      ) : (
        <p className="shadow-empty-hint">
          {source === "Auto"
            ? "Uses the inherited or native shadow."
            : source === "None"
              ? "No shadow. Borders and focus rings stay visible."
              : "Custom CSS is preserved. Choose Layers to replace it, or expand Advanced · Raw CSS below."}
        </p>
      )}
      <Collapsible defaultOpen={false} className="shadow-css">
        <CollapsibleTrigger
          render={<Button variant="ghost" size="xs" className="raw-css-trigger" />}
        >
          <ChevronRight data-icon="inline-start" />
          Advanced · Raw CSS
          <span className="raw-css-meta">{mode}</span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Textarea
            key={value}
            aria-label="Shadow CSS"
            spellCheck={false}
            defaultValue={value}
            onBlur={(e) => {
              const text = e.currentTarget.value.trim();
              if (text === value) return;
              if (!text || text === "initial") {
                choose("Auto");
                return;
              }
              if (text === "none") {
                choose("None");
                return;
              }
              if (safe(text) && CSS.supports("box-shadow", text)) {
                select(0);
                commit(text);
              } else e.currentTarget.value = value;
            }}
          />
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}

export function ShadowEditor({
  tokens,
  base,
  mode,
  edit,
  reset,
  allowedTargets,
  defaultTarget,
}: {
  tokens: Tokens;
  base: Theme;
  mode: Mode;
  edit: (k: string, v: string) => void;
  reset: (k: string) => ReactNode;
  allowedTargets?: readonly string[];
  defaultTarget?: string;
}) {
  const keys = useMemo(
    () =>
      allowedTargets?.length
        ? allowedTargets.filter((k) => Object.hasOwn(shadowTargets, k))
        : Object.keys(shadowTargets),
    [allowedTargets],
  );
  const [selected, setSelected] = useState(
    defaultTarget && keys.includes(defaultTarget)
      ? defaultTarget
      : (keys[0] ?? "tm-card-shadow"),
  );
  const target = keys.includes(selected)
    ? selected
    : (keys[0] ?? "tm-card-shadow");
  const single = keys.length === 1;
  const shared = useMemo(
    () =>
      ["card", "menu", "dialog"].filter((slot) => {
        const v = tokens["tm-" + slot + "-shadow"];
        return !v || v === "initial" || v === "var(--tm-surface-shadow)";
      }),
    [tokens],
  );
  const items = useMemo(
    () => keys.map((value) => ({ value, label: shadowTargets[value] })),
    [keys],
  );
  const preset =
    (mode === "dark" ? base.dark[target] : undefined) ?? base.light[target];
  const hasPreset = Boolean(preset && preset !== "initial");
  return (
    <div className="shadow-editor">
      <div className="shadow-top">
        <b>{single ? shadowTargets[target] + " shadow" : "Target"}</b>
        {reset(target)}
        {!single && (
          <Picker
            label="Shadow target"
            title={"--" + target}
            value={target}
            onChange={setSelected}
            items={items}
          />
        )}
      </div>
      {target === "tm-surface-shadow" && (
        <small className="hint">
          {shared.length
            ? "Shared by " + shared.join(", ") + ". "
            : "Every panel has its own shadow. "}
          Set an individual shadow to Auto to use this stack.
        </small>
      )}
      <Stack
        key={mode + target}
        value={tokens[target] || "initial"}
        hasPreset={hasPreset}
        mode={mode}
        commit={(v) => edit(target, v)}
      />
    </div>
  );
}
