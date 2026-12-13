// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { useId } from "react"
import { useForm, FormProvider } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { format } from "date-fns"
import {
  Archive,
  ArchiveX,
  ArrowLeft,
  Clock,
  EllipsisVertical,
  Inbox,
  Reply,
  Trash2,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from "@/components/ui/dropdown-menu"
import { FieldGroup } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { TextField } from "../fields"
import type { Mail } from "./data"

export type Letter = Mail & {
  folder: string
  category: string
  account: string
  muted?: boolean
}
type DisplayProps = {
  mail: Letter
  back?: () => void
  update: (changes: Partial<Letter>) => void
  move: (folder: string) => void
  send: (text: string) => void
}
const replySchema = z.object({
  reply: z.string().trim().min(1, "Enter your reply"),
})
const actions = [
  { icon: Archive, folder: "Archive", label: "Archive" },
  { icon: ArchiveX, folder: "Junk", label: "Move to junk" },
  { icon: Trash2, folder: "Trash", label: "Move to trash" },
  { icon: Clock, folder: "Snoozed", label: "Move to snoozed" },
]
export function MailDisplay({ mail, back, update, move, send }: DisplayProps) {
  const form = useForm({
    resolver: zodResolver(replySchema),
    defaultValues: { reply: "" },
  })
  const id = useId()
  const starred = mail.labels.includes("starred")
  return (
    <div className="flex h-full flex-col overflow-auto">
      <div className="flex min-h-13 flex-wrap items-center gap-1 border-b px-2">
        {back && (
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={back}
            aria-label="Back to list"
          >
            <ArrowLeft />
          </Button>
        )}
        {actions.map(({ icon: Icon, folder, label }) =>
          folder === mail.folder ? (
            <Button
              key={folder}
              size="icon-sm"
              variant="ghost"
              onClick={() => move("Inbox")}
              title="Move to inbox"
              aria-label="Move to inbox"
            >
              <Inbox />
            </Button>
          ) : (
            <Button
              key={folder}
              size="icon-sm"
              variant="ghost"
              onClick={() => move(folder)}
              title={label}
              aria-label={label}
            >
              <Icon />
            </Button>
          )
        )}
        <Button
          size="icon-sm"
          className="ml-auto"
          variant="ghost"
          aria-label="Reply"
          onClick={() => form.setFocus("reply")}
        >
          <Reply />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Thread actions"
              />
            }
          >
            <EllipsisVertical />
          </DropdownMenuTrigger>
          <DropdownMenuContent data-demo align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  update({ read: !mail.read })
                  back?.()
                }}
              >
                Mark as {mail.read ? "unread" : "read"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  update({
                    labels: starred
                      ? mail.labels.filter((label) => label !== "starred")
                      : [...mail.labels, "starred"],
                  })
                }
              >
                {starred ? "Unstar" : "Star"} thread
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => update({ muted: !mail.muted })}>
                {mail.muted ? "Unmute" : "Mute"} thread
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-start gap-3 p-4">
        <Avatar>
          <AvatarFallback>
            <span className="text-foreground">
              {mail.name
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
          </AvatarFallback>
        </Avatar>
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 className="text-sm font-semibold">{mail.name}</h2>
          <p className="text-xs">{mail.subject}</p>
          <p className="text-xs break-words">Reply-To: {mail.email}</p>
        </div>
        <time className="text-xs text-muted-foreground">
          {format(new Date(mail.date), "PP")}
        </time>
      </div>
      <Separator />
      <p className="flex-1 p-4 text-sm break-words whitespace-pre-wrap">
        {mail.text}
      </p>
      <Separator />
      <FormProvider {...form}>
        <form
          className="p-4"
          onSubmit={form.handleSubmit((values) => send(values.reply))}
        >
          <FieldGroup className="gap-3">
            <TextField
              name="reply"
              label="Reply"
              hiddenLabel
              type="textarea"
              placeholder={"Reply " + mail.name + "..."}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Switch
                id={id}
                checked={!!mail.muted}
                onCheckedChange={(muted) => update({ muted })}
              />
              <Label htmlFor={id}>Mute this thread</Label>
              <Button size="sm" type="submit" className="ml-auto">
                Send
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Preview only. Replies stay here.
            </p>
          </FieldGroup>
        </form>
      </FormProvider>
    </div>
  )
}
