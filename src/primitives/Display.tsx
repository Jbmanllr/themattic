import { Marker, MarkerContent } from "@/components/ui/marker"
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import {
  CircleAlert,
  CircleCheck,
  Command,
  FileText,
  Inbox,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import sofia from "@/demos/assets/avatars/person-1.webp"
import jackson from "@/demos/assets/avatars/person-2.webp"
import isabella from "@/demos/assets/avatars/person-3.webp"
import cover from "@/demos/assets/marketing/blog-3.webp"
import type { Specimen } from "./Backdrops"
import { Sample } from "./Sample"

export const display: Specimen[] = [
  {
    name: "Avatar",
    keywords: "AvatarGroup AvatarBadge AvatarFallback profile",
    content: (
      <>
        {(["sm", "default", "lg"] as const).map((size) => (
          <Sample key={size} label={size}>
            <Avatar size={size}>
              <AvatarImage src={sofia} alt="Sofia Davis" />
              <AvatarFallback>SD</AvatarFallback>
              <AvatarBadge>
                <span className="sr-only">Online</span>
              </AvatarBadge>
            </Avatar>
          </Sample>
        ))}
        <AvatarGroup>
          <Avatar>
            <AvatarImage src={jackson} alt="Jackson Lee" />
            <AvatarFallback>JL</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarImage src={isabella} alt="Isabella Nguyen" />
            <AvatarFallback>IN</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>ET</AvatarFallback>
          </Avatar>
          <AvatarGroupCount>+3</AvatarGroupCount>
        </AvatarGroup>
      </>
    ),
  },
  {
    name: "Badge",
    keywords: "default secondary outline destructive ghost link",
    content: (
      <>
        <Badge>Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="destructive">Destructive</Badge>
        <Badge variant="ghost">Ghost</Badge>
        <Badge variant="link">Link</Badge>
      </>
    ),
  },
  {
    name: "Kbd",
    keywords: "KbdGroup keyboard shortcut",
    content: (
      <>
        <Kbd>Esc</Kbd>
        <KbdGroup>
          <Kbd>
            <Command aria-label="Command" />
          </Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>Shift</Kbd>
          <Kbd>P</Kbd>
        </KbdGroup>
      </>
    ),
  },
  {
    name: "Item",
    keywords: "ItemMedia image list",
    content: (["xs", "sm", "default"] as const).map((size) => (
      <Sample key={size} label={size}>
        <Item size={size} variant="outline">
          <ItemMedia variant="image">
            <img src={sofia} alt="" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Sofia Davis</ItemTitle>
          </ItemContent>
        </Item>
      </Sample>
    )),
  },
  {
    name: "Attachment",
    keywords: "file document pdf",
    content: (["xs", "sm", "default"] as const).map((size) => (
      <Sample key={size} label={size}>
        <Attachment size={size}>
          <AttachmentMedia>
            <FileText />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>Brief.pdf</AttachmentTitle>
            <AttachmentDescription>128 KB</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      </Sample>
    )),
  },
  {
    name: "Alert",
    keywords: "default destructive success error",
    content: (
      <>
        <Alert className="grow basis-56" aria-live="off">
          <CircleCheck />
          <AlertTitle>Changes saved</AlertTitle>
          <AlertDescription>Your files are up to date.</AlertDescription>
        </Alert>
        <Alert variant="destructive" className="grow basis-56" aria-live="off">
          <CircleAlert />
          <AlertTitle>Upload failed</AlertTitle>
          <AlertDescription>Choose a file under 10 MB.</AlertDescription>
        </Alert>
      </>
    ),
  },
  {
    name: "Progress",
    keywords: "loading bar",
    content: (
      <Progress value={65} className="w-full max-w-sm">
        <ProgressLabel>Storage used</ProgressLabel>
        <ProgressValue />
      </Progress>
    ),
  },
  {
    name: "Marker",
    keywords: "divider separator border",
    content: (
      <div className="primitive-fluid">
        <Marker>
          <MarkerContent>Default</MarkerContent>
        </Marker>
        <Marker variant="separator">
          <MarkerContent>Separator</MarkerContent>
        </Marker>
        <Marker variant="border">
          <MarkerContent>Border</MarkerContent>
        </Marker>
      </div>
    ),
  },
  {
    name: "Code block",
    keywords: "codeblock sm default",
    content: (["sm", "default"] as const).map((s) => (
      <Sample key={s} label={s}>
        <CodeBlock size={s}>
          <CodeBlockContent>color: var(--primary);</CodeBlockContent>
        </CodeBlock>
      </Sample>
    )),
  },
  { name: "Spinner", keywords: "loading", content: <Spinner /> },
  {
    name: "Skeleton",
    keywords: "loading placeholder",
    content: (
      <div className="flex items-center gap-3" aria-hidden>
        <Skeleton className="size-9" />
        <div className="grid gap-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
    ),
  },
]

export const layout: Specimen[] = [
  {
    name: "Card",
    keywords: "header title description",
    content: (["sm", "default"] as const).map((size) => (
      <Sample key={size} label={size}>
        <Card size={size}>
          <CardHeader>
            <CardTitle>Atlas Studio</CardTitle>
            <CardDescription>8 members · 3 projects</CardDescription>
          </CardHeader>
        </Card>
      </Sample>
    )),
  },
  {
    name: "Separator",
    keywords: "horizontal vertical divider",
    content: (
      <>
        <div className="flex items-center gap-3">
          Files <Separator orientation="vertical" /> Shared
        </div>
        <div className="min-w-16 flex-1">
          <Separator />
        </div>
      </>
    ),
  },
  {
    name: "AspectRatio",
    keywords: "aspect ratio image photo",
    content: (
      <>
        {[16 / 9, 4 / 3, 1].map((ratio) => (
          <AspectRatio key={ratio} ratio={ratio} className="h-20">
            <img
              className="absolute inset-0 size-full object-cover"
              src={cover}
              alt="Designer sketching at a desk"
            />
          </AspectRatio>
        ))}
      </>
    ),
  },
  {
    name: "Table",
    keywords: "data rows columns",
    content: (
      <Table aria-label="Shared files">
        <TableHeader>
          <TableRow>
            <TableHead>File</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead className="text-right">Size</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Brief.pdf</TableCell>
            <TableCell>Sofia</TableCell>
            <TableCell className="text-right">128 KB</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Cover.jpg</TableCell>
            <TableCell>Jackson</TableCell>
            <TableCell className="text-right">2.4 MB</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    ),
  },
  {
    name: "Empty",
    keywords: "empty state EmptyState placeholder",
    content: (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox />
          </EmptyMedia>
          <EmptyTitle>No shared files</EmptyTitle>
          <EmptyDescription>
            Files shared with you appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
  },
  {
    name: "ScrollArea",
    keywords: "scroll area scrollbar list",
    content: (
      <ScrollArea
        className="h-24 w-full max-w-sm"
        role="region"
        aria-label="Project folders"
      >
        <ul className="grid gap-3">
          {[
            "Brand assets",
            "Design files",
            "Photography",
            "Research",
            "Templates",
            "Videos",
          ].map((folder) => (
            <li key={folder}>{folder}</li>
          ))}
        </ul>
      </ScrollArea>
    ),
  },
  {
    name: "Resizable",
    keywords: "panels split pane handle drag",
    content: (
      <div className="h-16 w-full">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel defaultSize="40%" minSize="30%">
            <div className="grid h-full place-items-center">Layers</div>
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Resize layers panel" />
          <ResizablePanel minSize="30%">
            <div className="grid h-full place-items-center">Canvas</div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    ),
  },
]
