// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import { cn } from "@/lib/utils"
import { useId } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectGroup,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { TextField } from "../fields"

const schema = z.object({
  area: z.string(),
  level: z.string(),
  subject: z.string().trim().min(1, "Enter a subject"),
  description: z.string().trim().min(1, "Describe your issue"),
})
const choices = [
  {
    name: "area",
    label: "Area",
    items: ["Team", "Billing", "Account", "Deployments", "Support"],
  },
  {
    name: "level",
    label: "Security Level",
    items: [
      "Severity 1 (Highest)",
      "Severity 2",
      "Severity 3",
      "Severity 4 (Lowest)",
    ],
  },
] as const
export function CardsReportIssue() {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      area: "Billing",
      level: "Severity 2",
      subject: "",
      description: "",
    },
  })
  const id = useId()
  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(({ subject }) => {
          toast.success("Demo issue created", { description: subject })
          form.reset()
        })}
      >
        <Card className={cn(cardStyle.surface, "@container/report")}>
          <CardHeader className={cardStyle.header}>
            <CardTitle>Report an issue</CardTitle>
            <CardDescription>
              What area are you having problems with?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-4">
              <FieldGroup className="grid gap-3 @sm/report:grid-cols-2">
                {choices.map(({ name, label, items }) => (
                  <Controller
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <Field className="min-w-0">
                        <FieldLabel htmlFor={id + name}>{label}</FieldLabel>
                        <Select
                          items={items.map((value) => ({
                            value,
                            label: value,
                          }))}
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger id={id + name} className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent data-demo>
                            <SelectGroup>
                              {items.map((item) => (
                                <SelectItem key={item} value={item}>
                                  {item}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                ))}
              </FieldGroup>
              <TextField
                name="subject"
                label="Subject"
                placeholder="I need help with..."
              />
              <TextField
                name="description"
                label="Description"
                type="textarea"
                placeholder="Please include all information relevant to your issue."
              />
            </FieldGroup>
          </CardContent>
          <CardFooter className={cn(cardStyle.footer, "justify-end gap-2")}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => form.reset()}
            >
              Cancel
            </Button>
            <Button size="sm" type="submit">
              Submit
            </Button>
          </CardFooter>
        </Card>
      </form>
    </FormProvider>
  )
}
