import { useId } from "react"
import { ArrowUpIcon } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  MessageScroller,
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
} from "@/components/ui/message-scroller"
import { Message, MessageContent, MessageFooter } from "@/components/ui/message"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from "@/components/ui/input-group"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Badge } from "@/components/ui/badge"

type Entry = {
  variant: "received" | "sent"
  content: React.ReactNode
  timestamp?: string
  reactions?: { emoji: string; count: number }[]
}

export function Conversation({ messages }: { messages: Entry[] }) {
  return (
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport aria-label="Messages">
          <MessageScrollerContent className="gap-4">
            {messages.map(({ content, variant, timestamp, reactions }, i) => (
              <MessageScrollerItem key={i} messageId={String(i)}>
                <Message align={variant === "sent" ? "end" : "start"}>
                  <MessageContent className="gap-1">
                    <Bubble variant={variant === "sent" ? "default" : "muted"}>
                      <BubbleContent className="break-words whitespace-pre-wrap">
                        {content}
                      </BubbleContent>
                    </Bubble>
                    {timestamp && (
                      <MessageFooter className="gap-1">
                        {reactions?.map(({ emoji, count }) => (
                          <Badge key={emoji} variant="outline">
                            {emoji} {count}
                          </Badge>
                        ))}
                        {timestamp}
                      </MessageFooter>
                    )}
                  </MessageContent>
                </Message>
              </MessageScrollerItem>
            ))}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton aria-label="Jump to latest message" />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
const schema = z.object({ message: z.string().trim().min(1) })
export function Composer({ send }: { send: (text: string) => void }) {
  const id = useId()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { message: "" },
  })
  return (
    <form
      className="w-full"
      onSubmit={form.handleSubmit(({ message }) => {
        send(message)
        form.reset()
      })}
    >
      <FieldGroup>
        <Controller
          control={form.control}
          name="message"
          render={({ field }) => (
            <Field>
              <FieldLabel className="sr-only" htmlFor={id}>
                Message
              </FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id={id}
                  {...field}
                  placeholder="Type your message..."
                  autoComplete="off"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    type="submit"
                    size="icon-xs"
                    variant="default"
                    disabled={!field.value.trim()}
                    aria-label="Send message"
                    className="rounded-full"
                  >
                    <ArrowUpIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          )}
        />
      </FieldGroup>
    </form>
  )
}
