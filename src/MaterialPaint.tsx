import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, Copy, Scan } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Picker } from "./Picker";
import { GradientEditor, swatch } from "./GradientEditor";
import { paintTargets, type PaintTarget } from "./paintTargets";
import type { Mode, Tokens } from "./editor";

const finishes = [
  { label: "Off", value: "none" },
  {
    label: "Dome",
    value:
      "linear-gradient(155deg, rgb(255 255 255 / 29%), transparent 45%, rgb(0 0 0 / 12%))",
  },
  {
    label: "Well",
    value:
      "linear-gradient(170deg, rgb(0 0 0 / 15%), transparent 45%, rgb(255 255 255 / 18%))",
  },
  {
    label: "Gloss",
    value:
      "linear-gradient(180deg, rgb(255 255 255 / 30%), rgb(255 255 255 / 8%) 47%, transparent 49%)",
  },
  {
    label: "Grain",
    value:
      "repeating-linear-gradient(0deg, rgb(0 0 0 / 3%) 0px 1px, rgb(255 255 255 / 8%) 1px 2px)",
  },
];
export const paintTargetByKey = new Map(paintTargets.map((t) => [t.key, t]));
const allFamilies = paintTargets.filter((t) => t.key === t.family);

// The editor shows the parent's layers until the first edit. Do not serialize
// inherited values, or edits to a family would stop reaching its components.
export function resolvePaint(target: PaintTarget, tokens: Tokens) {
  let source = target;
  while (!tokens[source.key] && source.parent) {
    const parent = paintTargetByKey.get(source.parent);
    if (!parent) break;
    source = parent;
  }
  let value = tokens[source.key] ?? "none";
  const seen = new Set([source.key]);
  let reference: string | undefined;
  while (true) {
    const alias = /^var\(\s*--([\w-]+)\s*\)$/.exec(value)?.[1];
    if (!alias || seen.has(alias) || !tokens[alias]) break;
    reference ??= alias;
    seen.add(alias);
    value = tokens[alias];
  }
  return { source, value, reference };
}

// Representative fill only. Contextual colors still resolve in the live preview.
function previewFill(target: PaintTarget, tokens: Tokens) {
  const family = target.family;
  const primary = tokens.primary;
  if (target.key === "tm-menu-image") return tokens.popover;
  if (target.key === "tm-dialog-image")
    return tokens["tm-dialog-fill"] ?? tokens.popover;
  if (target.key === "tm-slider-thumb-image")
    return tokens["tm-slider-fill"] ?? tokens.background;
  if (target.state === "hover")
    return family === "tm-primary-image"
      ? (tokens["tm-button-primary-hover"] ??
          tokens["tm-zone-page-action-hover"] ??
          primary)
      : (tokens["tm-zone-page-hover"] ?? tokens.muted);
  switch (family) {
    case "tm-page-image":
    case "tm-canvas-image":
      return tokens.background;
    case "tm-field-image":
      return (
        tokens["tm-field-fill"] ??
        tokens["tm-zone-page-field"] ??
        tokens.background
      );
    case "tm-secondary-image":
      return tokens["tm-zone-page-control"] ?? tokens.secondary;
    case "tm-switch-image":
      return tokens["tm-switch-on-fill"] ?? primary;
    case "tm-thumb-image":
      return tokens["tm-thumb-fill"] ?? tokens.background;
    case "tm-selected-image":
      return tokens["tm-segment-active-fill"] ?? primary;
    case "tm-primary-image":
    case "tm-range-image":
      return primary;
    default:
      return tokens["tm-card-fill"] ?? tokens.card;
  }
}

type Props = {
  target: PaintTarget;
  choose: (target: PaintTarget) => void;
  mode: Mode;
  write: (changes: Tokens) => void;
  tokens: Tokens;
  preset?: string;
  edit: (key: string, value: string) => void;
  reset: ReactNode;
  /** Restrict family selector to these family keys (e.g. ["tm-primary-image", "tm-secondary-image"]). */
  allowedFamilies?: readonly string[];
  /** Restrict directly to these exact target keys (e.g. ["tm-card-image"] or ["tm-menu-image", "tm-dialog-image"]). */
  allowedTargets?: readonly string[];
  /** Optional display label overrides keyed by target key. */
  labelOverrides?: Record<string, string>;
};

function targetName(t: PaintTarget) {
  const parent = t.parent && paintTargetByKey.get(t.parent);
  if (!t.state || !parent) return t.label;
  return parent.label + (t.state === "hover" ? " · Hover" : " · Pressed");
}

function targetScope(t: PaintTarget) {
  if (t.key === "tm-material-image") return "Default";
  if (
    t.key === t.family &&
    !t.selector &&
    paintTargets.some((child) => child.parent === t.key)
  )
    return "Family";
}

function CopyTargets({
  target,
  mode,
  tokens,
  value,
  write,
}: Pick<Props, "target" | "mode" | "tokens" | "write"> & { value: string }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const filter = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      paintTargets.filter(
        (t) =>
          t.key !== target.key &&
          [paintTargetByKey.get(t.family)?.label, targetName(t), "--" + t.key]
            .join(" ")
            .toLowerCase()
            .includes(filter),
      ),
    [filter, target.key],
  );
  const count = selected.length;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Copy gradient</DialogTitle>
        <div className="copy-source">
          <span
            aria-hidden="true"
            style={swatch(
              { colors: tokens, baseColor: previewFill(target, tokens) },
              value,
            )}
          />
          <b>{targetName(target)}</b>
          <span>{mode === "dark" ? "Dark" : "Light"} mode</span>
        </div>
        <DialogDescription>
          Replace the selected gradients with independent copies of all layers.
          Sizing and visibility stay unchanged.
        </DialogDescription>
      </DialogHeader>
      <Input
        type="search"
        aria-label="Filter targets"
        placeholder="Filter targets…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="copy-list" role="group" aria-label="Destinations">
        {matches.map((t) => {
          const name = targetName(t);
          const checked = selected.includes(t.key);
          const scope = targetScope(t);
          const preview = checked ? value : resolvePaint(t, tokens).value;
          return (
            <Label
              key={t.key}
              className="copy-option"
              data-child={t.family !== t.key || undefined}
              data-selected={checked || undefined}
              title={"--" + t.key}
            >
              <Checkbox
                checked={checked}
                aria-label={name}
                onCheckedChange={(on) =>
                  setSelected((keys) =>
                    on ? [...keys, t.key] : keys.filter((k) => k !== t.key),
                  )
                }
              />
              <span>{name}</span>
              {scope && <small>{scope}</small>}
              {preview !== "none" && (
                <span
                  className="copy-swatch"
                  aria-hidden="true"
                  style={swatch(
                    { colors: tokens, baseColor: previewFill(t, tokens) },
                    preview,
                  )}
                />
              )}
            </Label>
          );
        })}
        {!matches.length && (
          <Empty role="status">
            <EmptyDescription>No matching targets</EmptyDescription>
          </Empty>
        )}
      </div>
      <DialogFooter className="copy-footer">
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <DialogClose
          disabled={!count}
          render={<Button />}
          onClick={() =>
            write(Object.fromEntries(selected.map((k) => [k, value])))
          }
        >
          {count
            ? "Copy to " + count + (count === 1 ? " target" : " targets")
            : "Copy gradient"}
        </DialogClose>
      </DialogFooter>
    </>
  );
}

export function MaterialPaint({
  target,
  choose,
  mode,
  write,
  tokens,
  preset,
  edit,
  reset,
  allowedFamilies,
  allowedTargets,
  labelOverrides,
}: Props) {
  const { key, family } = target;
  const component = target.state ? target.parent : key;
  const exactList = useMemo(
    () =>
      allowedTargets?.length
        ? allowedTargets
            .map((k) => paintTargetByKey.get(k))
            .filter((t): t is PaintTarget => Boolean(t))
        : undefined,
    [allowedTargets],
  );
  const families = useMemo(
    () =>
      allowedFamilies?.length
        ? allFamilies.filter((f) => allowedFamilies.includes(f.key))
        : allFamilies,
    [allowedFamilies],
  );
  const group = useMemo(
    () =>
      exactList
        ? []
        : paintTargets.filter((t) => t.family === family && !t.state),
    [exactList, family],
  );
  const states = useMemo(
    () =>
      exactList
        ? []
        : paintTargets.filter((t) => t.parent === component && t.state),
    [exactList, component],
  );
  const { source, value, reference } = resolvePaint(target, tokens);
  const own = tokens[key];
  const inherited = source.key !== key;
  const commit = (v: string) => edit(key, v);
  const select = (k: string) => {
    const next = paintTargetByKey.get(k);
    if (next) choose(next);
  };
  const name = reference
    ? (paintTargetByKey.get(reference)?.label ?? "--" + reference)
    : source.label;
  const overrides = useMemo(
    () =>
      paintTargets
        .filter((t) => t.parent === key && tokens[t.key])
        .map((t) => t.label),
    [key, tokens],
  );
  const lighting = finishes.find((f) => f.value === value);
  const description =
    inherited || reference
      ? tokens[source.key]
        ? "Follows " + name
        : "No gradient"
      : own === "none"
        ? "Paint off"
        : !own
          ? "No gradient"
          : own === preset
            ? "Theme default"
            : "Custom gradient";

  const showExactPicker = exactList && exactList.length > 1;
  const showFamilyPicker = !exactList && families.length > 1;
  const copyButton = (
    <Dialog>
      <DialogTrigger
        disabled={!/gradient\(/i.test(value)}
        title="Copy gradient to other targets"
        render={<Button size="sm" variant="outline" />}
      >
        <Copy data-icon="inline-start" /> Copy to…
      </DialogTrigger>
      <DialogContent className="copy-paint">
        <CopyTargets
          target={target}
          mode={mode}
          tokens={tokens}
          value={value}
          write={write}
        />
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="material-paint">
      <div className="paint-toolbar">
        {showExactPicker ? (
          <div className="paint-row">
            <Picker
              id={"paint-target-" + key}
              label="Paint target"
              title={"--" + key}
              value={key}
              onChange={select}
              items={exactList.map(({ key: k, label }) => ({
                value: k,
                label: labelOverrides?.[k] ?? label,
              }))}
            >
              <Scan aria-hidden="true" />
            </Picker>
            {copyButton}
          </div>
        ) : showFamilyPicker ? (
          <div className="paint-row">
            <Picker
              id={"paint-target-" + family}
              label="Paint target"
              title="Paint target"
              value={family}
              onChange={select}
              items={families.map(({ key: k, label }) => ({
                value: k,
                label,
              }))}
            >
              <Scan aria-hidden="true" />
            </Picker>
            {copyButton}
          </div>
        ) : (
          <div className="paint-row paint-row-compact">
            <span className="paint-fixed-label" title={"--" + key}>
              {labelOverrides?.[key] ?? target.label}
            </span>
            {copyButton}
          </div>
        )}
        {(group.length > 1 || states.length > 0) && (
          <div className="paint-row">
            {group.length > 1 && (
              <>
                {!states.length && (
                  <Label htmlFor={"paint-scope-" + family}>Apply to</Label>
                )}
                <Picker
                  key={family}
                  id={"paint-scope-" + family}
                  label="Apply to"
                  title="Apply to"
                  value={component ?? family}
                  onChange={select}
                  items={group.map(({ key: k, label }) => ({
                    value: k,
                    label: k === family ? "Entire family" : label,
                  }))}
                />
              </>
            )}
            {states.length > 0 && (
              <>
                {group.length === 1 && (
                  <Label htmlFor={"paint-state-" + (component ?? family)}>
                    State
                  </Label>
                )}
                <Picker
                  key={component}
                  id={"paint-state-" + (component ?? family)}
                  label="State"
                  title="State"
                  value={key}
                  onChange={select}
                  items={[
                    { label: "Rest", value: component ?? family },
                    ...states.map((t) => ({
                      value: t.key,
                      label: t.state === "hover" ? "Hover" : "Pressed",
                    })),
                  ]}
                />
              </>
            )}
          </div>
        )}
      </div>
      <div className="line">
        <Label htmlFor={key + "-preset"}>Lighting</Label>
        {reset}
        <Picker
          key={key}
          id={key + "-preset"}
          label="Lighting"
          value={own ? (lighting?.value ?? null) : null}
          placeholder={lighting?.label ?? "Custom"}
          onChange={commit}
          items={finishes}
        />
      </div>
      <div className="paint-source" title={"--" + key}>
        <span>{description}</span>
        {target.parent && own && (
          <Button
            variant="ghost"
            size="xs"
            title={"Follow " + paintTargetByKey.get(target.parent)?.label}
            onClick={() => commit(preset ? "initial" : "")}
          >
            Inherit
          </Button>
        )}
      </div>
      {overrides.length > 0 && (
        <small className="paint-exceptions">
          Separate settings for {overrides.join(", ")}.
        </small>
      )}
      <GradientEditor
        key={key}
        value={value}
        colors={tokens}
        baseColor={previewFill(target, tokens)}
        commit={commit}
      />
      <Collapsible defaultOpen={false} className="paint-code">
        <CollapsibleTrigger
          render={<Button variant="ghost" size="xs" className="raw-css-trigger" />}
        >
          <ChevronRight data-icon="inline-start" />
          Advanced · Raw CSS
          <code className="raw-css-meta">--{key}</code>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Textarea
            spellCheck={false}
            id={key}
            aria-label={"CSS image --" + key}
            placeholder={
              inherited && tokens[source.key]
                ? "Inherited from " + source.label
                : "none"
            }
            key={JSON.stringify([key, own])}
            defaultValue={own || ""}
            onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.value = own || "";
              if (
                event.key === "Escape" ||
                (event.key === "Enter" && !event.shiftKey)
              ) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onBlur={({ currentTarget }) => {
              const text = currentTarget.value.trim();
              if (text !== (own || "")) {
                currentTarget.value = own || "";
                commit(text);
              }
            }}
          />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
