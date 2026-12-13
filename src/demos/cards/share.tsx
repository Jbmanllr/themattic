// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import person3 from "../assets/avatars/person-3.webp"
import person4 from "../assets/avatars/person-4.webp"
import person5 from "../assets/avatars/person-5.webp"
import person1 from "../assets/avatars/person-1.webp"
import { copyText } from "@/theme/clipboard"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectGroup,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"

const people = [
  {
    name: "Olivia Martin",
    email: "m@example.com",
    avatar: person3,
  },
  {
    name: "Isabella Nguyen",
    email: "b@example.com",
    avatar: person4,
  },
  {
    name: "Sofia Davis",
    email: "p@example.com",
    avatar: person5,
  },
  {
    name: "Ethan Thompson",
    email: "e@example.com",
    avatar: person1,
  },
]
const link = "http://example.com/link/to/document"
export function CardsShare() {
  return (
    <Card className={cardStyle.surface}>
      <CardHeader className={cardStyle.header}>
        <CardTitle>Share this document</CardTitle>
        <CardDescription>
          Anyone with the link can view this document.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <Label htmlFor="link" className="sr-only">
            Link
          </Label>
          <Input id="link" value={link} readOnly />
          <Button size="sm" variant="outline" onClick={() => copyText(link)}>
            Copy Link
          </Button>
        </div>
        <Separator className="my-4" />
        <div className="flex flex-col gap-4">
          <div className="text-sm font-medium">People with access</div>
          <div className="grid gap-6">
            {people.map((person) => (
              <div
                key={person.email}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <Avatar>
                    <AvatarImage src={person.avatar} alt="Image" />
                    <AvatarFallback>{person.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm leading-none font-medium">
                      {person.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {person.email}
                    </p>
                  </div>
                </div>
                <Select
                  items={{ edit: "Can edit", view: "Can view" }}
                  defaultValue="edit"
                >
                  <SelectTrigger
                    className="ml-auto pr-2"
                    aria-label={"Access for " + person.name}
                  >
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent data-demo align="end">
                    <SelectGroup>
                      <SelectItem value="edit">Can edit</SelectItem>
                      <SelectItem value="view">Can view</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
