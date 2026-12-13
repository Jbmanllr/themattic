import { createRoot } from "react-dom/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
    <InputGroup aria-label="Single line">
      <InputGroupInput aria-label="Inner" />
      <InputGroupButton size="sm">Embedded</InputGroupButton>
    </InputGroup>
    <InputGroup aria-label="Multiple lines">
      <InputGroupTextarea aria-label="Message" />
    </InputGroup>
    <Textarea aria-label="Text" />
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
