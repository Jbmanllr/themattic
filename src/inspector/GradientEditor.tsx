import { useState } from "react"
import { Slider as Rail } from "@base-ui/react/slider"
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Scale } from "../StudioControls"
import { Picker } from "../Picker"
import { cssSupportsProperty, safe } from "../editor"
import { ColorSwatchInput } from "./ColorSwatchInput"
import { TailwindColorPicker } from "./TailwindColorPicker"
import {
  angleDegrees,
  buildStopRail,
  changeGradientKind,
  encodeLayers,
  insertMidpointStop,
  layerCss,
  makeGradient,
  parseLayers,
  positionUnit,
  round,
  stripVarForValidation,
  tintStopColor,
  type Gradient,
  type Kind,
  type Stop,
} from "./gradients"
import {
  formatPaintedHex,
  parseCssColor,
  resolveVarExpr,
  swatch,
} from "@themattic/theme"
import "./gradient-editor.css"

const types = {
  linear: "Linear",
  radial: "Radial",
  conic: "Conic",
  raw: "CSS",
}
type Preview = { colors: Record<string, string>; baseColor?: string }

function Value({
  label,
  value,
  unit = "",
  placeholder,
  change,
}: {
  label: string
  value: string
  unit?: string
  placeholder?: string
  change: (css: string) => void
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <Input
      aria-label={label}
      title={label}
      spellCheck={false}
      value={draft ?? value}
      placeholder={placeholder}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => {
        const text = e.target.value.trim()
        setDraft(undefined)
        if (text === value) return
        change(/^-?(?:\d*\.)?\d+$/.test(text) ? text + unit : text)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          e.stopPropagation()
          setDraft(undefined)
          e.currentTarget.value = value
          e.currentTarget.blur()
        }
        if (e.key === "Enter") e.currentTarget.blur()
      }}
    />
  )
}

function Geometry({
  g,
  edit,
}: {
  g: Gradient
  edit: (next: Gradient) => void
}) {
  const degrees = angleDegrees(g)
  const unit = positionUnit(g)
  const kinds = (["linear", "radial", "conic"] as const).filter(
    (kind) => unit || (kind === "conic") === (g.kind === "conic")
  )
  function changeKind(kind: Kind) {
    if (kind === g.kind) return
    edit(changeGradientKind(g, kind))
  }
  return (
    <>
      <div className="grad-row">
        <Picker
          label="Gradient type"
          items={kinds.map((k) => ({
            value: k,
            label: k[0].toUpperCase() + k.slice(1),
          }))}
          value={g.kind}
          onChange={changeKind}
        />
        <Label>
          <Checkbox
            checked={g.repeating}
            aria-label="Repeating gradient"
            onCheckedChange={(repeating) => edit({ ...g, repeating })}
          />{" "}
          Repeat
        </Label>
      </div>
      {g.kind !== "radial" && (
        <div className="grad-row">
          <span>Angle</span>
          {degrees !== undefined && (
            <Scale
              label="Gradient angle"
              min={0}
              max={360}
              step={1}
              value={degrees}
              onChange={(n) => edit({ ...g, angle: n + "deg" })}
            />
          )}
          <Value
            label="Gradient angle"
            value={g.angle}
            unit="deg"
            placeholder={g.kind === "linear" ? "180deg" : "0deg"}
            change={(angle) => edit({ ...g, angle })}
          />
        </div>
      )}
      {g.kind !== "linear" && (
        <div className="grad-row">
          <span>Center</span>
          <Label>
            X
            <Value
              label="Gradient center X"
              value={g.x}
              unit="%"
              placeholder="50%"
              change={(x) => edit({ ...g, x: x || "50%", y: g.y || "50%" })}
            />
          </Label>
          <Label>
            Y
            <Value
              label="Gradient center Y"
              value={g.y}
              unit="%"
              placeholder="50%"
              change={(y) => edit({ ...g, y: y || "50%", x: g.x || "50%" })}
            />
          </Label>
        </div>
      )}
      {g.kind === "radial" && (
        <div className="grad-row">
          <Picker<"ellipse" | "circle">
            label="Gradient shape"
            value={
              g.shape ||
              (/^[0-9.]+[a-z]*$/i.test(g.size) ? "circle" : "ellipse")
            }
            items={[
              { label: "Ellipse", value: "ellipse" },
              { label: "Circle", value: "circle" },
            ]}
            onChange={(shape) => edit({ ...g, shape, size: "" })}
          />
          <Value
            label="Gradient size"
            value={g.size}
            placeholder="Auto size"
            change={(size) => edit({ ...g, size })}
          />
        </div>
      )}
    </>
  )
}

function Stops({
  g,
  edit,
  preview,
}: {
  g: Gradient
  edit: (next: Gradient) => void
  preview: Preview
}) {
  const [chosen, select] = useState(0)
  const stops = g.stops
  const i = Math.min(chosen, stops.length - 1)
  const s = stops[i]
  const { unit, positions: coords, min, max, ramp } = buildStopRail(stops)
  const color = parseCssColor(s.color)
  const pickerColor =
    color ??
    resolveVarExpr(s.color, preview.colors, { parseLeaf: parseCssColor })
  const opacity = color ? round((color.alpha ?? 1) * 100) : 100
  function patch(next: Partial<Stop>, index = i) {
    edit({
      ...g,
      stops: stops.map((stop, j) =>
        j === index ? { ...stop, ...next } : stop
      ),
    })
  }
  function tint(hex: string, alpha: number) {
    const tinted = tintStopColor(hex, alpha)
    if (tinted) patch({ color: tinted })
  }
  function add() {
    const { stops: nextStops, index: nextIndex } = insertMidpointStop(stops, i)
    edit({ ...g, stops: nextStops })
    select(nextIndex)
  }
  return (
    <>
      <div className="grad-row">
        <Picker
          label="Color stop"
          value={String(i)}
          items={stops.map((item, j) => ({
            value: String(j),
            label: "Stop " + (j + 1) + " / " + stops.length,
            icon: (
              <i
                className="grad-dot"
                style={swatch({ ...preview, baseColor: item.color }, "none")}
              />
            ),
          }))}
          onChange={(v) => select(Number(v))}
        />
        <Button
          size="icon-xs"
          variant="ghost"
          title="Remove stop"
          aria-label="Remove stop"
          disabled={stops.length <= 2}
          onClick={() => {
            edit({ ...g, stops: stops.toSpliced(i, 1) })
            select(Math.max(i - 1, 0))
          }}
        >
          <Trash2 />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Add stop"
          aria-label="Add stop"
          onClick={add}
        >
          <Plus />
        </Button>
      </div>
      {unit && coords.length === stops.length ? (
        <Rail.Root
          data-slot="slider"
          min={min}
          max={max}
          step={max <= 10 ? 0.01 : 0.1}
          thumbAlignment="center"
          thumbCollisionBehavior="none"
          value={coords}
          onValueChange={(values, { activeThumbIndex: j }) => {
            const position = values[j]
            const current = stops[j]
            if (!current || position === undefined) return
            select(j)
            const low = parseFloat(stops[j - 1]?.end)
            const high = parseFloat(current.end)
            patch(
              {
                position:
                  round(
                    Math.max(
                      Number.isFinite(low) ? low : min,
                      Math.min(position, Number.isFinite(high) ? high : max)
                    )
                  ) + unit,
              },
              j
            )
          }}
        >
          <Rail.Control className="grad-track">
            <Rail.Track className="grad-rail">
              <span style={swatch({ colors: preview.colors }, ramp)} />
            </Rail.Track>
            {stops.map((item, j) => (
              <Rail.Thumb
                index={j}
                key={j}
                className="grad-handle"
                data-selected={i === j}
                getAriaLabel={() => "Stop " + (j + 1)}
                getAriaValueText={(_, v) => v + unit}
                onFocus={() => select(j)}
                onPointerDown={() => select(j)}
              >
                <i
                  style={swatch({ ...preview, baseColor: item.color }, "none")}
                />
              </Rail.Thumb>
            ))}
          </Rail.Control>
        </Rail.Root>
      ) : (
        <small className="hint">
          Edit positions directly. Match units to drag stops or convert conic
          gradients.
        </small>
      )}
      <div className="grad-row grad-color">
        <ColorSwatchInput
          ariaLabel="Stop color picker"
          value={formatPaintedHex(pickerColor, {
            alpha: false,
            fallback: "#ffffff",
          })}
          transparent={Boolean(pickerColor && (pickerColor.alpha ?? 1) === 0)}
          onChange={(hex) => tint(hex, opacity || 100)}
        />
        <TailwindColorPicker
          label="Stop color"
          value={
            pickerColor && (pickerColor.alpha ?? 1) >= 0.999
              ? formatPaintedHex(pickerColor, { alpha: false, fallback: "" })
              : undefined
          }
          onSelect={(swatch) => tint(swatch.hex, opacity || 100)}
        />
        <Value
          label="Stop color"
          value={s.color}
          change={(color) => {
            if (safe(color) && cssSupportsProperty("color", color))
              patch({ color })
          }}
        />
        <Value
          label="Stop position"
          value={s.position}
          unit={unit || "%"}
          placeholder={unit ? round(coords[i]) + unit : "Auto"}
          change={(position) => patch({ position, end: position ? s.end : "" })}
        />
      </div>
      {s.end && (
        <div className="grad-row">
          <span>End position</span>
          <Value
            label="Stop end"
            value={s.end}
            unit={unit || "%"}
            change={(end) => patch({ end })}
          />
        </div>
      )}
      {color ? (
        <div className="grad-row">
          <span>Opacity</span>
          <Scale
            label="Stop opacity"
            value={opacity}
            step={1}
            max={100}
            onChange={(n) => tint(formatPaintedHex(color, { alpha: false }), n)}
          />
          <Value
            label="Stop opacity"
            value={opacity + "%"}
            unit="%"
            change={(text) => {
              const n = parseFloat(text)
              if (/^\d*\.?\d+%$/.test(text) && n >= 0 && n <= 100)
                tint(formatPaintedHex(color, { alpha: false }), n)
            }}
          />
        </div>
      ) : (
        <small className="hint">
          CSS color. Pick a color to replace this expression.
        </small>
      )}
    </>
  )
}

export function GradientEditor({
  value,
  commit,
  colors,
  baseColor,
}: Preview & { value: string; commit: (value: string) => void }) {
  const [selected, select] = useState(0)
  const [invalid, setInvalid] = useState(false)
  const list = parseLayers(value)
  const index = Math.min(selected, list.length - 1)
  const layer = list[index]
  const preview = { colors, baseColor }
  function save(next: typeof list, target = index) {
    setInvalid(false)
    const css = encodeLayers(next)
    if (css !== value) commit(css)
    select(Math.max(target, 0))
  }
  function edit(next: Gradient) {
    // A single var() defers CSS grammar checks until computed-value time.
    // Check the geometry independently so a typo never blanks a tokenized layer.
    const geometry = stripVarForValidation(next)
    if (!cssSupportsProperty("background-image", geometry)) {
      setInvalid(true)
      return
    }
    save(list.with(index, next))
  }
  function move(to: number) {
    save(list.toSpliced(index, 1).toSpliced(to, 0, layer), to)
  }
  return (
    <div className="gradient-editor">
      <div className="grad-row">
        <b>Gradient layers</b>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Move gradient up"
          aria-label="Move gradient up"
          disabled={index <= 0}
          onClick={() => move(index - 1)}
        >
          <ArrowUp />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Move gradient down"
          aria-label="Move gradient down"
          disabled={index === list.length - 1}
          onClick={() => move(index + 1)}
        >
          <ArrowDown />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Duplicate gradient"
          aria-label="Duplicate gradient"
          disabled={!layer}
          onClick={() => save(list.toSpliced(index + 1, 0, layer), index + 1)}
        >
          <Copy />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Remove gradient"
          aria-label="Remove gradient"
          disabled={!layer}
          onClick={() =>
            save(list.toSpliced(index, 1), Math.min(index, list.length - 2))
          }
        >
          <Trash2 />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          title="Add gradient"
          aria-label="Add gradient"
          onClick={() => save([makeGradient(), ...list], 0)}
        >
          <Plus />
        </Button>
      </div>
      {layer ? (
        <>
          <div
            className="grad-composite"
            style={swatch(preview, value)}
            aria-label="Combined gradient"
          />
          <ToggleGroup
            orientation="vertical"
            size="sm"
            className="grad-stack"
            aria-label="Gradient layers"
            value={[String(index)]}
            onValueChange={([next]) => {
              if (next) {
                setInvalid(false)
                select(Number(next))
              }
            }}
          >
            {list.map((item, j) => (
              <ToggleGroupItem
                key={j}
                value={String(j)}
                className="grad-layer"
                aria-label={"Select gradient " + (j + 1)}
              >
                <span>{j + 1}</span>
                <i style={swatch(preview, layerCss(item))} />
                {types[item.kind]}
                <span>
                  {item.kind === "raw"
                    ? ""
                    : item.kind === "linear"
                      ? (item.angle || "180deg").replace("deg", "°")
                      : item.stops.length + " stops"}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {layer.kind === "raw" ? (
            <small className="hint">
              Edit this layer in Advanced · Raw CSS. Other layers stay editable.
            </small>
          ) : (
            <div className="grad-details" key={index}>
              <Geometry g={layer} edit={edit} />
              {invalid && (
                <small role="alert" className="hint">
                  Invalid gradient. Check the dimensions and stop units. The
                  last valid value is still active.
                </small>
              )}
              <Stops g={layer} edit={edit} preview={preview} />
            </div>
          )}
        </>
      ) : (
        <small className="hint">
          Add a gradient with + to layer it over the fill.
        </small>
      )}
    </div>
  )
}
