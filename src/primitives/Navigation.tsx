import {
  Drawer,
  DrawerClose,
  DrawerTrigger,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
  DrawerHeader,
  DrawerFooter,
} from "@/components/ui/drawer"
import { useId, useState, type MouseEvent } from "react"
import {
  Archive,
  ChevronDown,
  ChevronsUpDown,
  Folder,
  Inbox,
  Search,
  Star,
} from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card"
import {
  Menubar,
  MenubarContent,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarTrigger,
} from "@/components/ui/menubar"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { Specimen } from "./Backdrops"
import { Sample } from "./Sample"

const projects = ["Atlas", "Meridian", "Orbit"]

const folders = [
  { name: "Inbox", icon: Inbox, size: "sm" },
  { name: "Starred", icon: Star, size: "default" },
  { name: "Archive", icon: Archive, size: "lg" },
] as const

const subfolders = [
  { name: "Drafts", size: "sm" },
  { name: "Sent", size: "md" },
] as const

function SidebarButtons() {
  const [active, setActive] = useState("Starred")
  return (
    <SidebarProvider className="min-h-0">
      <SidebarMenu className="flex-row flex-wrap items-end gap-4">
        {folders.map(({ name, icon: Icon, size }) => (
          <SidebarMenuItem key={name}>
            <Sample label={size}>
              <SidebarMenuButton
                size={size}
                isActive={active === name}
                aria-pressed={active === name}
                onClick={() => setActive(name)}
              >
                <Icon />
                <span>{name}</span>
              </SidebarMenuButton>
            </Sample>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarProvider>
  )
}

function SidebarSubButtons() {
  const [active, setActive] = useState("Drafts")
  return (
    <SidebarMenuSub className="flex-row flex-wrap items-end gap-4">
      {subfolders.map(({ name, size }) => (
        <SidebarMenuSubItem key={size}>
          <Sample label={size}>
            <SidebarMenuSubButton
              render={<button type="button" />}
              size={size}
              isActive={active === name}
              aria-pressed={active === name}
              onClick={() => setActive(name)}
            >
              {name}
            </SidebarMenuSubButton>
          </Sample>
        </SidebarMenuSubItem>
      ))}
    </SidebarMenuSub>
  )
}

function Pages() {
  const [page, setPage] = useState(2)
  function link(number: number) {
    return {
      href: "#page-" + number,
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        event.preventDefault()
        setPage(number)
      },
    }
  }
  return (
    <Pagination className="mx-0 w-auto">
      <PaginationContent className="flex-wrap">
        <PaginationItem>
          <PaginationPrevious
            {...link(Math.max(1, page - 1))}
            aria-disabled={page === 1}
            className="aria-disabled:opacity-50"
          />
        </PaginationItem>
        {[1, 2, 3].map((number) => (
          <PaginationItem key={number}>
            <PaginationLink
              {...link(number)}
              aria-label={"Page " + number}
              isActive={page === number}
            >
              {number}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            {...link(Math.min(3, page + 1))}
            aria-disabled={page === 3}
            className="aria-disabled:opacity-50"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}

function MenuOptions({ label, options }: { label: string; options: string[] }) {
  const [choice, setChoice] = useState(options[0])
  return (
    <MenubarMenu>
      <MenubarTrigger className="focus-visible:ring-2 focus-visible:ring-ring">
        {label}
      </MenubarTrigger>
      <MenubarContent data-demo className="w-auto">
        <MenubarRadioGroup value={choice} onValueChange={setChoice}>
          {options.map((item) => (
            <MenubarRadioItem key={item} value={item}>
              {item}
            </MenubarRadioItem>
          ))}
        </MenubarRadioGroup>
      </MenubarContent>
    </MenubarMenu>
  )
}

function ProjectNavigation() {
  const [project, setProject] = useState(projects[0])
  return (
    <>
      <NavigationMenu aria-label="Projects">
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Projects</NavigationMenuTrigger>
            <NavigationMenuContent data-demo className="min-w-36">
              {projects.map((name) => (
                <NavigationMenuLink
                  key={name}
                  render={<button type="button" />}
                  className="w-full"
                  active={project === name}
                  closeOnClick
                  onClick={() => setProject(name)}
                >
                  <Folder /> {name}
                </NavigationMenuLink>
              ))}
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink
              render={<button type="button" />}
              onClick={() => setProject("Overview")}
            >
              Studio
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{project}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </>
  )
}

export const navigation: Specimen[] = [
  {
    name: "Tabs",
    note: "Default and line",
    keywords: "TabsList TabsTrigger default line",
    content: (["default", "line"] as const).map((variant) => (
      <Tabs key={variant} defaultValue="all">
        <TabsList aria-label={variant + " tabs"} variant={variant}>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="shared">Shared</TabsTrigger>
          <TabsTrigger value="private">Private</TabsTrigger>
        </TabsList>
        <TabsContent value="all">12 files</TabsContent>
        <TabsContent value="shared">8 files</TabsContent>
        <TabsContent value="private">4 files</TabsContent>
      </Tabs>
    )),
  },
  {
    name: "Sidebar button",
    keywords: "SidebarMenuButton sm default lg",
    content: <SidebarButtons />,
  },
  {
    name: "Sidebar submenu",
    keywords: "SidebarMenuSubButton submenu sm md",
    content: <SidebarSubButtons />,
  },
  {
    name: "Breadcrumb",
    note: "With navigation menu",
    keywords: "NavigationMenu navigation menu",
    content: <ProjectNavigation />,
  },
  { name: "Pagination", content: <Pages /> },
  {
    name: "Menubar",
    keywords: "menu bar",
    content: (
      <Menubar aria-label="File display">
        <MenuOptions label="View" options={["Grid", "List", "Gallery"]} />
        <MenuOptions label="Sort" options={["Name", "Size", "Modified"]} />
        <MenuOptions label="Group" options={["None", "Type", "Owner"]} />
      </Menubar>
    ),
  },
  {
    name: "Accordion",
    note: "With collapsible",
    keywords: "Collapsible",
    content: (
      <>
        <Accordion className="max-w-60">
          <AccordionItem value="files">
            <AccordionTrigger>Shared files</AccordionTrigger>
            <AccordionContent>8 files accessible to the team.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="drafts">
            <AccordionTrigger>Private drafts</AccordionTrigger>
            <AccordionContent>4 files visible only to you.</AccordionContent>
          </AccordionItem>
        </Accordion>
        <Collapsible>
          <CollapsibleTrigger render={<Button variant="outline" />}>
            Details <ChevronsUpDown data-icon="inline-end" />
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2 text-sm">
            12 files · 36 MB
          </CollapsibleContent>
        </Collapsible>
      </>
    ),
  },
]

function Hints() {
  const hint = useId()
  const card = useId()
  const [tooltip, setTooltip] = useState(false)
  const [preview, setPreview] = useState(false)
  return (
    <>
      <Tooltip triggerId={hint} open={tooltip} onOpenChange={setTooltip}>
        <TooltipTrigger
          id={hint}
          render={<Button variant="outline" />}
          closeOnClick={false}
          onClick={() => setTooltip(!tooltip)}
        >
          Tooltip
        </TooltipTrigger>
        <TooltipContent data-demo>Shared with your team</TooltipContent>
      </Tooltip>
      <HoverCard triggerId={card} open={preview} onOpenChange={setPreview}>
        <HoverCardTrigger
          id={card}
          render={<Button variant="outline" />}
          onClick={() => setPreview(!preview)}
        >
          Hover card
        </HoverCardTrigger>
        <HoverCardContent data-demo>
          <p className="font-medium">Studio</p>
          <p className="text-muted-foreground">3 projects · 8 members</p>
        </HoverCardContent>
      </HoverCard>
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>
          Popover
        </PopoverTrigger>
        <PopoverContent data-demo>
          <PopoverHeader>
            <PopoverTitle>Project access</PopoverTitle>
            <PopoverDescription>
              Members of Studio can view shared files.
            </PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    </>
  )
}

function MenuExamples() {
  const [project, setProject] = useState(projects[0])
  const [open, setOpen] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          Dropdown <ChevronDown data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent data-demo className="w-auto">
          <DropdownMenuRadioGroup value={project} onValueChange={setProject}>
            {projects.map((name) => (
              <DropdownMenuRadioItem key={name} value={name}>
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <ContextMenu>
        <ContextMenuTrigger
          tabIndex={0}
          aria-keyshortcuts="Shift+F10"
          className="cursor-context-menu rounded-lg border border-dashed px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-ring"
        >
          Right-click or hold
        </ContextMenuTrigger>
        <ContextMenuContent data-demo>
          <ContextMenuRadioGroup value={project} onValueChange={setProject}>
            {projects.map((name) => (
              <ContextMenuRadioItem key={name} value={name}>
                {name}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button variant="outline" />}>
          <Search data-icon="inline-start" /> Command
        </DialogTrigger>
        <DialogContent data-demo>
          <DialogHeader>
            <DialogTitle>Switch project</DialogTitle>
            <DialogDescription className="sr-only">
              Search projects by name.
            </DialogDescription>
          </DialogHeader>
          <Command label="Switch project">
            <CommandInput placeholder="Find a project…" />
            <CommandList>
              <CommandEmpty>No projects found.</CommandEmpty>
              <CommandGroup heading="Projects">
                {projects.map((name) => (
                  <CommandItem
                    key={name}
                    data-checked={project === name}
                    onSelect={() => {
                      setProject(name)
                      setOpen(false)
                    }}
                  >
                    <Folder /> {name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
      <output className="text-sm text-muted-foreground">{project}</output>
    </>
  )
}

function Confirmation({ size }: { size: "sm" | "default" }) {
  const [open, setOpen] = useState(false)
  const [starred, setStarred] = useState(false)
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        aria-label={"Open " + size + " alert dialog"}
        render={<Button variant="outline" />}
      >
        <Star
          data-icon="inline-start"
          fill={starred ? "currentColor" : "none"}
        />
        {size}
      </AlertDialogTrigger>
      <AlertDialogContent data-demo size={size}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {starred ? "Remove star?" : "Star this project?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {starred
              ? "Atlas will leave your favorites."
              : "Atlas will appear in your favorites."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              setStarred(!starred)
              setOpen(false)
            }}
          >
            {starred ? "Remove" : "Star"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export const overlays: Specimen[] = [
  {
    name: "Hints",
    note: "Hover or tap",
    keywords: "Tooltip HoverCard hover card Popover",
    content: <Hints />,
  },
  {
    name: "Menus",
    note: "Switch project",
    keywords:
      "DropdownMenu dropdown menu ContextMenu context menu Command search palette",
    content: <MenuExamples />,
  },
  {
    name: "Dialog & sheet",
    note: "With drawer",
    keywords: "modal side panel drawer",
    content: (
      <>
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>
            Dialog
          </DialogTrigger>
          <DialogContent data-demo>
            <DialogHeader>
              <DialogTitle>Studio</DialogTitle>
              <DialogDescription>
                3 projects shared by 8 members.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter showCloseButton />
          </DialogContent>
        </Dialog>
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>
            Sheet
          </SheetTrigger>
          <SheetContent data-demo>
            <SheetHeader>
              <SheetTitle>Studio</SheetTitle>
              <SheetDescription>
                3 projects shared by 8 members.
              </SheetDescription>
            </SheetHeader>
            <ul className="flex flex-col gap-3 px-4">
              {projects.map((name) => (
                <li key={name} className="flex items-center gap-2">
                  <Folder className="size-4" /> {name}
                </li>
              ))}
            </ul>
            <SheetFooter>
              <SheetClose render={<Button variant="outline" />}>
                Close
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
        <Drawer>
          <DrawerTrigger render={<Button variant="outline" />}>
            Drawer
          </DrawerTrigger>
          <DrawerContent data-demo>
            <DrawerHeader>
              <DrawerTitle>Studio</DrawerTitle>
              <DrawerDescription>
                3 projects shared by 8 members.
              </DrawerDescription>
            </DrawerHeader>
            <DrawerFooter>
              <DrawerClose render={<Button variant="outline" />}>
                Close
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </>
    ),
  },
  {
    name: "Alert dialog",
    note: "Content size",
    keywords: "AlertDialogContent sm default confirmation",
    content: (
      <>
        <Confirmation size="sm" />
        <Confirmation size="default" />
      </>
    ),
  },
]
