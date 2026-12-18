// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.
import person2 from "../assets/avatars/person-2.webp"
import person1 from "../assets/avatars/person-1.webp"
import person3 from "../assets/avatars/person-3.webp"
import person6 from "../assets/avatars/person-6.webp"
import { LogoMark2 } from "./logo-strip"
import { MessageSquareQuoteIcon, StarIcon } from "lucide-react"

const testimonials = [
  { name: "Alex Morgan", role: "Product Manager", image: person2 },
  { name: "Sophie Tan", role: "UX Researcher", image: person1 },
  { name: "Emily Carter", role: "Product Manager", image: person3 },
  { name: "Hannah Lee", role: "Software Engineer", image: person6 },
]

export function Testimonials() {
  return (
    <section id="acme-testimonials" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-5 @4xl:gap-16 @4xl:px-8">
        {/* Section heading, logo, and testimonial quote */}
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 pb-3 text-muted-foreground">
            <MessageSquareQuoteIcon className="size-6" />
            <span className="text-lg">Loved by talented teams...</span>
          </div>

          <div className="flex flex-col gap-9 @2xl:flex-row">
            <blockquote className="text-3xl tracking-tight text-balance @4xl:text-4xl">
              Our team at Logoipsum has seen a huge boost in productivity since
              adopting Acme Inc. Designers, developers, and PMs are all working
              more seamlessly together.
            </blockquote>
            <div className="flex h-fit shrink-0 items-center gap-2">
              <LogoMark2 className="size-10" />
              <span className="text-2xl font-medium tracking-tight">
                Logoipsum
              </span>
            </div>
          </div>

          <span className="text-lg text-muted-foreground @2xl:pt-3">
            June, 2025
          </span>
        </div>

        {/* Testimonial cards */}
        <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4 @4xl:gap-6">
          {testimonials.map((testimonial) => (
            <div
              key={testimonial.name}
              className="relative isolate flex aspect-3/4 items-end overflow-hidden rounded-lg bg-muted p-3 @4xl:p-5"
            >
              <img
                src={testimonial.image}
                alt={`${testimonial.name} - ${testimonial.role}`}
                className="absolute inset-0 z-0 size-full object-cover object-top"
              />

              <div className="z-10 w-full rounded-xl border bg-background/80 p-4 backdrop-blur-sm">
                <div className="flex flex-col items-start gap-1">
                  <div
                    className="flex items-center gap-0.5"
                    role="img"
                    aria-label="5 out of 5 stars"
                  >
                    {Array.from({ length: 5 }).map((_, index) => (
                      <StarIcon key={index} className="size-3 fill-current" />
                    ))}
                  </div>
                  <span className="text-sm font-medium @4xl:text-lg">
                    {testimonial.name}
                  </span>
                  <span className="text-xs text-muted-foreground @4xl:text-sm">
                    {testimonial.role}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
