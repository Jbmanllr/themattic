// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { cardStyle } from "./card-style"
import { cn } from "@/lib/utils"
import { useId, useState } from "react"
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldDescription,
  FieldError,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { TextField } from "../fields"

const plans = [
  { name: "Starter", description: "Perfect for small businesses." },
  { name: "Pro", description: "More features and storage." },
]
const options = [
  { name: "terms", label: "I agree to the terms and conditions" },
  { name: "newsletter", label: "Allow us to send you emails" },
] as const
const schema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter a demo email"),
  card: z.string(),
  expiry: z.string(),
  cvc: z.string(),
  notes: z.string(),
  plan: z.string(),
  terms: z.boolean().refine(Boolean, "Please agree to the terms"),
  newsletter: z.boolean(),
})

export function CardsForms() {
  const id = useId()
  const [active, setActive] = useState("free")
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      card: "",
      expiry: "",
      cvc: "",
      notes: "",
      plan: "Starter",
      terms: false,
      newsletter: true,
    },
  })
  return (
    <FormProvider {...form}>
      <form
        noValidate
        autoComplete="off"
        onSubmit={form.handleSubmit((values) => {
          setActive(values.plan)
          toast.success(values.plan + " plan previewed. No payment was made.")
          form.reset()
        })}
      >
        <Card className={cn(cardStyle.surface, "@container/upgrade")}>
          <CardHeader className={cardStyle.header}>
            <CardTitle>
              <span className="text-lg font-semibold">
                Upgrade your subscription
              </span>
            </CardTitle>
            <CardDescription className="text-balance">
              You are currently on the {active} plan. Upgrade to the pro plan to
              get access to all features.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-6">
              <FieldGroup className="grid gap-3 @sm/upgrade:grid-cols-2">
                <TextField name="name" label="Name" placeholder="Evil Rabbit" />
                <TextField
                  name="email"
                  label="Email"
                  type="email"
                  placeholder="example@acme.com"
                />
              </FieldGroup>
              <FieldGroup className="grid grid-cols-2 items-start gap-3 @sm/upgrade:grid-cols-[1fr_80px_60px]">
                <TextField
                  className="col-span-2 @sm/upgrade:col-span-1"
                  name="card"
                  label="Card Number"
                  placeholder="1234 1234 1234 1234"
                />
                <TextField
                  className="@sm/upgrade:pt-7"
                  hiddenLabel
                  name="expiry"
                  label="Expiration date"
                  placeholder="MM/YY"
                />
                <TextField
                  className="@sm/upgrade:pt-7"
                  hiddenLabel
                  name="cvc"
                  label="Security code"
                  placeholder="CVC"
                />
              </FieldGroup>
              <Controller
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <FieldSet className="gap-3">
                    <FieldLegend variant="label" id={id}>
                      Plan
                    </FieldLegend>
                    <FieldDescription>
                      Select the plan that best fits your needs.
                    </FieldDescription>
                    <RadioGroup
                      aria-labelledby={id}
                      value={field.value}
                      onValueChange={field.onChange}
                      className="grid gap-3 @sm/upgrade:grid-cols-2"
                    >
                      {plans.map((plan) => (
                        <FieldLabel
                          key={plan.name}
                          htmlFor={id + plan.name}
                          className="flex items-start gap-3 rounded-lg border p-3 has-data-checked:border-ring has-data-checked:bg-input/20"
                        >
                          <RadioGroupItem
                            value={plan.name}
                            id={id + plan.name}
                          />
                          <span className="grid gap-1">
                            {plan.name} Plan
                            <span className="text-xs leading-snug font-normal text-balance text-muted-foreground">
                              {plan.description}
                            </span>
                          </span>
                        </FieldLabel>
                      ))}
                    </RadioGroup>
                  </FieldSet>
                )}
              />
              <TextField
                name="notes"
                label="Notes"
                placeholder="Enter notes"
                type="textarea"
              />
              <FieldSet className="gap-3">
                <FieldLegend className="sr-only">Consent</FieldLegend>
                {options.map(({ name, label }) => (
                  <Controller
                    key={name}
                    name={name}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field
                        orientation="horizontal"
                        className="flex-wrap"
                        data-invalid={fieldState.invalid}
                      >
                        <Checkbox
                          id={id + name}
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          aria-invalid={fieldState.invalid}
                        />
                        <FieldLabel className="font-normal" htmlFor={id + name}>
                          {label}
                        </FieldLabel>
                        {fieldState.invalid && (
                          <FieldError
                            className="basis-full"
                            errors={[fieldState.error]}
                          />
                        )}
                      </Field>
                    )}
                  />
                ))}
              </FieldSet>
            </FieldGroup>
          </CardContent>
          <CardFooter
            className={cn(
              cardStyle.footer,
              "flex flex-wrap justify-between gap-2"
            )}
          >
            <p className="basis-full text-xs text-muted-foreground">
              Preview only. Use fictional details.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => form.reset()}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Upgrade Plan
            </Button>
          </CardFooter>
        </Card>
      </form>
    </FormProvider>
  )
}
