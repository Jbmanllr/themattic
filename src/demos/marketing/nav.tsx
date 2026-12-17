// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { showSection } from "./sections"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ZapIcon } from "lucide-react"

const links = {
  Products: "benefits",
  Solutions: "testimonials",
  Pricing: "pricing",
  Company: "metrics",
}

export function Nav() {
  const [signedIn, setSignedIn] = useState(false)
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-1 px-2 @4xl:px-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => showSection("home")}
          className="flex min-w-0 shrink items-center gap-1"
        >
          <ZapIcon data-icon="inline-start" />
          <span className="truncate text-sm font-medium text-primary @max-[360px]:sr-only">
            Acme Inc.
          </span>
        </Button>

        <nav className="hidden items-center @3xl:flex">
          {Object.entries(links).map(([link, target]) => (
            <Button
              key={link}
              variant="ghost"
              size="sm"
              onClick={() => showSection(target)}
            >
              {link}
            </Button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSignedIn(!signedIn)}
          >
            {signedIn ? "Sign out" : "Login"}
          </Button>
          <Button size="sm" onClick={() => showSection("pricing")}>
            Get started
          </Button>
        </div>
      </div>
    </header>
  )
}
