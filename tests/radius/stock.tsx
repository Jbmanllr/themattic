import { createRoot } from "react-dom/client"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar"
import photo from "@/demos/assets/avatars/person-3.webp"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Calendar } from "@/components/ui/calendar"
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Select, SelectTrigger } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import "./theme.css"

createRoot(document.getElementById("root")!).render(
  <Card>
    <Button>Standard</Button>
    <CardContent className="md:pr-[7px]">
      <div
        role="group"
        aria-label="Spacing sample"
        className="m-2 grid gap-2 p-3 md:pr-1.5"
      >
        <div className="-mx-1 flex gap-x-3 py-1 ps-4">
          <div className="size-4" />
          <div className="px-[9px]" />
        </div>
      </div>
    </CardContent>
    <CardFooter className="md:p-[11px]">Local inset</CardFooter>
    <div aria-label="Stack" className="space-y-2">
      <div />
      <div />
    </div>
    <Button className="h-[35px] gap-[11px] p-[7px]">Literal</Button>
    <Button size="sm">Compact</Button>
    <Input aria-label="Field" />
    <Badge>Badge</Badge>
    <div className="rounded-2xl">2XL</div>
    <div className="rounded-3xl">3XL</div>
    <Button size="icon-xs" aria-label="Icon">
      +
    </Button>
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>Menu</DropdownMenuTrigger>
    </DropdownMenu>
    <Popover>
      <PopoverTrigger render={<Button />}>Open</PopoverTrigger>
      <PopoverContent>
        <Button>Inside</Button>
        <Badge>Owner</Badge>
      </PopoverContent>
    </Popover>
    <Tooltip>
      <TooltipTrigger render={<Button />}>Help</TooltipTrigger>
    </Tooltip>
    <Select>
      <SelectTrigger aria-label="Access" size="sm">
        Access
      </SelectTrigger>
    </Select>
    <AvatarGroup>
      <Avatar aria-label="Profile">
        <AvatarImage src={photo} alt="Photo" />
        <AvatarBadge aria-label="Online" />
      </Avatar>
      <Avatar>
        <AvatarFallback>OM</AvatarFallback>
      </Avatar>
      <AvatarGroupCount>+2</AvatarGroupCount>
    </AvatarGroup>
    <Avatar aria-label="Square avatar" className="rounded-none">
      <AvatarFallback className="rounded-none">ET</AvatarFallback>
    </Avatar>
    <Avatar className="[--radius-avatar:5px]">
      <AvatarFallback>IN</AvatarFallback>
    </Avatar>
    <Switch aria-label="Sharing" defaultChecked />
    <Switch aria-label="Downloads" size="sm" disabled />
    <Tabs defaultValue="members">
      <TabsList aria-label="Sharing options">
        <TabsTrigger value="members">Members</TabsTrigger>
        <TabsTrigger value="links">Links</TabsTrigger>
      </TabsList>
    </Tabs>
    <Tabs defaultValue="line">
      <TabsList variant="line" aria-label="Navigation">
        <TabsTrigger value="line">Line</TabsTrigger>
      </TabsList>
    </Tabs>
    <div data-radius="local">
      <Badge>Opted out</Badge>
    </div>
    <InputGroup aria-label="Single line">
      <InputGroupInput aria-label="Inner" />
      <InputGroupButton size="sm">Embedded</InputGroupButton>
    </InputGroup>
    <InputGroup aria-label="Multiple lines">
      <InputGroupTextarea aria-label="Message" />
    </InputGroup>
    <Textarea aria-label="Text" />
    <Button className="md:rounded-none">Responsive</Button>
    <Button size="sm" className="dark:rounded-full">
      Variant compact
    </Button>
    <Button className="rounded-full">Round</Button>
    <Button size="sm" className="rounded-none">
      Square
    </Button>
    <Button className="rounded-tl-none">Corner</Button>
    <Input className="rounded-r-none" aria-label="Joined" />
    <Button className="rounded-[13px]">Local</Button>
    <Button className="[--radius-button:17px]">Token</Button>
    <Button data-radius="local">Native</Button>
    <div
      data-slot="button-group"
      className="flex [&>:first-child]:rounded-r-none [&>:last-child]:rounded-l-none"
    >
      <Button>First</Button>
      <Button>Last</Button>
    </div>
    <Calendar />
  </Card>
)
