// Adapted from tweakcn's DynamicWebsitePreview and live-preview.js protocol.
// Only a matching child that acknowledges the handshake receives tokens.
import { useEffect, useId, useRef, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  ArrowRight,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  X,
} from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ThemeInstallation } from "@/theme/ThemeInstallation"
import { copyText } from "@/theme/clipboard"
import { cn } from "@/lib/utils"
import type { Editor } from "./App"

// A portable file can report "file://" as its origin.
const canConnect =
  ["http:", "https:"].includes(location.protocol) && location.origin !== "null"

const formSchema = z.object({
  url: z
    .string()
    .trim()
    .refine((value) => {
      if (!URL.canParse(value)) return false
      const target = new URL(value)
      return (
        ["https:", "http:"].includes(target.protocol) &&
        !target.username &&
        !target.password &&
        target.origin !== location.origin
      )
    }, "Enter an HTTP or HTTPS address on a different origin from Themattic."),
})

const snippet = `<script>
  window.addEventListener("message", ({ source, origin, data }) => {
    if (source !== window.parent || origin !== ${JSON.stringify(location.origin)}) return
    if (data?.type === "TWEAKCN_PING") {
      source.postMessage({ type: "TWEAKCN_PONG" }, origin)
    }
    if (data?.type === "TWEAKCN_THEME_UPDATE") {
      const { styles, currentMode } = data.payload.themeState
      const root = document.documentElement
      root.classList.toggle("dark", currentMode === "dark")
      for (const [name, value] of Object.entries(styles[currentMode])) {
        root.style.setProperty("--" + name, value)
      }
      source.postMessage({ type: "TWEAKCN_THEME_APPLIED", updateId: data.updateId }, origin)
    }
  })
</script>`

function LiveSite({ url, editor }: { url: URL; editor: Editor }) {
  const iframe = useRef<HTMLIFrameElement>(null)
  const [connected, setConnected] = useState(false)
  const [receipt, setReceipt] = useState<Editor["tokens"]>()
  const received = receipt === editor.tokens
  const latest = useRef({ updateId: 0, tokens: editor.tokens })
  const legacyReceipts = useRef(0)
  const origin = url.origin
  useEffect(() => {
    if (!canConnect) return
    function receive(event: MessageEvent) {
      if (
        event.origin !== origin ||
        event.source !== iframe.current?.contentWindow
      )
        return
      if (event.data?.type === "TWEAKCN_PONG") setConnected(true)
      if (
        event.data?.type === "TWEAKCN_THEME_APPLIED" &&
        latest.current.updateId
      ) {
        // Older setup scripts acknowledge each update in order without an ID.
        const id = event.data.updateId ?? ++legacyReceipts.current
        if (id === latest.current.updateId) setReceipt(latest.current.tokens)
      }
    }
    window.addEventListener("message", receive)
    return () => window.removeEventListener("message", receive)
  }, [origin])
  useEffect(() => {
    if (!canConnect || !connected) return
    const updateId = latest.current.updateId + 1
    latest.current = { updateId, tokens: editor.tokens }
    iframe.current?.contentWindow?.postMessage(
      {
        type: "TWEAKCN_THEME_UPDATE",
        updateId,
        payload: {
          themeState: {
            currentMode: editor.mode,
            styles: { [editor.mode]: editor.tokens },
          },
        },
      },
      origin
    )
  }, [connected, editor.mode, editor.tokens, origin])
  return (
    <div className="flex min-h-[360px] flex-1 flex-col">
      <div
        className="flex items-center gap-2 px-2 py-2 text-xs text-muted-foreground"
        aria-live="polite"
      >
        <Badge variant={received ? "default" : "secondary"}>
          {received
            ? "Variables received"
            : connected
              ? "Connected"
              : "Preview only"}
        </Badge>
        {!canConnect && "Open Themattic over HTTP or HTTPS for live updates."}
        {canConnect &&
          !connected &&
          "Allow embedding and add the setup script to enable live updates."}
        {received &&
          "Styling is unverified. Check the component corners on your site."}
      </div>
      <iframe
        ref={iframe}
        className="w-full flex-1"
        title="Custom website"
        src={url.href}
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="no-referrer"
        onLoad={() => {
          setConnected(false)
          setReceipt(undefined)
          latest.current.updateId = 0
          legacyReceipts.current = 0
          if (canConnect)
            iframe.current?.contentWindow?.postMessage(
              { type: "TWEAKCN_PING" },
              origin
            )
        }}
      />
    </div>
  )
}

export function Custom({ editor }: { editor: Editor }) {
  const [site, load] = useState<URL | null>(null)
  const [revision, reload] = useState(0)
  const id = useId()
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { url: "" },
  })

  return (
    <div className="flex min-h-full flex-col pb-[72px]">
      <form
        className="flex items-start gap-1 border-b bg-muted p-2"
        onSubmit={form.handleSubmit(({ url }) => {
          load(new URL(url))
          reload((n) => n + 1)
        })}
      >
        <FieldGroup className="max-w-xl min-w-0 flex-1">
          <Controller
            name="url"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={id} className="sr-only">
                  Website URL
                </FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id={id}
                    inputMode="url"
                    placeholder="Enter website URL (e.g. http://localhost:3000)"
                    aria-invalid={fieldState.invalid}
                    {...field}
                  />
                  <InputGroupAddon>
                    <Globe />
                  </InputGroupAddon>
                </InputGroup>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldGroup>
        <Button
          type="submit"
          size="icon"
          aria-label={site ? "Reload preview" : "Load preview"}
        >
          {site ? <RefreshCw /> : <ArrowRight />}
        </Button>
        {site && (
          <>
            <a
              className={cn(
                buttonVariants({ variant: "outline", size: "icon" })
              )}
              aria-label="Open website in a new tab"
              href={site.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink />
            </a>
            <Button
              size="icon"
              variant="ghost"
              type="button"
              onClick={() => load(null)}
              aria-label="Close preview"
            >
              <X />
            </Button>
          </>
        )}
      </form>
      {site ? (
        <LiveSite key={revision} url={site} editor={editor} />
      ) : (
        <div className="mx-auto my-auto flex w-full max-w-[632px] flex-col gap-5 p-4 @lg:p-7">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-muted">
            <Globe className="size-6" />
          </div>
          <h2 className="text-center text-xl font-semibold tracking-tight">
            Preview your website in Themattic
          </h2>
          {!canConnect ? (
            <p className="text-muted-foreground">
              Enter an embeddable website above. For live theme updates, run{" "}
              <code>pnpm dev</code> and open the local editor to get your setup
              script.
            </p>
          ) : (
            <>
              <ol className="ml-5 flex list-decimal flex-col gap-2 text-muted-foreground marker:font-semibold marker:text-foreground">
                <li>
                  <ThemeInstallation />
                </li>
                <li>
                  Add the script below to your development site’s{" "}
                  <code>&lt;head&gt;</code>. It receives variables for the
                  current mode. Check the styling on your site.
                </li>
                <li>
                  Allow embedding from{" "}
                  <code className="break-all">{location.origin}</code>. Enter
                  your site’s URL above. Use a different origin, such as another
                  port.
                </li>
                <li>
                  When finished, remove the script and restore your embedding
                  restrictions.
                </li>
              </ol>
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Setup script</CardTitle>
                  <Button
                    size="sm"
                    className="col-start-2 row-start-1 ml-auto"
                    variant="outline"
                    onClick={() => copyText(snippet)}
                  >
                    <Copy data-icon="inline-start" /> Copy
                  </Button>
                </CardHeader>
                <CardContent>
                  <pre
                    tabIndex={0}
                    aria-label="Setup script code"
                    className="max-h-48 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed"
                  >
                    <code>{snippet}</code>
                  </pre>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  )
}
