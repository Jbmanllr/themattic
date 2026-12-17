// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import person1 from "../assets/avatars/person-1.webp"
import person3 from "../assets/avatars/person-3.webp"
import person5 from "../assets/avatars/person-5.webp"
import person2 from "../assets/avatars/person-2.webp"
import person4 from "../assets/avatars/person-4.webp"
import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Conversation, Composer } from "../conversation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

import { CheckIcon, PlusIcon } from "lucide-react"

const users = [
  {
    name: "Olivia Martin",
    email: "m@example.com",
    avatar: person1,
  },
  {
    name: "Isabella Nguyen",
    email: "isabella.nguyen@email.com",
    avatar: person3,
  },
  {
    name: "Emma Wilson",
    email: "emma@example.com",
    avatar: person5,
  },
  {
    name: "Jackson Lee",
    email: "lee@example.com",
    avatar: person2,
  },
  {
    name: "William Kim",
    email: "will@email.com",
    avatar: person4,
  },
] as const

type User = (typeof users)[number]

export function CardsChat() {
  const [open, setOpen] = React.useState(false)
  const [selectedUsers, setSelectedUsers] = React.useState<User[]>([])

  const [messages, setMessages] = React.useState([
    {
      role: "agent",
      content: "Hi, how can I help you today?",
    },
    {
      role: "user",
      content: "Hey, I'm having trouble with my account.",
    },
    {
      role: "agent",
      content: "What seems to be the problem?",
    },
    {
      role: "user",
      content: "I can't log in.",
    },
  ])
  const [group, setGroup] = React.useState<User[]>([])
  return (
    <>
      <Card className={cardStyle.surface}>
        <CardHeader className="flex flex-row items-center">
          <div className="flex items-center gap-4">
            <Avatar className="border">
              <AvatarImage src={group[0]?.avatar ?? person1} alt="Image" />
              <AvatarFallback>S</AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm leading-none font-medium">
                {group.length
                  ? group.map((user) => user.name).join(", ")
                  : "Sofia Davis"}
              </p>
              <p className="text-xs text-muted-foreground">
                {group.length
                  ? group.length + " participants"
                  : "m@example.com"}
              </p>
            </div>
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon"
                  variant="secondary"
                  className="ml-auto rounded-full"
                  onClick={() => setOpen(true)}
                  aria-label="New message"
                />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent data-demo>New message</TooltipContent>
          </Tooltip>
        </CardHeader>
        <CardContent className="h-68">
          <Conversation
            messages={messages.map(({ role, content }) => ({
              variant: role === "user" ? "sent" : "received",
              content,
            }))}
          />
        </CardContent>
        <CardFooter className={cardStyle.footer}>
          <Composer
            send={(content) =>
              setMessages([...messages, { role: "user", content }])
            }
          />
        </CardFooter>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-demo className="flex max-h-[85%] flex-col">
          <DialogHeader>
            <DialogTitle>New message</DialogTitle>
            <DialogDescription>
              Invite a user to this thread. This will create a new group
              message.
            </DialogDescription>
          </DialogHeader>

          <Command className="overflow-hidden rounded-t-none border-t bg-transparent">
            <CommandInput placeholder="Search user..." />
            <CommandList>
              <CommandEmpty>No users found.</CommandEmpty>
              <CommandGroup>
                {users.map((user) => (
                  <CommandItem
                    key={user.email}

                    className="gap-2"
                    onSelect={() => {
                      if (selectedUsers.includes(user)) {
                        return setSelectedUsers(
                          selectedUsers.filter(
                            (selectedUser) => selectedUser !== user
                          )
                        )
                      }
                      return setSelectedUsers(
                        [...users].filter((u) =>
                          [...selectedUsers, user].includes(u)
                        )
                      )
                    }}
                  >
                    <Avatar className="size-7.5 border">
                      <AvatarImage src={user.avatar} alt="Image" />
                      <AvatarFallback>{user.name[0]}</AvatarFallback>
                    </Avatar>
                    <div className="ml-2">
                      <p className="text-sm leading-none font-medium">
                        {user.name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                    {selectedUsers.includes(user) ? (
                      <CheckIcon className="ml-auto" />
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>

          <DialogFooter className="items-center sm:justify-between">
            {selectedUsers.length > 0 ? (
              <div className="flex gap-1 overflow-hidden">
                {selectedUsers.map((user) => (
                  <Avatar
                    key={user.email}
                    className="inline-block size-7.5 border"
                  >
                    <AvatarImage src={user.avatar} />
                    <AvatarFallback>{user.name[0]}</AvatarFallback>
                  </Avatar>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Select users to add to this thread.
              </p>
            )}
            <Button
              onClick={() => {
                setGroup(selectedUsers)
                setMessages([])
                setSelectedUsers([])
                setOpen(false)
              }}
              disabled={selectedUsers.length < 2}
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
