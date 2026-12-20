import type { ComponentPropsWithoutRef } from "react"
import { demoHref, isPlainLeftClick, navigateDemoRoute } from "@/lib/navigation"

export type DemoLinkProps = Omit<
  ComponentPropsWithoutRef<"a">,
  "href" | "target"
> & {
  route: string
}

export function DemoLink({ route, onClick, ...props }: DemoLinkProps) {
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
        navigateDemoRoute(route)
      }}
    />
  )
}
