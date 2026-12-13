// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import { showSection } from "./sections"
import photo from "../assets/marketing/metrics.webp"
import { SectionHeading } from "./section-heading"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon } from "lucide-react"

const metrics = [
  { label: "12,500+", subLabel: "Projects completed", action: "Our clients" },
  {
    label: "38% faster",
    subLabel: "Delivery across teams",
    action: "Learn more",
  },
  { label: "94%", subLabel: "User satisfaction", action: "See feedback" },
  { label: "8 zones", subLabel: "With active customers", action: "Our users" },
]

export function Metrics() {
  return (
    <section id="acme-metrics" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto grid w-full max-w-7xl gap-9 px-5 @4xl:grid-cols-2 @4xl:px-8">
        {/* Left column: section heading and metrics */}
        <div className="flex flex-col gap-12 self-center @4xl:gap-16">
          <SectionHeading
            align="left"
            title="Trusted by Teams Everywhere"
            body="Acme Inc. is helping thousands of creators and companies move faster, work smarter, and deliver with confidence."
          />

          <div className="grid gap-5 @2xl:grid-cols-2 @4xl:gap-x-9 @4xl:gap-y-8">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-col items-start gap-y-0.5 border-l pl-6"
              >
                <span className="text-3xl font-medium tracking-tight">
                  {metric.label}
                </span>
                <span className="text-base text-pretty text-muted-foreground">
                  {metric.subLabel}
                </span>
                <Button
                  variant="link"
                  onClick={() =>
                    showSection(
                      metric.action === "Learn more"
                        ? "benefits"
                        : "testimonials"
                    )
                  }
                >
                  {metric.action} <ArrowRightIcon data-icon="inline-end" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: image */}
        <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
          <img
            src={photo}
            alt="Team at work"
            className="size-full object-cover"
          />
        </div>
      </div>
    </section>
  )
}
