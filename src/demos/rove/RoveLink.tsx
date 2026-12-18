import type { ComponentPropsWithoutRef } from "react"
import type { RovePage } from "../../demoRoutes"
import { href, navigateRove } from "./model"

export function RoveLink({
  page,
  slug,
  onClick,
  ...props
}: Omit<ComponentPropsWithoutRef<"a">, "href" | "target"> & {
  page: RovePage
  slug?: string
}) {
  const embedded = window.parent !== window
  return (
    <a
      {...props}
      href={href(page, slug)}
      onClick={(event) => {
        onClick?.(event)
        if (
          !embedded ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return
        }
        event.preventDefault()
        navigateRove(page, slug)
      }}
    />
  )
}
