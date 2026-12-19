import { Label } from "@/components/ui/label"
import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import { Popover as BasePopover } from "@base-ui/react/popover"
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip"
import { ArrowLeftRight, ChevronDown, RotateCcw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { TooltipContent } from "@/components/ui/tooltip"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Toggle } from "@/components/ui/toggle"
import { Picker } from "@/Picker"
import { PopoverContent, PopoverTitle } from "@/components/ui/popover"
import { colorKeys, colorPairs, foregroundOf, titleOf } from "@themattic/theme"

export type Specimen = {
  name: string
  keywords?: string
  note?: string
  content: ReactNode
}

type Pair = { bg: string; fg: string; contextual: boolean }
const pair = (bg: string, contextual = true): Pair => ({
  bg,
  fg: foregroundOf(bg),
  contextual,
})
const flip = ({ bg, fg, contextual }: Pair) => ({ bg: fg, fg: bg, contextual })
const base = pair("background")
const quick = [
  "background",
  "card",
  "primary",
  "secondary",
  "accent",
  "muted",
  "destructive",
  "popover",
]
const pairs = [...quick, ...colorPairs.filter((k) => !quick.includes(k))]
function paint({ bg, fg }: Pair) {
  return { backgroundColor: "var(--" + bg + ")", color: "var(--" + fg + ")" }
}
function context({ bg, contextual }: Pair) {
  if (!contextual) return "page"
  if (bg === "background") return "page"
  if (bg === "card" || bg === "sidebar") return bg
  if (bg === "popover") return "menu"
  if (bg === "accent") return "selected"
  return "custom"
}
function nameOf({ bg, fg }: Pair) {
  if (
    (pairs.includes(bg) && foregroundOf(bg) === fg) ||
    (pairs.includes(fg) && foregroundOf(fg) === bg)
  )
    return titleOf(bg)
  return "Custom"
}
const root = "All primitives"
type Settings = {
  values: Record<string, Pair>
  reset: () => void
  set: (scope: string, pair?: Pair) => void
  handle: BasePopover.Handle<string>
  hint: BaseTooltip.Handle<Pair>
}
const Backgrounds = createContext<Settings | null>(null)
const Row = createContext("")

function useBackdrops(): Settings {
  const ctx = useContext(Backgrounds)
  if (!ctx) {
    throw new Error("useBackdrops must be used within <Backdrops>")
  }
  return ctx
}

function useColors(scope: string) {
  const { values, set, handle } = useBackdrops()
  const owner = scope.split("/")[0]
  const colors = values[scope] ?? values[owner] ?? values[root] ?? base
  return {
    handle,
    colors,
    isSet: !!values[scope],
    change: (value?: Pair) => set(scope, value),
  }
}
function Swatch({ colors }: { colors: Pair }) {
  return (
    <span aria-hidden className="primitive-swatch" style={paint(colors)}>
      Aa
    </span>
  )
}
function ColorChip({ token }: { token: string }) {
  return (
    <span
      aria-hidden
      className="primitive-color-chip"
      style={{ backgroundColor: "var(--" + token + ")" }}
    />
  )
}
function ColorHint({
  colors,
  children,
}: {
  colors: Pair
  children: ReactElement
}) {
  const { hint } = useBackdrops()
  return (
    <BaseTooltip.Trigger
      handle={hint}
      payload={colors}
      aria-description={`Background --${colors.bg}. Text --${colors.fg}.`}
      delay={150}
      render={children}
    />
  )
}
function Selector({
  scope,
  children,
  className,
}: {
  scope: string
  children: ReactNode
  className: string
}) {
  const { handle, colors, isSet } = useColors(scope)
  const name = scope.replace("/", " ")
  return (
    <ColorHint colors={colors}>
      <BasePopover.Trigger
        handle={handle}
        payload={scope}
        data-themattic="local"
        data-pinned={(isSet && scope !== root) || undefined}
        aria-label={"Background for " + name}
        className={className}
      >
        {children}
        <ChevronDown aria-hidden />
      </BasePopover.Trigger>
    </ColorHint>
  )
}
function Token({
  name,
  value,
  onChange,
}: {
  name: string
  value: string
  onChange: (key: string) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={id} className="gap-1.5 text-xs">
        <ColorChip token={value} />
        {name}
      </Label>
      <Picker
        id={id}
        label={name + " token"}
        value={value}
        items={colorKeys.map((key) => ({
          value: key,
          label: key,
          icon: <ColorChip token={key} />,
        }))}
        className="max-w-[190px] min-w-0 flex-1"
        onChange={onChange}
      />
    </div>
  )
}
function Palette({ scope }: { scope: string }) {
  const { colors, change, isSet, handle } = useColors(scope)
  const contextId = useId()
  const inherited =
    scope === root
      ? "Restore defaults"
      : scope.includes("/")
        ? "Use row colors"
        : "Use page colors"
  return (
    <>
      <div className="flex items-center justify-between gap-1">
        <PopoverTitle className="truncate">
          {scope.replace("/", " · ")}
        </PopoverTitle>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Close backdrop picker"
          onClick={() => handle.close()}
        >
          <X />
        </Button>
      </div>
      <div className="primitive-context-switch flex items-center justify-between gap-2">
        <Label htmlFor={contextId} className="text-xs">
          Adapt controls to background
        </Label>
        <Switch
          id={contextId}
          size="sm"
          checked={colors.contextual}
          aria-description="When off, controls use the page palette."
          onCheckedChange={(contextual) => change({ ...colors, contextual })}
        />
      </div>
      <div role="group" aria-label="Theme pairs" className="primitive-pairs">
        {pairs.map((bg) => (
          <Toggle
            key={bg}
            size="sm"
            aria-label={"Use " + titleOf(bg) + " pair"}
            pressed={colors.bg === bg && colors.fg === foregroundOf(bg)}
            onPressedChange={() => {
              change(pair(bg, colors.contextual))
              if (window.matchMedia("(max-width: 700px)").matches)
                handle.close()
            }}
          >
            <Swatch colors={pair(bg)} />
            {titleOf(bg)}
          </Toggle>
        ))}
      </div>
      <div className="grid gap-2 border-t pt-2">
        <Token
          name="Background"
          value={colors.bg}
          onChange={(bg) => change({ ...colors, bg })}
        />
        <Token
          name="Text"
          value={colors.fg}
          onChange={(fg) => change({ ...colors, fg })}
        />
      </div>
      <div className="flex items-center justify-between gap-1">
        <Button
          size="sm"
          variant="ghost"
          disabled={!isSet}
          onClick={() => change()}
        >
          <RotateCcw data-icon="inline-start" />
          {inherited}
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label="Swap this pair"
          onClick={() => change(flip(colors))}
        >
          <ArrowLeftRight data-icon="inline-start" />
          Swap
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Text color applies only where a component inherits it.
      </p>
    </>
  )
}

export function Backdrops({ children }: { children: ReactNode }) {
  const [handle] = useState(() => BasePopover.createHandle<string>())
  const [hint] = useState(() => BaseTooltip.createHandle<Pair>())
  const [values, update] = useState<Record<string, Pair>>({})
  function set(scope: string, color?: Pair) {
    update((previous) => {
      const next = { ...previous }
      if (color) next[scope] = color
      else delete next[scope]
      return next
    })
  }
  return (
    <Backgrounds.Provider
      value={{ values, handle, hint, set, reset: () => update({}) }}
    >
      {children}
      <BaseTooltip.Root handle={hint}>
        {({ payload }) => (
          <TooltipContent data-demo data-themattic="local">
            {payload && (
              <span className="primitive-color-hint">
                <span>
                  <ColorChip token={payload.bg} />
                  Background
                </span>
                <code>--{payload.bg}</code>
                <span>
                  <ColorChip token={payload.fg} />
                  Text
                </span>
                <code>--{payload.fg}</code>
              </span>
            )}
          </TooltipContent>
        )}
      </BaseTooltip.Root>
      <BasePopover.Root handle={handle}>
        {({ payload }) => (
          <PopoverContent
            data-demo
            data-themattic="local"
            // The editor may already have focus outside the preview iframe.
            finalFocus={() => document.hasFocus()}
            aria-label="Preview colors"
            className="primitive-color-menu"
            align={payload === root ? "start" : "end"}
          >
            {payload && <Palette scope={payload} />}
          </PopoverContent>
        )}
      </BasePopover.Root>
    </Backgrounds.Provider>
  )
}
export function BackdropBar() {
  const { values, reset } = useBackdrops()
  const { colors, change } = useColors(root)
  const overrides = Object.keys(values).filter((k) => k !== root)

  return (
    <div className="primitive-canvas" role="group" aria-label="Page backdrop">
      <span className="primitive-canvas-title">Backdrop</span>
      <Selector className="primitive-global" scope={root}>
        <Swatch colors={colors} />
        <span>{nameOf(colors)}</span>
      </Selector>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Swap page colors"
        title="Swap background and text colors"
        onClick={() => change(flip(colors))}
      >
        <ArrowLeftRight />
      </Button>
      <ToggleGroup
        className="primitive-quick"
        aria-label="Quick backdrops"
        value={
          quick.includes(colors.bg) && colors.fg === foregroundOf(colors.bg)
            ? [colors.bg]
            : []
        }
        onValueChange={([bg]) => {
          if (bg) change(pair(bg, colors.contextual))
        }}
      >
        {quick.map((bg) => (
          <ColorHint key={bg} colors={pair(bg)}>
            <ToggleGroupItem
              value={bg}
              aria-label={"Preview on " + titleOf(bg)}
            >
              <Swatch colors={pair(bg)} />
            </ToggleGroupItem>
          </ColorHint>
        ))}
      </ToggleGroup>
      <Button
        size="sm"
        className="ms-auto"
        variant="ghost"
        disabled={Object.keys(values).length === 0}
        title="Reset all preview colors"
        aria-label="Reset all preview colors"
        onClick={reset}
      >
        <RotateCcw data-icon="inline-start" /> Reset
        {overrides.length > 0 && " (" + overrides.length + ")"}
      </Button>
    </div>
  )
}
export function SpecimenRow({ name, content, note }: Specimen) {
  const { colors, isSet } = useColors(name)
  const surface = context(colors)
  return (
    <Row.Provider value={name}>
      <div
        role="group"
        aria-label={name}
        data-specimen={name}
        className="primitive-row"
      >
        <div className="primitive-name">
          <div>
            <h4>{name}</h4>
            {note && <p>{note}</p>}
            {isSet && <p>{nameOf(colors)}</p>}
          </div>
          <Selector scope={name} className="primitive-target">
            <Swatch colors={colors} />
          </Selector>
        </div>
        <div
          className="primitive-examples"
          style={paint(colors)}
          data-surface-context={surface === "card" ? "card" : undefined}
          data-tm-surface={surface}
          data-tm-backdrop={surface === "custom" ? colors.bg : undefined}
        >
          {content}
        </div>
      </div>
    </Row.Provider>
  )
}

export function SampleFrame({
  label,
  children,
  caption,
}: {
  label: string
  children: ReactNode
  caption: ReactNode
}) {
  const key = useContext(Row) + "/" + label
  const { colors, isSet } = useColors(key)
  const surface = isSet ? context(colors) : undefined
  return (
    <figure
      className="primitive-sample"
      data-example={label}
      data-custom-pair={nameOf(colors) === "Custom" || undefined}
      data-own-colors={isSet || undefined}
      style={isSet ? paint(colors) : undefined}
      data-surface-context={
        isSet ? (surface === "card" ? "card" : "page") : undefined
      }
      data-tm-surface={surface}
      data-tm-backdrop={surface === "custom" ? colors.bg : undefined}
    >
      {children}
      <figcaption>
        <Selector className="primitive-caption" scope={key}>
          {caption}
        </Selector>
      </figcaption>
    </figure>
  )
}
