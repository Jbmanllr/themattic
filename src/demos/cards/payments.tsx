// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"

import { copyWithToast } from "@/lib/clipboard"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { MoreHorizontalIcon } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const data: Payment[] = [
  {
    id: "m5gr84i9",
    amount: 316,
    status: "success",
    email: "ken99@example.com",
  },
  {
    id: "3u1reuv4",
    amount: 242,
    status: "success",
    email: "Abe45@example.com",
  },
  {
    id: "derv1ws0",
    amount: 837,
    status: "processing",
    email: "Monserrat44@example.com",
  },
  {
    id: "bhqecj4p",
    amount: 721,
    status: "failed",
    email: "carmella@example.com",
  },
  {
    id: "k9f2m3n4",
    amount: 450,
    status: "pending",
    email: "jason78@example.com",
  },
  {
    id: "p5q6r7s8",
    amount: 1280,
    status: "success",
    email: "sarah23@example.com",
  },
]

export type Payment = {
  id: string
  amount: number
  status: "pending" | "processing" | "success" | "failed"
  email: string
}

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})
const pageSize = 5
export function CardsPayments() {
  const [page, setPage] = React.useState(0)
  const [selected, setSelected] = React.useState<string[]>([])
  const [detail, setDetail] = React.useState<Payment>()
  const rows = data.slice(page * pageSize, (page + 1) * pageSize)
  const allSelected = rows.every((row) => selected.includes(row.id))
  const otherRows = selected.filter((id) => !rows.some((row) => row.id === id))
  return (
    <Card className={cardStyle.surface}>
      <CardHeader className={cardStyle.header}>
        <CardTitle>
          <span className="text-xl font-semibold">Payments</span>
        </CardTitle>
        <CardDescription>Manage your payments.</CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        <div className="min-w-0 rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Checkbox
                    aria-label="Select all payments"
                    checked={allSelected}
                    indeterminate={
                      !allSelected && otherRows.length < selected.length
                    }
                    onCheckedChange={(checked) =>
                      setSelected(
                        checked
                          ? [...otherRows, ...rows.map((row) => row.id)]
                          : otherRows
                      )
                    }
                  />
                </TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-end">Amount</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((payment) => (
                <TableRow
                  key={payment.id}
                  data-state={
                    selected.includes(payment.id) ? "selected" : undefined
                  }
                >
                  <TableCell>
                    <Checkbox
                      aria-label={"Select " + payment.email}
                      checked={selected.includes(payment.id)}
                      onCheckedChange={(checked) =>
                        setSelected(
                          checked
                            ? [...selected, payment.id]
                            : selected.filter((id) => id !== payment.id)
                        )
                      }
                    />
                  </TableCell>
                  <TableCell className="capitalize">{payment.status}</TableCell>
                  <TableCell>{payment.email}</TableCell>
                  <TableCell className="text-end tabular-nums">
                    {dollars.format(payment.amount)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Payment actions"
                          />
                        }
                      >
                        <MoreHorizontalIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent data-demo align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            onClick={() => void copyWithToast(payment.id)}
                          >
                            Copy payment ID
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setDetail(payment)}>
                            View payment details
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-sm text-muted-foreground">
            {selected.length} of {data.length} row(s) selected.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page - 1)}
            disabled={!page}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page + 1)}
            disabled={(page + 1) * pageSize >= data.length}
          >
            Next
          </Button>
        </div>
      </CardContent>
      <Dialog
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setDetail(undefined)
        }}
      >
        <DialogContent data-demo>
          <DialogHeader>
            <DialogTitle>Payment {detail?.id}</DialogTitle>
            <DialogDescription>{detail?.email}</DialogDescription>
          </DialogHeader>
          {detail && (
            <p>
              {dollars.format(detail.amount)} · {detail.status}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
