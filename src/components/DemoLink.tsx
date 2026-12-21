import type { ComponentPropsWithoutRef } from "react"
import { demoHref, isPlainLeftClick, navigateDemoRoute } from "@/lib/navigation"

export type DemoLinkProps = Omit<
  ComponentPropsWithoutRef<"a">,
  "href" | "target"
> & {
  route: string
  onNavigate?: () => void
}

export function DemoLink({
  route,
  onClick,
  onNavigate,
  ...props
}: DemoLinkProps) {
  return (
    <a
      {...props}
      href={demoHref(route)}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !isPlainLeftClick(event)) {
          return
        }
        event.preventDefault()
        onNavigate?.()
        navigateDemoRoute(route)
      }}
    />
  )
}
