// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { SectionHeading } from "./section-heading"
import { Button } from "@/components/ui/button"
import { FormProvider, useForm } from "react-hook-form"
import { FieldGroup } from "@/components/ui/field"
import { TextField } from "../fields"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
const schema = z.object({ email: z.email("Enter a demo email") })
import { MailIcon } from "lucide-react"

export function Newsletter() {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  })

  return (
    <section id="acme-newsletter" className="scroll-mt-14 py-12 @4xl:py-20">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-12 px-5 @2xl:flex-row @4xl:gap-16 @4xl:px-8">
        <SectionHeading
          align="left"
          title="Stay in the loop"
          body="Get insights, product updates, and productivity tips straight to your inbox."
        />

        {/* Newsletter form */}
        <div className="flex flex-col gap-2 @2xl:self-end @4xl:gap-3">
          <FormProvider {...form}>
            <form
              noValidate
              onSubmit={form.handleSubmit(() => {
                toast.success("Demo subscription added. No email was sent.")
                form.reset()
              })}
            >
              <FieldGroup className="flex flex-col gap-2 @xl:flex-row">
                <TextField
                  name="email"
                  label="Email"
                  hiddenLabel
                  type="email"
                  placeholder="email@example.com"
                />
                <Button
                  type="submit"
                  className="w-full @xl:w-fit"
                  aria-label="Subscribe to newsletter"
                >
                  <MailIcon data-icon="inline-start" /> Subscribe
                </Button>
              </FieldGroup>
            </form>
          </FormProvider>

          <span className="text-xs text-muted-foreground" role="note">
            Preview only. No email will be sent.
          </span>
        </div>
      </div>
    </section>
  )
}
