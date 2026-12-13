// Adapted from tweakcn's components showcase. Changes affect this local sample only.
import { useState } from "react"
import { AlertTriangle, CheckCircle, Info, RotateCcw } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

const members = [
  ["Alex Johnson", "Admin"],
  ["Sarah Chen", "Editor"],
  ["Anita Rao", "Reviewer"],
  ["Noah Price", "Viewer"],
]
const initial = [true, false, true, true]

export function Components() {
  const [access, setAccess] = useState(initial)
  const [compact, setCompact] = useState(false)
  const [filtered, setFiltered] = useState(false)
  const [saved, save] = useState(initial)
  const pending = access.some((value, i) => value !== saved[i])
  const active = access.filter(Boolean).length
  const canReset =
    compact ||
    filtered ||
    pending ||
    saved.some((value, i) => value !== initial[i])

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-2 @2xl:p-5">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Buttons &amp; controls</h2>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setAccess(members.map(() => true))}>
            Enable all
          </Button>
          <Button variant="secondary" onClick={() => setFiltered(!filtered)}>
            {filtered ? "View all" : "View active"}
          </Button>
          <Button variant="outline" onClick={() => setCompact(!compact)}>
            {compact ? "Comfortable" : "Compact"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setAccess(initial)
              save(initial)
              setFiltered(false)
              setCompact(false)
            }}
            disabled={!canReset}
          >
            <RotateCcw data-icon="inline-start" /> Reset
          </Button>
          <Button
            variant="destructive"
            onClick={() => setAccess(members.map(() => false))}
          >
            Revoke all
          </Button>
        </div>
      </section>
      <div className="grid items-start gap-5 @3xl:grid-cols-[3fr_2fr]">
        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle>Workspace access</CardTitle>
            <CardDescription>
              Choose who can open the shared design library.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Access</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map(([name, role], index) =>
                  filtered && !access[index] ? null : (
                    <TableRow key={name}>
                      <TableCell className={cn(!compact && "py-4")}>
                        <Label htmlFor={"member-" + index}>{name}</Label>
                      </TableCell>
                      <TableCell>
                        <Badge variant={index === 0 ? "default" : "secondary"}>
                          {role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Switch
                          id={"member-" + index}
                          checked={access[index]}
                          onCheckedChange={(value) =>
                            setAccess(
                              access.map((old, i) =>
                                i === index ? value : old
                              )
                            )
                          }
                        />
                      </TableCell>
                    </TableRow>
                  )
                )}
                {filtered && active === 0 && (
                  <TableRow>
                    <TableCell colSpan={3}>No active members.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button
              variant="ghost"
              disabled={!pending}
              onClick={() => setAccess(saved)}
            >
              Cancel
            </Button>
            <Button disabled={!pending} onClick={() => save(access)}>
              Save changes
            </Button>
          </CardFooter>
        </Card>
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Status &amp; alerts</h2>
          <div className="flex flex-wrap gap-2">
            <Badge>{active} active</Badge>
            <Badge variant="secondary">{members.length} members</Badge>
            <Badge variant="outline">Private</Badge>
            <Badge variant="destructive">
              {members.length - active} revoked
            </Badge>
          </div>
          <Alert>
            {pending ? <Info /> : <CheckCircle />}
            <AlertTitle>
              {pending ? "Unsaved changes" : "Access up to date"}
            </AlertTitle>
            <AlertDescription>
              {pending
                ? "Save or cancel your changes to the sample library."
                : "These permissions apply to this preview only."}
            </AlertDescription>
          </Alert>
          {active < members.length && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Access restricted</AlertTitle>
              <AlertDescription>
                {members
                  .filter((_, i) => !access[i])
                  .map(([name]) => name)
                  .join(", ")}{" "}
                can’t open the library.
              </AlertDescription>
            </Alert>
          )}
        </section>
      </div>
    </div>
  )
}
