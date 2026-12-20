import { useId, useLayoutEffect, useRef, useState } from "react"
import { CalendarDays, Check, Plus, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import {
  Field,
  FieldLabel,
  FieldError,
  FieldDescription,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
  SelectGroup,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { Specimen } from "./Backdrops"
import { Sample } from "./Sample"

const fieldSizes = ["sm", "default"] as const
const levels = ["Viewer", "Editor", "Owner"]
function RoleChoice({ size }: { size: (typeof fieldSizes)[number] }) {
  return (
    <Select
      defaultValue="Editor"
      items={levels.map((value) => ({ value, label: value }))}
    >
      <SelectTrigger aria-label={"Role " + size} size={size}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent data-demo alignItemWithTrigger={false}>
        <SelectGroup>
          {levels.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function RoleNative({ size }: { size: (typeof fieldSizes)[number] }) {
  return (
    <NativeSelect
      aria-label={"Native role " + size}
      defaultValue="Editor"
      size={size}
    >
      {levels.map((option) => (
        <NativeSelectOption key={option} value={option}>
          {option}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}

function SearchGroup() {
  const [query, update] = useState("Design")
  return (
    <InputGroup>
      <InputGroupInput
        aria-label="Search projects"
        value={query}
        placeholder="Search projects"
        onChange={(e) => update(e.target.value)}
      />
      <InputGroupAddon align="inline-start">
        <Search />
      </InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label="Clear projects"
          disabled={!query}
          onClick={() => update("")}
        >
          <X />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

const groupSizes = ["xs", "sm", "icon-xs", "icon-sm"] as const
function InlineAction({ size }: { size: (typeof groupSizes)[number] }) {
  const [added, setAdded] = useState(false)
  const Icon = added ? Check : Plus
  return (
    <InputGroupButton
      size={size}
      variant="outline"
      aria-label={"Group action " + size}
      onClick={() => setAdded(!added)}
    >
      {size.startsWith("icon") ? <Icon /> : added ? "Added" : "Add"}
    </InputGroupButton>
  )
}

function Notes() {
  const [note, setNote] = useState("")
  return (
    <InputGroup>
      <InputGroupTextarea
        aria-label="Notes"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={120}
        rows={2}
        placeholder="Notes…"
      />
      <InputGroupAddon align="block-end">
        <InputGroupText>{note.length}/120</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  )
}

function LabeledField() {
  const id = useId()
  const [value, setValue] = useState("ds")
  const invalid = value.trim().length < 3
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>Project key</FieldLabel>
      <Input
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={invalid}
        aria-describedby={id + "-description"}
      />
      {invalid ? (
        <FieldError id={id + "-description"}>
          Use at least three characters.
        </FieldError>
      ) : (
        <FieldDescription id={id + "-description"}>
          Shown next to the project name.
        </FieldDescription>
      )}
    </Field>
  )
}

const teams = [
  "Design",
  "Engineering",
  "Marketing",
  "Operations",
  "Product",
  "Research",
]
function Teams() {
  return (
    <Combobox items={teams}>
      <ComboboxInput
        aria-label="Find team"
        placeholder="Find team…"
        autoComplete="off"
        showClear
      />
      <ComboboxContent data-demo>
        <ComboboxEmpty>No teams found</ComboboxEmpty>
        <ComboboxList>
          {(team: string) => (
            <ComboboxItem key={team} value={team}>
              {team}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function DateExample() {
  const [date, setDate] = useState<Date | undefined>()
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <CalendarDays data-icon="inline-start" />
        {date
          ? date.toLocaleDateString("en-GB", { dateStyle: "medium" })
          : "Pick date"}
      </PopoverTrigger>
      <PopoverContent data-demo className="w-auto">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(d) => {
            setDate(d)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function Checks() {
  const id = useId()
  return (
    <div className="flex flex-wrap gap-6">
      {["Design", "Code", "Docs"].map((item, i) => (
        <div key={item} className="flex items-center gap-2">
          <Checkbox id={id + i} disabled={i === 2} defaultChecked={i === 0} />
          <Label htmlFor={id + i}>{item}</Label>
        </div>
      ))}
    </div>
  )
}
function Radios() {
  const id = useId()
  return (
    <RadioGroup
      className="flex flex-wrap gap-6"
      defaultValue="Public"
      aria-label="Access"
    >
      {["Public", "Private", "Team"].map((item, i) => (
        <div key={item} className="flex items-center gap-2">
          <RadioGroupItem id={id + i} value={item} disabled={i === 2} />
          <Label htmlFor={id + i}>{item}</Label>
        </div>
      ))}
    </RadioGroup>
  )
}
function Range({ two = false }: { two?: boolean }) {
  const [values, set] = useState(two ? [20, 80] : [65])
  const row = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  // The edge-aligned range measures its thumb on mount. Re-measure this
  // specimen only when a live theme edit changes that width. Keep its values.
  useLayoutEffect(() => {
    const thumb = row.current?.querySelector('[data-slot="slider-thumb"]')
    if (!thumb) return
    const initial = thumb.getBoundingClientRect().width
    const observer = new ResizeObserver(() => {
      const current = thumb.getBoundingClientRect().width
      if (current && current !== initial) setWidth(current)
    })
    observer.observe(thumb)
    return () => observer.disconnect()
  }, [width])
  return (
    <div ref={row} className="flex w-full items-center gap-4 py-2">
      <Slider
        key={width}
        aria-label={two ? "Range" : "Value"}
        value={values}
        onValueChange={(v) => set(Array.isArray(v) ? v : [v])}
      />
      <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {values.join("–")}
      </span>
    </div>
  )
}

export const fields: Specimen[] = [
  {
    name: "Input",
    note: "One size",
    keywords: "text email invalid disabled",
    content: (
      <div className="primitive-fluid">
        <Sample label="rest">
          <Input placeholder="Your name" aria-label="Your name" />
        </Sample>
        <Sample label="invalid">
          <Input
            aria-invalid
            defaultValue="Your name"
            aria-label="Invalid name"
          />
        </Sample>
        <Sample label="disabled">
          <Input disabled placeholder="Your name" aria-label="Disabled name" />
        </Sample>
      </div>
    ),
  },
  {
    name: "Input group",
    keywords: "InputGroupAddon inline-start inline-end search",
    content: (
      <div className="primitive-fluid">
        <SearchGroup />
        <InputGroup>
          <InputGroupInput placeholder="studio" aria-label="Site name" />
          <InputGroupAddon align="inline-end">
            <InputGroupText>.design</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      </div>
    ),
  },
  {
    name: "Input group button",
    note: "xs is the default",
    keywords: "InputGroupButton icon-xs icon-sm sm",
    content: (
      <div className="primitive-four" data-themattic="local">
        {groupSizes.map((size) => (
          <Sample label={size} key={size}>
            <InlineAction size={size} />
          </Sample>
        ))}
      </div>
    ),
  },
  {
    name: "Select",
    keywords: "SelectTrigger sm default",
    content: fieldSizes.map((size) => (
      <Sample label={size} key={size}>
        <RoleChoice size={size} />
      </Sample>
    )),
  },
  {
    name: "Native select",
    keywords: "NativeSelect sm default",
    content: fieldSizes.map((size) => (
      <Sample label={size} key={size}>
        <RoleNative size={size} />
      </Sample>
    )),
  },
  {
    name: "Combobox",
    keywords: "filter search",
    content: (
      <div className="w-64 max-w-full">
        <Teams />
      </div>
    ),
  },
  {
    name: "Textarea",
    keywords: "notes InputGroupTextarea block-end",
    content: (
      <div className="primitive-fluid">
        <Textarea
          aria-label="Description"
          rows={2}
          placeholder="Description…"
        />
        <Notes />
      </div>
    ),
  },
  {
    name: "Field & label",
    keywords: "FieldLabel FieldError FieldDescription validation",
    content: (
      <div className="w-72 max-w-full">
        <LabeledField />
      </div>
    ),
  },
  {
    name: "Input OTP",
    keywords: "inputotp pin code",
    content: (
      <InputOTP
        aria-label="Sample code"
        maxLength={4}
        defaultValue="42"
        autoComplete="off"
      >
        <InputOTPGroup>
          {[0, 1, 2, 3].map((i) => (
            <InputOTPSlot index={i} key={i} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    ),
  },
  {
    name: "Calendar",
    note: "Date picker",
    keywords: "popover",
    content: <DateExample />,
  },
]

export const choices: Specimen[] = [
  {
    name: "Switch",
    keywords: "sm default disabled",
    content: (
      <>
        {fieldSizes.map((size) => (
          <Sample key={size} label={size}>
            <Switch size={size} aria-label={"Switch " + size} defaultChecked />
          </Sample>
        ))}
        <Sample label="off">
          <Switch aria-label="Example switch" />
        </Sample>
        <Sample label="disabled">
          <Switch disabled aria-label="Disabled switch" />
        </Sample>
      </>
    ),
  },
  { name: "Checkbox", keywords: "checked disabled label", content: <Checks /> },
  {
    name: "Radio group",
    keywords: "RadioGroup RadioGroupItem disabled label",
    content: <Radios />,
  },
  {
    name: "Slider",
    keywords: "range thumb",
    content: (
      <div className="primitive-fluid">
        <Range />
        <Range two />
      </div>
    ),
  },
]
