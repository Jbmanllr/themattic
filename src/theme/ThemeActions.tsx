import { useId, useState } from "react"
import {
  Braces,
  Copy,
  Download,
  FileCode,
  Heart,
  RefreshCw,
  Redo,
  Undo,
} from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { formats, presets, type Format } from "./model"
import { importCss, themeCss } from "./css"
import { ThemeInstallation } from "./ThemeInstallation"
import { copyText } from "./clipboard"
import type { EditorProps } from "./useThemeEditor"

const nameSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Enter a theme name.")
    .max(60, "Use at most 60 characters.")
    .refine(
      (label) =>
        !presets.some((p) => p.label.toLowerCase() === label.toLowerCase()),
      "Choose a name different from a built-in theme."
    ),
})
const cssSchema = z.object({
  css: z.string().trim().min(1, "Paste a stylesheet or choose a CSS file."),
})
type FormProps = EditorProps & { close: () => void }

function Save({ editor, close }: FormProps) {
  const id = useId()
  const form = useForm({
    resolver: zodResolver(nameSchema),
    defaultValues: {
      label: editor.saved.some((p) => p.label === editor.label)
        ? editor.label
        : "",
    },
  })
  const label = useWatch({ name: "label", control: form.control }).trim()
  const updating = editor.saved.some((p) => p.label === label)
  return (
    <>
      <DialogHeader className="pe-8">
        <DialogTitle>Save theme</DialogTitle>
        <DialogDescription>
          Save both modes in this browser. You’ll find them in the theme menu.
        </DialogDescription>
      </DialogHeader>
      <form
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit(({ label }) => {
          try {
            editor.save(label)
            toast.success("Theme saved")
            close()
          } catch {
            form.setError("label", {
              message:
                "Browser storage is unavailable or full. Download your CSS instead.",
            })
          }
        })}
      >
        <FieldGroup>
          <Controller
            name="label"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={id}>Theme name</FieldLabel>
                <Input
                  {...field}
                  id={id}
                  aria-invalid={fieldState.invalid}
                  placeholder="My theme"
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldGroup>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancel
          </DialogClose>
          <Button type="submit">
            {updating ? "Update saved theme" : "Save theme"}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

function Import({ editor, close }: FormProps) {
  const id = useId()
  const form = useForm({
    resolver: zodResolver(cssSchema),
    defaultValues: { css: "" },
  })
  return (
    <>
      <DialogHeader className="pe-8">
        <DialogTitle>Import CSS</DialogTitle>
        <DialogDescription>
          Paste shadcn variables from :root and .dark blocks. Missing values
          keep their current settings.
        </DialogDescription>
      </DialogHeader>
      <form
        className="flex min-w-0 flex-col gap-5"
        onSubmit={form.handleSubmit(({ css }) => {
          try {
            editor.importTheme(importCss(css, editor.theme, editor.independent))
            toast.success("Theme imported")
            close()
          } catch (error) {
            form.setError(
              "css",
              {
                message:
                  error instanceof Error
                    ? error.message
                    : "Unable to read the theme.",
              },
              { shouldFocus: true }
            )
          }
        })}
      >
        <FieldGroup className="gap-3">
          <Field>
            <FieldLabel htmlFor={id + "-file"}>CSS file</FieldLabel>
            <Input
              id={id + "-file"}
              type="file"
              accept=".css,text/css"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                try {
                  form.setValue("css", await file.text(), {
                    shouldValidate: true,
                  })
                } catch {
                  form.setError("css", {
                    message: "This file could not be read.",
                  })
                }
              }}
            />
          </Field>
          <Controller
            name="css"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={id}>Theme CSS</FieldLabel>
                <Textarea
                  {...field}
                  id={id}
                  aria-invalid={fieldState.invalid}
                  spellCheck={false}
                  className="max-h-[34dvh] min-h-[min(11rem,25dvh)] font-mono md:text-xs"
                  placeholder={":root {\n  --primary: oklch(0.55 0.22 263);\n}"}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldGroup>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancel
          </DialogClose>
          <Button type="submit">Import theme</Button>
        </DialogFooter>
      </form>
    </>
  )
}

function Code({ editor }: EditorProps) {
  const [format, setFormat] = useState<Format>("OKLCH")
  const css = themeCss(editor.theme, format)
  function download() {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob([css], { type: "text/css" }))
    link.download = "theme.css"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <DialogHeader className="pe-8">
        <DialogTitle>Theme code</DialogTitle>
        <DialogDescription>
          <ThemeInstallation />
        </DialogDescription>
      </DialogHeader>
      <Select
        items={formats.map((value) => ({ value, label: value }))}
        value={format}
        onValueChange={(v) => {
          if (v) setFormat(v)
        }}
      >
        <SelectTrigger aria-label="Color format">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {formats.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Textarea
        className="max-h-[30dvh] resize-none font-mono text-xs leading-relaxed sm:max-h-[50dvh] md:text-xs"
        aria-label="Generated CSS"
        value={css}
        spellCheck={false}
        readOnly
      />
      <DialogFooter>
        <Button variant="outline" onClick={download}>
          <Download data-icon="inline-start" />
          Download CSS
        </Button>
        <Button onClick={() => copyText(css)}>
          <Copy data-icon="inline-start" />
          Copy CSS
        </Button>
      </DialogFooter>
    </>
  )
}

const actions = { Import: FileCode, Save: Heart, Code: Braces }
export function ThemeActions({ editor }: EditorProps) {
  const [dialog, setDialog] = useState<keyof typeof actions>()
  const close = () => setDialog(undefined)
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Undo"
        title="Undo"
        disabled={!editor.canUndo}
        onClick={editor.undo}
      >
        <Undo />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Redo"
        title="Redo"
        disabled={!editor.canRedo}
        onClick={editor.redo}
      >
        <Redo />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Reset to preset"
        title="Reset to preset"
        disabled={!editor.changed}
        onClick={editor.reset}
      >
        <RefreshCw />
      </Button>
      <Separator
        orientation="vertical"
        className="mx-1 hidden self-center md:block data-vertical:h-5"
      />
      {(Object.keys(actions) as (keyof typeof actions)[]).map((name) => {
        const Icon = actions[name]
        return (
          <Button
            key={name}
            size="sm"
            variant="ghost"
            className="max-md:px-1.5"
            aria-label={name}
            title={name}
            onClick={() => setDialog(name)}
          >
            <Icon data-icon="inline-start" />
            <span className="hidden md:inline">{name}</span>
          </Button>
        )
      })}
      <Dialog
        open={dialog !== undefined}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <DialogContent
          className={
            dialog === "Save"
              ? "max-h-[90dvh] overflow-y-auto"
              : "max-h-[90dvh] min-w-0 overflow-y-auto sm:max-w-xl"
          }
        >
          {dialog === "Import" && <Import editor={editor} close={close} />}
          {dialog === "Save" && <Save editor={editor} close={close} />}
          {dialog === "Code" && <Code editor={editor} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
