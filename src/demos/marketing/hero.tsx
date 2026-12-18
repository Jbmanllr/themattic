// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import hero from "../assets/marketing/hero.webp"
import { showSection } from "./sections"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useState } from "react"
import benefit1 from "../assets/marketing/benefit-1.webp"
import benefit2 from "../assets/marketing/benefit-2.webp"
import { Button } from "@/components/ui/button"
import { PlayIcon } from "lucide-react"

const tour = [
  {
    image: benefit1,
    title: "Intelligent Prioritization",
    body: "Bring upcoming deadlines and urgent tasks together in a daily view.",
  },
  {
    image: benefit2,
    title: "Effortless Integration",
    body: "Connect your calendars and team tools to see updates alongside your tasks.",
  },
]
export function Hero() {
  const [step, setStep] = useState(0)
  return (
    <section id="acme-hero" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-5 @4xl:gap-16 @4xl:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center">
          <Badge variant="outline">New features released</Badge>
          <h1 className="text-4xl font-medium tracking-tight text-balance @4xl:text-6xl">
            Make Better Decisions, With Ease
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            Acme Inc&apos;s personal AI helps you cut through the noise, speed
            up delivery, and stay focused without switching contexts.
          </p>
          <div className="flex w-full flex-col gap-2 @xl:w-fit @xl:flex-row">
            <Button size="lg" onClick={() => showSection("pricing")}>
              Get Started
            </Button>
          </div>
        </div>

        {/* Media showcase container */}
        <div className="relative aspect-[5/3] w-full overflow-hidden rounded-xl bg-muted">
          <img
            src={hero}
            alt="Product showcase"
            className="size-full object-cover"
          />

          <Dialog
            onOpenChange={(open) => {
              if (open) setStep(0)
            }}
          >
            <DialogTrigger
              render={
                <Button
                  size="icon-lg"
                  variant="outline"
                  aria-label="Play product tour"
                  className="absolute inset-0 m-auto rounded-full shadow-sm"
                />
              }
            >
              <PlayIcon />
            </DialogTrigger>
            <DialogContent data-demo>
              <DialogHeader>
                <DialogTitle>{tour[step].title}</DialogTitle>
                <DialogDescription>{tour[step].body}</DialogDescription>
              </DialogHeader>
              <img
                alt={tour[step].title}
                src={tour[step].image}
                className="max-h-80 w-full rounded-lg object-cover"
              />
              <Button onClick={() => setStep(1 - step)}>
                {step ? "Previous" : "Next"}
              </Button>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </section>
  )
}
