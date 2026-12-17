// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import person1 from "../assets/avatars/person-1.webp"
import person2 from "../assets/avatars/person-2.webp"
import person3 from "../assets/avatars/person-3.webp"
import { useState } from "react"
import { ChevronDown } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

const teamMembers = [
  {
    name: "Sofia Davis",
    email: "m@example.com",
    avatar: person1,
    role: "Owner",
  },
  {
    name: "Jackson Lee",
    email: "p@example.com",
    avatar: person2,
    role: "Developer",
  },
  {
    name: "Isabella Nguyen",
    email: "i@example.com",
    avatar: person3,
    role: "Billing",
  },
]

const roles = [
  {
    name: "Viewer",
    description: "Can view and comment.",
  },
  {
    name: "Developer",
    description: "Can view, comment and edit.",
  },
  {
    name: "Billing",
    description: "Can view, comment and manage billing.",
  },
  {
    name: "Owner",
    description: "Admin-level access to all resources.",
  },
]

export function CardsTeamMembers() {
  const [members, setMembers] = useState(teamMembers)
  const [choosing, setChoosing] = useState("")
  return (
    <Card className={cardStyle.surface}>
      <CardHeader className={cardStyle.header}>
        <CardTitle>Team Members</CardTitle>
        <CardDescription>
          Invite your team members to collaborate.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-6">
        {members.map((member) => (
          <div
            key={member.name}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Avatar className="border">
                <AvatarImage src={member.avatar} alt="Image" />
                <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="truncate text-sm leading-none font-medium">
                  {member.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {member.email}
                </p>
              </div>
            </div>
            <Popover
              open={choosing === member.email}
              onOpenChange={(open) => setChoosing(open ? member.email : "")}
            >
              <PopoverTrigger render={<Button variant="outline" size="sm" />}>
                {member.role} <ChevronDown data-icon="inline-end" />
              </PopoverTrigger>
              <PopoverContent data-demo className="p-0" align="end">
                <Command>
                  <CommandInput placeholder="Select role..." />
                  <CommandList>
                    <CommandEmpty>No roles found.</CommandEmpty>
                    <CommandGroup>
                      {roles.map((role) => (
                        <CommandItem
                          key={role.name}
                          onSelect={() => {
                            setMembers(
                              members.map((person) =>
                                person === member
                                  ? { ...person, role: role.name }
                                  : person
                              )
                            )
                            setChoosing("")
                          }}
                        >
                          <div className="flex flex-col">
                            <p className="text-sm font-medium">{role.name}</p>
                            <p className="text-muted-foreground">
                              {role.description}
                            </p>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
