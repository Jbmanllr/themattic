import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"

export function useControlsPanel(initialOpen: boolean) {
  const [open, setOpen] = useState(initialOpen)
  const opener = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const wasOpen = useRef(initialOpen)

  useLayoutEffect(() => {
    // Leave focus alone on startup, when Inspector is already open.
    if (open !== wasOpen.current) {
      wasOpen.current = open
      if (open) {
        panel.current
          ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
          ?.focus()
      } else {
        opener.current?.focus()
      }
    }
  }, [open])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    // React bubbles keys from nested portals even though they are outside the panel.
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      !event.currentTarget.contains(event.target as Node)
    )
      return
    event.preventDefault()
    setOpen(false)
  }

  return { open, setOpen, opener, panelProps: { ref: panel, onKeyDown } }
}
