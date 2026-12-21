import { Suspense, useMemo, useState } from "react"
import { Copy, Scan } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Empty, EmptyDescription } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  paintTargetByKey,
  paintTargets,
  presetToken,
  resolvePaint,
  swatch,
  type Mode,
  type PaintTarget,
  type Tokens,
} from "@themattic/theme"
import { Picker } from "@/components/Picker"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import { LazyChunkFallback } from "../shell/LazyChunkFallback"
import type { PaintSelectionSpec } from "./componentFamilies"
import {
  finishes,
  paintFamilies,
  previewFill,
  resolvePaintState,
  targetName,
  targetScope,
} from "./materialPaintModel"
import { RawCssDisclosure } from "./RawCssDisclosure"
import type { InspectorHelpers } from "./types"
import "./material-paint.css"

const gradientEditorLazy = createRetryableLazy(() =>
  import("./GradientEditor").then((m) => ({ default: m.GradientEditor }))
)
const GradientEditor = gradientEditorLazy.Component

type Props = {
  helpers: InspectorHelpers
  target: PaintTarget
  choose?: (target: PaintTarget) => void
  selection: PaintSelectionSpec
  labelOverrides?: Record<string, string>
}

function CopyTargets({
  target,
  mode,
  tokens,
  value,
  write,
}: {
  target: PaintTarget
  mode: Mode
  tokens: Tokens
  value: string
  write: InspectorHelpers["write"]
}) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const filter = query.trim().toLowerCase()
  const matches = useMemo(
    () =>
      paintTargets.filter(
        (t) =>
          t.key !== target.key &&
          [paintTargetByKey.get(t.family)?.label, targetName(t), "--" + t.key]
            .join(" ")
            .toLowerCase()
            .includes(filter)
      ),
    [filter, target.key]
  )
  const count = selected.length
  return (
    <>
      <DialogHeader>
        <DialogTitle>Copy gradient</DialogTitle>
        <div className="copy-source">
          <span
            aria-hidden="true"
            style={swatch(
              { colors: tokens, baseColor: previewFill(target, tokens) },
              value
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
          const name = targetName(t)
          const checked = selected.includes(t.key)
          const scope = targetScope(t)
          const preview = checked ? value : resolvePaint(t, tokens).value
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
                    on ? [...keys, t.key] : keys.filter((k) => k !== t.key)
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
                    preview
                  )}
                />
              )}
            </Label>
          )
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
  )
}

export function MaterialPaint({
  helpers,
  target,
  choose,
  selection,
  labelOverrides,
}: Props) {
  const { actual: tokens, base, mode, edit, write, reset } = helpers
  const { key, family } = target
  const component = target.state ? target.parent : key
  const preset = presetToken(base, mode, key)
  const hasPreset = Boolean(preset && preset !== "initial")
  const exactList = useMemo(
    () =>
      selection.kind === "targets"
        ? selection.targets
            .map((k) => paintTargetByKey.get(k))
            .filter((t): t is PaintTarget => Boolean(t))
        : undefined,
    [selection]
  )
  const families = useMemo(
    () =>
      selection.kind === "families"
        ? paintFamilies.filter((f) => selection.families.includes(f.key))
        : [],
    [selection]
  )
  const group = useMemo(
    () =>
      exactList
        ? []
        : paintTargets.filter((t) => t.family === family && !t.state),
    [exactList, family]
  )
  const states = useMemo(
    () =>
      exactList
        ? []
        : paintTargets.filter((t) => t.parent === component && t.state),
    [exactList, component]
  )
  const { source, value, own, inherited, lighting, description } =
    resolvePaintState(target, tokens, preset)
  const commit = (v: string) => edit(key, v)
  const select = (k: string) => {
    const next = paintTargetByKey.get(k)
    if (next) choose?.(next)
  }
  const overrides = useMemo(
    () =>
      paintTargets
        .filter((t) => t.parent === key && tokens[t.key])
        .map((t) => t.label),
    [key, tokens]
  )

  const showExactPicker = Boolean(exactList && exactList.length > 1)
  const showFamilyPicker = !exactList && families.length > 1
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
  )

  return (
    <div className="material-paint">
      <div className="paint-toolbar">
        {showExactPicker && exactList ? (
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
        {reset(key)}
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
            onClick={() => commit(hasPreset ? "initial" : "")}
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
      <LazyErrorBoundary
        resetKey={key}
        onError={() => {
          gradientEditorLazy.reset()
        }}
        onRetry={() => {
          gradientEditorLazy.reset()
        }}
        fallback={({ retry }) => (
          <LazyChunkFallback label="gradient editor" onRetry={retry} />
        )}
      >
        <Suspense
          fallback={<small className="hint">Loading gradient editor…</small>}
        >
          <GradientEditor
            key={key}
            value={value}
            colors={tokens}
            baseColor={previewFill(target, tokens)}
            commit={commit}
          />
        </Suspense>
      </LazyErrorBoundary>
      <RawCssDisclosure
        className="paint-code"
        meta={<code className="raw-css-meta">--{key}</code>}
        id={key}
        ariaLabel={"CSS image --" + key}
        placeholder={
          inherited && tokens[source.key]
            ? "Inherited from " + source.label
            : "none"
        }
        value={own || ""}
        resetKey={JSON.stringify([key, own])}
        onCommit={(text) => edit(key, text, { silent: true })}
      />
    </div>
  )
}
