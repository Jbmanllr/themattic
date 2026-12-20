// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { SectionHeading } from "./section-heading"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { toast } from "sonner"
import { cn } from "cn"
import {
  BuildingIcon,
  CircleCheckIcon,
  StarIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"

type BillingPeriod = "yearly" | "monthly"

type Plan = {
  icon: LucideIcon
  title: string
  description: string
  amounts: Record<BillingPeriod, number>
  features: string[]
  mostPopular?: boolean
  buttonVariant?: "default" | "outline"
}

const plans: Plan[] = [
  {
    icon: StarIcon,
    title: "Starter",
    description:
      "For individuals who want AI assistance in their daily workflow.",
    amounts: { yearly: 10, monthly: 15 },
    features: [
      "Unlimited projects",
      "AI-powered insights",
      "Seamless integrations",
      "Community support",
    ],
    buttonVariant: "outline",
  },
  {
    icon: ZapIcon,
    title: "Pro",
    description: "For fast-moving teams that want to collaborate in real time.",
    amounts: { yearly: 24, monthly: 32 },
    features: [
      "Everything in Starter",
      "Real-time collaboration",
      "Advanced reporting",
      "Priority support",
    ],
    mostPopular: true,
  },
  {
    icon: BuildingIcon,
    title: "Enterprise",
    description:
      "For organizations that need security, control, and support at scale.",
    amounts: { yearly: 48, monthly: 60 },
    features: [
      "Everything in Pro",
      "SSO & audit logs",
      "Dedicated success manager",
      "Custom integrations",
    ],
    buttonVariant: "outline",
  },
]

export function Pricing() {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("yearly")

  return (
    <section id="acme-pricing" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-5 @4xl:gap-16 @4xl:px-8">
        <div className="flex flex-col gap-5">
          <SectionHeading
            tagline="Pricing"
            title="Simple Pricing, Smarter Work"
            body="Acme Inc. has a plan designed to help you move faster."
          />

          <ToggleGroup
            className="mx-auto max-w-full flex-wrap justify-center"
            variant="outline"
            spacing={0}
            value={[billingPeriod]}
            aria-label="Billing period"
            onValueChange={([next]) => {
              if (next === "yearly" || next === "monthly")
                setBillingPeriod(next)
            }}
          >
            <ToggleGroupItem value="yearly">Billed yearly</ToggleGroupItem>
            <ToggleGroupItem value="monthly">Billed monthly</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="grid items-stretch gap-5 @4xl:grid-cols-3">
          {plans.map((plan) => (
            <PricingCard
              key={plan.title}
              plan={plan}
              billingPeriod={billingPeriod}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function PricingCard({
  plan,
  billingPeriod,
}: {
  plan: Plan
  billingPeriod: BillingPeriod
}) {
  return (
    <Card className={cn("w-full", plan.mostPopular && "shadow-lg")}>
      <CardHeader>
        <div className="flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted">
          <plan.icon className="size-4 text-primary" />
        </div>
        {plan.mostPopular && (
          <CardAction>
            <Badge>Most Popular</Badge>
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        <CardTitle>{plan.title}</CardTitle>
        <CardDescription>{plan.description}</CardDescription>
      </CardContent>

      <CardContent className="mt-auto flex flex-wrap gap-2">
        <span className="self-end text-5xl font-medium tracking-tight tabular-nums">
          ${plan.amounts[billingPeriod]}
        </span>
        <div className="flex flex-col self-end">
          <span className="text-sm font-medium">Per month</span>
          <span className="text-sm text-muted-foreground">
            Plus local taxes
          </span>
        </div>
      </CardContent>

      <CardContent>
        <Button
          onClick={() =>
            toast.success(plan.title + " plan selected · " + billingPeriod, {
              description: "Preview only. No subscription created.",
            })
          }
          variant={plan.buttonVariant ?? "default"}
          size="lg"
          className="w-full"
        >
          Get started
        </Button>
      </CardContent>

      <CardContent className="flex flex-col items-stretch gap-3">
        {plan.features.map((feature) => (
          <div key={feature} className="flex gap-1.5">
            <CircleCheckIcon className="mt-1 size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 text-base">{feature}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
