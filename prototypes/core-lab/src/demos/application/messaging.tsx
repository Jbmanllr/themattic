// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import person1 from "../assets/avatars/person-1.webp"
import { Conversation, Composer } from "../conversation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { FileTextIcon, PhoneIcon, VideoIcon } from "lucide-react"
import * as React from "react"

type Message = {
  variant: "sent" | "received"
  type?: "text" | "file"
  content?: string
  fileName?: string
  fileSize?: string
  timestamp: string
  reactions?: { emoji: string; count: number }[]
}

const contact = {
  name: "Alex Rivera",
  avatar: person1,
}

const initialMessages: Message[] = [
  {
    variant: "received",
    content:
      "Hey! Did you get a chance to look at the Q4 campaign deck I sent yesterday?",
    timestamp: "8:56 AM",
  },
  {
    variant: "sent",
    content:
      "Give me 30-40 min and I'll go through it properly. Anything you want my eyes on?",
    timestamp: "9:01 AM",
    reactions: [{ emoji: "❤️", count: 1 }],
  },
  {
    variant: "received",
    content:
      "Mainly the pricing page and the new color palette. Marketing thinks the green is too «crypto looking» lol",
    timestamp: "9:22 AM",
  },
  {
    variant: "sent",
    type: "file",
    fileName: "Q4_Campaign_Deck_Revised.pdf",
    fileSize: "4.8 MB",
    timestamp: "10:15 AM",
    reactions: [
      { emoji: "👍", count: 1 },
      { emoji: "👀", count: 1 },
    ],
  },
  {
    variant: "received",
    content:
      "Perfect! I see you updated the color scheme. This looks way better!",
    timestamp: "10:28 AM",
  },
]

export function MessagingPanel() {
  const [messages, setMessages] = React.useState(initialMessages)
  const [call, setCall] = React.useState("")
  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <Avatar>
              <AvatarImage
                src={contact.avatar}
                alt={contact.name}
                className="object-cover"
              />
              <AvatarFallback className="uppercase">AR</AvatarFallback>
            </Avatar>
            <span
              className="absolute right-0 bottom-0 size-2.5 shrink-0 rounded-full bg-chart-2 ring-2 ring-background"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <p className="text-sm leading-none font-medium">{contact.name}</p>
            <p className="text-xs text-muted-foreground">Online</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setCall("Call")}>
            <PhoneIcon />
            <span className="sr-only">Call</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCall("Video call")}
          >
            <VideoIcon />
            <span className="sr-only">Video call</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="h-[calc(34rem*var(--preview-scale,1))]">
        <Conversation
          messages={messages.map((message) => ({
            ...message,
            content:
              message.type === "file" ? (
                <span className="flex flex-wrap items-center gap-1">
                  <FileTextIcon className="size-4" />
                  {message.fileName} · {message.fileSize}
                </span>
              ) : (
                message.content
              ),
          }))}
        />
      </CardContent>
      <CardFooter>
        <Composer
          send={(content) =>
            setMessages([
              ...messages,
              { variant: "sent", content, timestamp: "Now" },
            ])
          }
        />
      </CardFooter>
      <Dialog
        open={!!call}
        onOpenChange={(open) => {
          if (!open) setCall("")
        }}
      >
        <DialogContent data-demo>
          <DialogHeader>
            <DialogTitle>
              {call} with {contact.name}
            </DialogTitle>
            <DialogDescription>Call preview · no connection</DialogDescription>
          </DialogHeader>
          <img
            src={contact.avatar}
            alt={contact.name}
            className="mx-auto size-32 rounded-full object-cover"
          />
          <DialogClose render={<Button variant="destructive" />}>
            End call
          </DialogClose>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
