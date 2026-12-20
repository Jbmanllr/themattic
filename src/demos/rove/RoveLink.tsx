import type { ComponentPropsWithoutRef } from "react"
import type { RovePage } from "@/routeCodec"
import { isEmbeddedPreview, isPlainLeftClick } from "@/lib/navigation"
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
  const embedded = isEmbeddedPreview()
  return (
    <a
      {...props}
      href={href(page, slug)}
      onClick={(event) => {
        onClick?.(event)
        if (!embedded || event.defaultPrevented || !isPlainLeftClick(event)) {
          return
        }
        event.preventDefault()
        navigateRove(page, slug)
      }}
    />
  )
}
