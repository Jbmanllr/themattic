import type { ReactNode } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Empty, EmptyTitle } from "@/components/ui/empty"
import type { Rove } from "./model"
import type { RovePage } from "@/routeCodec"

export type ScreenProps = { s: Rove; page: RovePage; detail: string }
export function Modal({
  title,
  description,
  close,
  children,
}: {
  title: string
  description: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
export function Nothing({ children }: { children: ReactNode }) {
  return (
    <Empty>
      <EmptyTitle>{children}</EmptyTitle>
    </Empty>
  )
}
