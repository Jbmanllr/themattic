// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { useId, useState } from "react"
import { useForm, FormProvider, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleCheck,
  CircleDashed,
  Columns3,
  EllipsisVertical,
  GripVertical,
  Plus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableHeader,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select"
import {
  Sheet,
  SheetHeader,
  SheetContent,
  SheetClose,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import { Empty, EmptyTitle } from "@/components/ui/empty"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TextField } from "../fields"
import data from "./data.json"

type Row = (typeof data)[number]
const columns = {
  type: "Section Type",
  status: "Status",
  target: "Target",
  limit: "Limit",
  reviewer: "Reviewer",
}
type Column = keyof typeof columns
const keys = Object.keys(columns) as Column[]
const views: Record<string, (row: Row) => boolean> = {
  Outline: () => true,
  "Past Performance": (row) => row.status === "Done",
  "Key Personnel": (row) => row.reviewer !== "Assign reviewer",
  "Focus Documents": (row) => row.status === "In Process",
}
const schema = z.object({
  header: z.string().trim().min(1, "Enter a header"),
  type: z.string().trim().min(1, "Enter a section type"),
  status: z.string(),
  target: z.string().regex(/^\d+$/, "Enter a whole number"),
  limit: z.string().regex(/^\d+$/, "Enter a whole number"),
  reviewer: z.string().trim().min(1, "Enter a reviewer"),
})

function SectionEditor({
  row,
  onSave,
}: {
  row: Row
  onSave: (row: Row) => void
}) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: row })
  const id = useId()
  return (
    <FormProvider {...form}>
      <form
        className="flex h-full flex-col overflow-y-auto"
        onSubmit={form.handleSubmit((values) =>
          onSave({ ...values, id: row.id })
        )}
      >
        <SheetHeader>
          <SheetTitle>{row.header || "Add Section"}</SheetTitle>
          <SheetDescription>
            Document outline · Changes stay in this preview.
          </SheetDescription>
        </SheetHeader>
        <FieldGroup className="gap-4 p-4">
          <TextField name="header" label="Header" />
          <TextField name="type" label="Section type" />
          <Controller
            name="status"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor={id}>Status</FieldLabel>
                <Select
                  items={{ Done: "Done", "In Process": "In Process" }}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent data-demo>
                    <SelectGroup>
                      <SelectItem value="In Process">In Process</SelectItem>
                      <SelectItem value="Done">Done</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <FieldGroup className="grid grid-cols-2 gap-3">
            <TextField name="target" label="Target" type="number" />
            <TextField name="limit" label="Limit" type="number" />
          </FieldGroup>
          <TextField name="reviewer" label="Reviewer" />
        </FieldGroup>
        <SheetFooter>
          <Button type="submit">Save changes</Button>
          <SheetClose render={<Button type="button" variant="outline" />}>
            Cancel
          </SheetClose>
        </SheetFooter>
      </form>
    </FormProvider>
  )
}

export function Documents({
  creating,
  onCreated,
}: {
  creating: boolean
  onCreated: () => void
}) {
  const [rows, setRows] = useState(data)
  const [selected, setSelected] = useState<number[]>([])
  const [editing, setEditing] = useState<Row>()
  const [search, setSearch] = useState("")
  const [view, setView] = useState("Outline")
  const [hidden, setHidden] = useState<Column[]>([])
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const filtered = rows.filter(
    (row) =>
      views[view](row) &&
      Object.values(row).some((value) =>
        String(value).toLowerCase().includes(search.toLowerCase())
      )
  )
  const pages = Math.max(1, Math.ceil(filtered.length / size))
  const current = Math.min(page, pages - 1)
  const visible = filtered.slice(current * size, (current + 1) * size)
  const checked = visible.filter((row) => selected.includes(row.id))
  const nextId = Math.max(0, ...rows.map((row) => row.id)) + 1
  const empty = {
    id: nextId,
    header: "",
    type: "Narrative",
    status: "In Process",
    target: "1",
    limit: "1",
    reviewer: "Assign reviewer",
  }
  const active = creating ? empty : editing
  function close() {
    setEditing(undefined)
    if (creating) onCreated()
  }
  function save(row: Row) {
    if (row.id === nextId) {
      setPage(0)
      setView("Outline")
      setSearch("")
      setRows([row, ...rows])
    } else setRows(rows.map((item) => (item.id === row.id ? row : item)))
    close()
  }
  function reorder(from: number, to: number) {
    const before = rows.findIndex((row) => row.id === from)
    const after = rows.findIndex((row) => row.id === to)
    if (before === after || before < 0 || after < 0) return
    const next = rows.slice()
    next.splice(after, 0, ...next.splice(before, 1))
    setRows(next)
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3" id="demo-documents">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          className="max-w-full flex-wrap"
          size="sm"
          spacing={0}
          variant="outline"
          value={[view]}
          aria-label="Document filter"
          onValueChange={([value]) => {
            if (value) {
              setView(value)
              setPage(0)
            }
          }}
        >
          {Object.keys(views).map((key) => (
            <ToggleGroupItem value={key} key={key}>
              {key}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="ml-auto flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="sm" variant="outline" />}
            >
              <Columns3 data-icon="inline-start" />
              Customize Columns
            </DropdownMenuTrigger>
            <DropdownMenuContent data-demo align="end">
              <DropdownMenuGroup>
                {keys.map((key) => (
                  <DropdownMenuCheckboxItem
                    key={key}
                    checked={!hidden.includes(key)}
                    onCheckedChange={(show) =>
                      setHidden(
                        show
                          ? hidden.filter((x) => x !== key)
                          : [...hidden, key]
                      )
                    }
                  >
                    {columns[key]}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="outline" onClick={() => setEditing(empty)}>
            <Plus data-icon="inline-start" />
            Add Section
          </Button>
        </div>
      </div>
      <Input
        id="document-search"
        type="search"
        aria-label="Search documents"
        placeholder="Search documents..."
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          setPage(0)
        }}
      />
      <div className="min-w-0 rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted">
              <TableHead aria-label="Reorder" />
              <TableHead>
                <Checkbox
                  aria-label="Select page"
                  checked={
                    !!visible.length && checked.length === visible.length
                  }
                  indeterminate={
                    !!checked.length && checked.length !== visible.length
                  }
                  onCheckedChange={(value) => {
                    const rest = selected.filter(
                      (id) => !visible.some((row) => row.id === id)
                    )
                    setSelected(
                      value ? [...rest, ...visible.map((row) => row.id)] : rest
                    )
                  }}
                />
              </TableHead>
              <TableHead>Header</TableHead>
              {keys.map(
                (key) =>
                  !hidden.includes(key) && (
                    <TableHead key={key}>{columns[key]}</TableHead>
                  )
              )}
              <TableHead aria-label="Actions" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row, i) => (
              <TableRow
                key={row.id}
                data-state={selected.includes(row.id) ? "selected" : undefined}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  reorder(
                    Number(event.dataTransfer.getData("application/x-section")),
                    row.id
                  )
                }}
              >
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label={"Move " + row.header}
                          draggable
                          onDragStart={(event) =>
                            event.dataTransfer.setData(
                              "application/x-section",
                              String(row.id)
                            )
                          }
                        />
                      }
                    >
                      <GripVertical />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent data-demo>
                      <DropdownMenuGroup>
                        <DropdownMenuItem
                          disabled={i === 0}
                          onClick={() => reorder(row.id, visible[i - 1].id)}
                        >
                          Move up
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={i === visible.length - 1}
                          onClick={() => reorder(row.id, visible[i + 1].id)}
                        >
                          Move down
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
                <TableCell>
                  <Checkbox
                    aria-label={"Select " + row.header}
                    checked={selected.includes(row.id)}
                    onCheckedChange={(value) =>
                      setSelected(
                        value
                          ? [...selected, row.id]
                          : selected.filter((id) => id !== row.id)
                      )
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="link"
                    onClick={() => setEditing(row)}
                  >
                    {row.header}
                  </Button>
                </TableCell>
                {keys.map(
                  (key) =>
                    !hidden.includes(key) && (
                      <TableCell key={key}>
                        {key === "type" ? (
                          <Badge variant="outline">{row.type}</Badge>
                        ) : key === "status" ? (
                          <Badge variant="outline">
                            {row.status === "Done" ? (
                              <CircleCheck />
                            ) : (
                              <CircleDashed />
                            )}
                            {row.status}
                          </Badge>
                        ) : (
                          row[key]
                        )}
                      </TableCell>
                    )
                )}
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Section actions"
                        />
                      }
                    >
                      <EllipsisVertical />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent data-demo align="end">
                      <DropdownMenuGroup>
                        <DropdownMenuItem onClick={() => setEditing(row)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            save({
                              ...row,
                              id: nextId,
                              header: row.header + " copy",
                            })
                          }
                        >
                          Make a copy
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => {
                            setRows(rows.filter((item) => item !== row))
                            setSelected(selected.filter((id) => id !== row.id))
                          }}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!visible.length && (
          <Empty>
            <EmptyTitle>No matching documents</EmptyTitle>
          </Empty>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">
          {selected.length} of {rows.length} row(s) selected.
        </span>
        <div className="flex items-center gap-2">
          Rows per page
          <Select
            items={{ "5": "5", "10": "10", "20": "20", "50": "50" }}
            value={String(size)}
            onValueChange={(value) => {
              if (value) {
                setSize(Number(value))
                setPage(0)
              }
            }}
          >
            <SelectTrigger size="sm" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent data-demo>
              <SelectGroup>
                {["5", "10", "20", "50"].map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <span>
          Page {current + 1} of {pages}
        </span>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="First page"
            onClick={() => setPage(0)}
            disabled={current === 0}
          >
            <ChevronsLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            onClick={() => setPage(current - 1)}
            disabled={current === 0}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            onClick={() => setPage(current + 1)}
            disabled={current === pages - 1}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Last page"
            onClick={() => setPage(pages - 1)}
            disabled={current === pages - 1}
          >
            <ChevronsRight />
          </Button>
        </div>
      </div>
      <Sheet
        open={!!active}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <SheetContent data-demo>
          {active && <SectionEditor row={active} onSave={save} />}
        </SheetContent>
      </Sheet>
    </div>
  )
}
