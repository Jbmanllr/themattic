import { useState, type ReactNode } from "react";
import { ChevronRight, Link2, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toggle } from "@/components/ui/toggle";
import { Scale } from "./StudioControls";
import type { Tokens } from "./editor";

const groups = ["spacing", "padding", "gap"] as const;
type Group = (typeof groups)[number];
type Axis = "x" | "y";
export type Links = Partial<Record<Group, boolean>>;
const keyOf = (group: Group, axis: Axis) => "tm-" + group + "-" + axis;
const round = (n: number) => Number(n.toFixed(7));
type FieldProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  reset: ReactNode;
  onSlide: (n: number) => void;
  onCommit: (value: string) => void;
};
function Metric({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  reset,
  onSlide,
  onCommit,
}: FieldProps) {
  const [draft, setDraft] = useState<string>();
  return (
    <div className="line metric" title={"--" + id}>
      <Label htmlFor={id}>{label}</Label>
      {reset}
      <Scale
        label={label}
        min={Math.min(min, value)}
        max={Math.max(max, value)}
        value={value}
        step={step}
        onChange={onSlide}
      />
      <Input
        type="text"
        id={id}
        value={draft ?? display}
        inputMode="decimal"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(undefined);
            e.currentTarget.value = display;
            e.currentTarget.blur();
          }
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const next = e.currentTarget.value.trim().replace(",", ".");
          setDraft(undefined);
          if (next !== display) onCommit(next);
        }}
      />
    </div>
  );
}

type Settings = {
  tokens: Tokens;
  pixels: Record<string, number>;
  reset: (k: string) => ReactNode;
  write: (changes: Tokens) => void;
};
export function Percent({
  control = false,
  tokens,
  reset,
  write,
}: Omit<Settings, "pixels"> & { control?: boolean }) {
  const id = control ? "tm-control-scale" : "tm-scale";
  const value = control
    ? round(Number(tokens[id] ?? 1) * 100)
    : parseFloat(tokens[id] ?? "100%");
  const commit = (text: string) => {
    const number = text.replace(/%$/, "");
    const percent = /^\d*\.?\d+$/.test(number) ? Number(number) : NaN;
    write({
      [id]:
        text === ""
          ? ""
          : control
            ? String(round(percent / 100))
            : percent + "%",
    });
  };
  return (
    <Metric
      id={id}
      label={control ? "Control scale" : "Scale"}
      value={value}
      display={value + "%"}
      min={control ? 50 : 80}
      max={control ? 150 : 125}
      step={1}
      reset={reset(id)}
      onSlide={(n) => commit(String(n))}
      onCommit={commit}
    />
  );
}

export function Spacing({
  tokens,
  pixels,
  reset,
  write,
  links,
  link,
}: Settings & {
  links: Links;
  link: (key: Group, value: boolean) => void;
}) {
  const rem = pixels["1rem"] || 16;
  const spacing = pixels["var(--spacing)"] ?? rem / 4;
  const effective = (group: Group, axis: Axis) => {
    const key = keyOf(group, axis);
    return (
      pixels["var(--" + key + ")"] ??
      pixels["var(--tm-spacing-" + axis + ")"] ??
      spacing
    );
  };
  const active = groups.filter(
    (g) => tokens[keyOf(g, "x")] || tokens[keyOf(g, "y")],
  ).length;
  const row = (
    id: string,
    label: string,
    px: number,
    commit: (v: string) => void,
    delta = 0,
  ) => {
    const current = round(px / rem);
    const main = id === "spacing";
    const display = tokens[id] ?? current + "rem";
    return (
      <Metric
        id={id}
        label={label}
        min={round(
          (main || id.startsWith("tm-spacing-") ? 0.15 : 0) +
            Math.max(0, -delta),
        )}
        max={round((main ? 0.35 : 0.5) - Math.max(0, delta))}
        step={0.00125}
        value={current}
        display={display}
        reset={reset(id)}
        onSlide={(n) => commit(round(n) + "rem")}
        onCommit={(text) =>
          commit(
            /^\d*\.?\d+$/.test(text)
              ? text + (display.endsWith("px") ? "px" : "rem")
              : text,
          )
        }
      />
    );
  };
  return (
    <>
      {row("spacing", "Spacing", spacing, (v) => write({ spacing: v }))}
      <Collapsible className="spacing-options" defaultOpen={!!active}>
        <CollapsibleTrigger
          render={
            <Button size="sm" variant="ghost" className="spacing-heading" />
          }
        >
          <ChevronRight data-icon="inline-start" /> Spacing overrides
          <span className="ms-auto text-muted-foreground">
            {active ? active + " active" : "Inherited"}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {groups.map((group) => {
            const title =
              group === "spacing"
                ? "Spacing"
                : group === "gap"
                  ? "Gap"
                  : "Padding";
            const linked = links[group] ?? true;
            // A linked drag must stay within the intersection of both rails.
            const delta = linked
              ? (effective(group, "y") - effective(group, "x")) / rem
              : 0;
            function commit(axis: Axis, v: string) {
              const key = keyOf(group, axis);
              if (!v || !linked || !/^\d*\.?\d+(px|rem)$/.test(v)) {
                write({ [key]: v });
                return;
              }
              const other = axis === "x" ? "y" : "x";
              const factor = v.endsWith("rem") ? rem : 1;
              const suffix = v.endsWith("rem") ? "rem" : "px";
              const offset =
                (effective(group, other) - effective(group, axis)) / factor;
              const floor = group === "spacing" ? (0.15 * rem) / factor : 0;
              const number = Math.max(parseFloat(v), floor, floor - offset);
              write({
                [key]: round(number) + suffix,
                [keyOf(group, other)]: round(number + offset) + suffix,
              });
            }
            return (
              <div key={group} className="axis-pair">
                <Toggle
                  size="sm"
                  aria-label={"Link " + group + " axes"}
                  pressed={linked}
                  onPressedChange={(next) => link(group, next)}
                  title={
                    linked
                      ? "Unlink axes"
                      : "Link axes and preserve their difference"
                  }
                >
                  {linked ? <Link2 /> : <Unlink2 />}
                </Toggle>
                {row(
                  keyOf(group, "x"),
                  title + " X",
                  effective(group, "x"),
                  (v) => commit("x", v),
                  delta,
                )}
                {row(
                  keyOf(group, "y"),
                  title + " Y",
                  effective(group, "y"),
                  (v) => commit("y", v),
                  -delta,
                )}
              </div>
            );
          })}
          <p>
            X sets horizontal spacing. Y sets vertical spacing and control
            height. Linked axes keep their difference. Reset an axis to inherit.
          </p>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
