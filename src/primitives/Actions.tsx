import { useState } from "react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  Bold,
  Check,
  Minus,
  Plus,
  Star,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { sizes, type ControlSize } from "@themattic/theme"
import type { Specimen } from "./Backdrops"
import { Sample } from "./Sample"

const icons = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const
const variants = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const
type Variant = (typeof variants)[number]
const switches = ["sm", "default", "lg"] as const

function Zoom() {
  const [level, setLevel] = useState(100)
  return (
    <ButtonGroup aria-label="Zoom level">
      <Button
        size="icon-sm"
        variant="outline"
        aria-label="Zoom out"
        disabled={level <= 25}
        onClick={() => setLevel((n) => n - 25)}
      >
        <Minus />
      </Button>
      <ButtonGroupText className="min-w-16 justify-center tabular-nums">
        {level}%
      </ButtonGroupText>
      <Button
        size="icon-sm"
        variant="outline"
        aria-label="Zoom in"
        disabled={level >= 200}
        onClick={() => setLevel((n) => n + 25)}
      >
        <Plus />
      </Button>
    </ButtonGroup>
  )
}

function TextTools() {
  const [active, set] = useState(false)
  return (
    <ButtonGroup aria-label="Text tools">
      <Button variant="outline" size="sm" onClick={() => set((v) => !v)}>
        {active ? (
          <Check data-icon="inline-start" />
        ) : (
          <Star data-icon="inline-start" />
        )}
        {active ? "Saved" : "Save"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={!active}
        onClick={() => set(false)}
      >
        Clear
      </Button>
    </ButtonGroup>
  )
}

function Alignment({
  size,
  outline = true,
}: {
  size: (typeof switches)[number]
  outline?: boolean
}) {
  return (
    <ToggleGroup
      aria-label={"Text alignment " + size + (outline ? " outline" : "")}
      size={size}
      variant={outline ? "outline" : "default"}
      defaultValue={["left"]}
      spacing={0}
    >
      {(
        [
          ["left", AlignLeft],
          ["center", AlignCenter],
          ["right", AlignRight],
        ] as const
      ).map(([v, Icon]) => (
        <ToggleGroupItem key={v} value={v} aria-label={"Align " + v}>
          <Icon />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function Variants({
  variant,
  choose,
}: {
  variant: Variant
  choose: (v: Variant) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {variants.map((v) => (
        <Button
          key={v}
          variant={v}
          aria-current={variant === v ? "true" : undefined}
          onClick={() => choose(v)}
        >
          {v[0].toUpperCase() + v.slice(1)}
        </Button>
      ))}
    </div>
  )
}

export function useActions(
  chooseSize: (size: ControlSize) => void
): Specimen[] {
  const [variant, choose] = useState<Variant>("default")
  return [
    {
      name: "Button",
      note: "Select a size to edit it",
      keywords: "action primary xs sm default lg",
      content: (
        <div className="primitive-four">
          {sizes.map((s) => (
            <Sample label={s} key={s}>
              <Button
                size={s}
                variant={variant}
                aria-label={"Edit " + s + " button"}
                onClick={() => chooseSize(s)}
              >
                Button
              </Button>
            </Sample>
          ))}
        </div>
      ),
    },
    {
      name: "Icon button",
      keywords: "square icon-xs icon-sm icon icon-lg",
      content: (
        <div className="primitive-four">
          {icons.map((s, i) => (
            <Sample label={s} key={s}>
              <Button
                size={s}
                variant={variant}
                aria-label={"Edit " + s + " button"}
                onClick={() => chooseSize(sizes[i])}
              >
                <Plus />
              </Button>
            </Sample>
          ))}
        </div>
      ),
    },
    {
      name: "Button variants",
      keywords: variants.join(" "),
      note: "Shown above · " + variant,
      content: <Variants variant={variant} choose={choose} />,
    },
    {
      name: "Button states",
      keywords: "icons disabled leading trailing",
      content: (
        <>
          <Button disabled>Disabled</Button>
          <Button disabled variant="outline">
            Disabled
          </Button>
          <TextButton />
        </>
      ),
    },
    {
      name: "Button group",
      keywords: "ButtonGroup zoom segmented",
      note: "Sized by its buttons",
      content: (
        <>
          <Zoom />
          <TextTools />
        </>
      ),
    },
    {
      name: "Toggle",
      keywords: "pressed sm default lg outline",
      content: (
        <>
          {switches.map((size) => (
            <Sample key={size} label={size}>
              <Toggle variant="outline" size={size} aria-label={"Bold " + size}>
                <Bold />
              </Toggle>
            </Sample>
          ))}
          <Toggle aria-label="Emphasize text" defaultPressed>
            <Bold data-icon="inline-start" /> Bold
          </Toggle>
          <Toggle aria-label="Disabled toggle" disabled>
            <Bold />
          </Toggle>
        </>
      ),
    },
    {
      name: "Toggle group",
      keywords: "ToggleGroup sm default lg alignment outline",
      content: (
        <>
          {switches.map((size) => (
            <Sample key={size} label={size}>
              <Alignment size={size} />
            </Sample>
          ))}
          <Alignment size="default" outline={false} />
        </>
      ),
    },
  ]
}

function TextButton() {
  const [done, set] = useState(false)
  return (
    <Button variant="secondary" onClick={() => set(!done)}>
      {done ? "Done" : "Continue"}
      {done ? (
        <Check data-icon="inline-end" />
      ) : (
        <ArrowRight data-icon="inline-end" />
      )}
    </Button>
  )
}
