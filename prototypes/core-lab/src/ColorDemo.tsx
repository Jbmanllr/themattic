import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  SlidersHorizontal,
  Pin,
  PanelTop,
  AppWindow,
  PanelsTopLeft,
  PanelLeft,
  SquareMousePointer,
  MessageSquare,
  Square,
  ChevronDown,
  Check,
  TriangleAlert,
} from "lucide-react";
import {
  compile,
  cssVal,
  checks,
  clipped,
  difference,
  fromCss,
  getRule,
  matrix,
  hex,
  zones,
  surfaces,
  roles,
  labels,
  type Plan,
  type Role,
  type Surface,
} from "./chroma";
import { auditRow } from "./colorTheme";
import type { Mode, Tokens } from "./editor";

function sameColor(a: string | undefined, b: string): boolean {
  if (a === b) return true;
  if (!a) return false;
  const ca = fromCss(a);
  const cb = fromCss(b);
  if (!ca || !cb) return false;
  const [dl, dc, dh, da] = difference(ca, cb);
  if (Math.abs(dl) > 0.01 || Math.abs(dc) > 0.01 || Math.abs(da) > 0.001)
    return false;
  return (ca[1] <= 0.01 && cb[1] <= 0.01) || Math.abs(dh) <= 0.05;
}
export type Selection = { zone: Surface; key: Role };
const icons = {
  page: PanelTop,
  dialog: AppWindow,
  menu: PanelsTopLeft,
  sidebar: PanelLeft,
  selected: SquareMousePointer,
  card: Square,
  tooltip: MessageSquare,
};
const primaryZones = zones.slice(0, 3);
type Props = {
  plan: Plan;
  initial: Plan;
  other: Plan;
  otherSeed: Plan;
  current: Tokens;
  edits: Tokens;
  switchMode: () => void;
  mode: Mode;
  selection: Selection;
  select: (zone: Surface, key: Role) => void;
  original: boolean;
  compare: (value: boolean) => void;
  enabled: boolean;
  enable: () => void;
  directColors: string[];
};
function simulatedHover(zone: Surface): CSSProperties {
  const prefix = "--tm-zone-" + zone + "-";
  return {
    "--tm-button-secondary-fill":
      "var(--tm-button-secondary-hover,var(--tm-action-secondary-hover,var(" +
      prefix +
      "hover)))",
    "--_tm-button-secondary-border": "var(--tm-button-secondary-hover-border)",
    "--tm-button-primary":
      "var(--tm-button-primary-hover,var(--tm-action-primary-hover,var(" +
      prefix +
      "action-hover)))",
  } as CSSProperties;
}
export function ColorDemo({
  plan,
  initial,
  other,
  otherSeed,
  current,
  edits,
  switchMode,
  mode,
  selection,
  select,
  original,
  compare,
  enabled,
  enable,
  directColors,
}: Props) {
  const [hover, setHover] = useState(false);
  const [all, showAll] = useState(false);
  const [filters, setFilters] = useState(false);
  const [filter, setFilter] = useState("");
  const [view, setView] = useState("");
  const [both, setBoth] = useState(false);
  const [pin, setPin] = useState<{ plan: Plan; mode: Mode; seed: Plan } | null>(
    null,
  );
  const { zone } = selection;
  const visible = all
    ? zones
    : primaryZones.includes(zone)
      ? primaryZones
      : [...primaryZones, zone];
  const colors = matrix(plan, mode);
  const sample = original ? matrix(initial, mode) : colors;
  const otherMode = mode === "light" ? "dark" : "light";
  const columns = both
    ? [
        {
          z: zone,
          title: "Light",
          seed: mode === "light" ? initial : otherSeed,
          plan: mode === "light" ? plan : other,
          rows: mode === "light" ? colors : matrix(other, otherMode),
          alternate: mode === "dark",
        },
        {
          z: zone,
          title: "Dark",
          seed: mode === "dark" ? initial : otherSeed,
          plan: mode === "dark" ? plan : other,
          rows: mode === "dark" ? colors : matrix(other, otherMode),
          alternate: mode === "light",
        },
        ...(pin
          ? [
              {
                z: zone,
                title: "Pinned · " + pin.mode,
                plan: pin.plan,
                seed: pin.seed,
                rows: matrix(pin.plan, pin.mode),
                alternate: false,
                pinned: true,
              },
            ]
          : []),
      ]
    : visible.map((z) => ({
        z,
        title: surfaces[z],
        seed: initial,
        rows: colors,
        plan,
        alternate: false,
      }));
  const matching = roles.filter(
    (k) =>
      !filters ||
      columns.some((col) => {
        const v = col.rows[col.z][k];
        const query = [labels[k], surfaces[col.z], hex(v), k]
          .join(" ")
          .toLowerCase();
        if (!query.includes(filter.trim().toLowerCase())) return false;
        if (view === "Rules")
          return (
            !!getRule(col.plan, col.z, k) ||
            (k === "surface" &&
              JSON.stringify(col.plan[col.z === "page" ? "base" : col.z]) !==
                JSON.stringify(col.seed[col.z === "page" ? "base" : col.z]))
          );
        if (view === "Gamut") return clipped(v);
        if (view === "Contrast") {
          const rowChecks =
            enabled && !col.alternate && !("pinned" in col)
              ? auditRow(col.rows[col.z], col.z, edits).tests
              : checks(col.rows[col.z]);
          return rowChecks.some(
            (t) =>
              (t.unknown || t.score < t.target) && (t.fg === k || t.bg === k),
          );
        }
        return true;
      }),
  );
  const { tests: audit, effective: auditedRow } = auditRow(
    colors[zone],
    zone,
    enabled ? edits : {},
  );
  const bad = audit.filter((t) => !t.unknown && t.score < t.target).length;
  const unknown = audit.filter((t) => t.unknown).length;
  return (
    <div className="cd-canvas" data-mode={mode}>
      <div className="cd-inner">
        <div className="cd-title">
          <h1>Surfaces</h1>
          <Label htmlFor="cd-original">
            Original{" "}
            <Switch
              size="sm"
              id="cd-original"
              checked={original}
              onCheckedChange={compare}
            />
          </Label>
          <Label htmlFor="cd-hover">
            Hover{" "}
            <Switch
              size="sm"
              id="cd-hover"
              checked={hover}
              onCheckedChange={setHover}
            />
          </Label>
        </div>
        {!enabled && (
          <div className="cd-note">
            <Collapsible>
              <CollapsibleTrigger render={<Button size="sm" variant="ghost" />}>
                Preview only · Review changes <ChevronDown />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <p>
                  Switching to Generated mode recalculates both modes. Status
                  and chart colors stay in place.
                </p>
                {Object.entries(compile(plan, mode))
                  .filter(
                    ([k, v]) => !k.startsWith("tm-") && !sameColor(current[k], v),
                  )
                  .map(([k, v]) => (
                    <p key={k}>
                      {k} · {current[k] || "inherited"} → {v}
                    </p>
                  ))}
              </CollapsibleContent>
            </Collapsible>
            <Button size="sm" onClick={enable}>
              Switch to Generated
            </Button>
          </div>
        )}
        <div className="cd-samples">
          {visible.map((z) => {
            const Icon = icons[z];
            return (
              <div
                key={z}
                data-tm-surface={z}
                className="cd-sample"
                style={hover ? simulatedHover(z) : undefined}
              >
                <Button
                  variant="ghost"
                  className="cd-name"
                  aria-label={"Inspect " + surfaces[z] + " surface"}
                  onClick={() => select(z, "surface")}
                >
                  <Icon />
                  <span>
                    {surfaces[z]}
                    <code>L {sample[z].surface[0].toFixed(3)}</code>
                  </span>
                </Button>
                <div className="cd-actions">
                  <Button
                    variant="secondary"
                    onClick={() => select(z, hover ? "hover" : "control")}
                  >
                    Options
                  </Button>
                  <Button
                    onClick={() => select(z, hover ? "actionHover" : "primary")}
                  >
                    Create
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="cd-meta">
          <p>
            {original
              ? "The samples show the original palette. The table keeps your edits."
              : !enabled
                ? "Preview only — switch to Generated mode to inspect or override surface tokens."
                : "Select a surface, button or swatch to inspect its token."}
          </p>
          <div className="cd-tools">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Compare and filter"
              title="Compare and filter"
              aria-expanded={filters}
              onClick={() => {
                setFilters(!filters);
                if (filters) setBoth(false);
                else if (pin) setBoth(true);
              }}
            >
              <SlidersHorizontal />{" "}
              <span className="cd-tool-name">Compare & filter</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={all}
              onClick={() => showAll(!all)}
            >
              {all ? "Show fewer" : "All 7 surfaces"} <ChevronDown />
            </Button>
          </div>
        </div>
        {filters && (
          <div className="cd-row-tools">
            <div>
              <Input
                aria-label="Filter color tokens"
                placeholder="Filter by token or hex…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {["Rules", "Contrast", "Gamut"].map((k) => (
                <Toggle
                  key={k}
                  size="sm"
                  pressed={view === k}
                  onPressedChange={(active) => setView(active ? k : "")}
                >
                  {k}
                </Toggle>
              ))}
            </div>
            <div>
              <Toggle size="sm" pressed={both} onPressedChange={setBoth}>
                Light & dark
              </Toggle>
              <Toggle
                size="sm"
                pressed={!!pin}
                onPressedChange={(active) => {
                  setPin(active ? { plan, mode, seed: initial } : null);
                  if (active) setBoth(true);
                }}
              >
                <Pin />
                {pin ? "Unpin" : "Pin current"}
              </Toggle>
              {both && <span>{surfaces[zone]} · select a surface above</span>}
            </div>
          </div>
        )}
        {enabled && directColors.length > 0 && (
          <p className="cd-override">
            The table shows generated colors. Direct overrides take priority in
            the preview and CSS · {directColors.map((k) => "--" + k).join(", ")}
          </p>
        )}
        <Table aria-label="Surface tokens" className="cd-matrix">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Tokens</TableHead>
              {columns.map((col) => (
                <TableHead scope="col" key={col.title}>
                  {col.title}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!matching.length && (
              <TableRow>
                <TableCell colSpan={columns.length + 1}>
                  No matching tokens
                </TableCell>
              </TableRow>
            )}
            {matching.map((k) => (
              <TableRow key={k}>
                <TableHead scope="row">{labels[k]}</TableHead>
                {columns.map((col) => {
                  const { z, rows } = col;
                  const pinned = "pinned" in col;
                  const v = rows[z][k],
                    title = col.title + " · " + labels[k],
                    rule = getRule(col.plan, z, k);
                  return (
                    <TableCell key={col.title}>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={title}
                        aria-current={
                          enabled &&
                          !pinned &&
                          !col.alternate &&
                          zone === z &&
                          selection.key === k
                            ? true
                            : undefined
                        }
                        title={[
                          title,
                          cssVal(v),
                          rule?.kind,
                          clipped(v) ? "Clipped in sRGB" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        aria-disabled={pinned || !enabled || undefined}
                        onClick={() => {
                          if (pinned || !enabled) return;
                          if (col.alternate) switchMode();
                          select(z, k);
                        }}
                      >
                        <i style={{ backgroundColor: cssVal(v) }} />
                        <code>{hex(v)}</code>
                        {rule && (
                          <span className="cd-dot" aria-label={rule.kind} />
                        )}
                      </Button>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Collapsible className="cd-audit">
          <CollapsibleTrigger render={<Button variant="ghost" />}>
            {bad || unknown ? <TriangleAlert /> : <Check />} Contrast ·{" "}
            {surfaces[zone]}
            <span>
              {bad} below target{unknown ? " · " + unknown + " unknown" : ""}
            </span>
            <ChevronDown />
          </CollapsibleTrigger>
          <CollapsibleContent>
            {audit.map(({ fg, bg, target, score, unknown }) => (
              <Button
                key={fg + bg}
                variant="ghost"
                aria-disabled={!enabled || undefined}
                onClick={() => {
                  if (!enabled) return;
                  select(zone, fg);
                }}
              >
                <i style={{ backgroundColor: cssVal(auditedRow[fg]) }} />
                <i style={{ backgroundColor: cssVal(auditedRow[bg]) }} />
                {labels[fg]} on {labels[bg].toLowerCase()}
                <code data-low={!unknown && score < target}>
                  {unknown ? "Check backdrop" : score.toFixed(2) + ":1"} /{" "}
                  {target}:1
                </code>
              </Button>
            ))}
            <p>
              Ratios use unrounded sRGB values.{" "}
              {enabled
                ? "Choose a pair to inspect the foreground and preview a local correction."
                : "Switch to Generated mode to inspect a foreground or preview a local correction."}
            </p>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}
