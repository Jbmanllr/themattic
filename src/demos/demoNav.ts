import { formatPreviewUrl, formatStudioUrl } from "@/routeCodec"
import { postToStudio } from "@/previewProtocol"

export function isEmbeddedPreview(): boolean {
  return window.parent !== window
}

export function isPlainLeftClick(event: {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

function parentSearch(): string {
  try {
    return window.parent.location.search
  } catch {
    return ""
  }
}

export function demoHref(route: string): string {
  return isEmbeddedPreview()
    ? formatStudioUrl(route, parentSearch())
    : formatPreviewUrl(route)
}

export function navigateDemoRoute(route: string): void {
  if (isEmbeddedPreview()) {
    postToStudio({ kind: "navigate", route })
  } else {
    location.assign(formatPreviewUrl(route))
  }
}

export function syncDemoRoute(route: string): void {
  if (isEmbeddedPreview()) {
    postToStudio({ kind: "sync-url", route })
  } else {
    history.replaceState(null, "", formatPreviewUrl(route))
  }
}
