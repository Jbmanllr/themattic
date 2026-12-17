// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { Benefits } from "./benefits"
import { FAQ } from "./faq"
import { Footer } from "./footer"
import { Hero } from "./hero"
import { Insights } from "./insights"
import { LogoStrip } from "./logo-strip"
import { Metrics } from "./metrics"
import { Nav } from "./nav"
import { Newsletter } from "./newsletter"
import { Pricing } from "./pricing"
import { Testimonials } from "./testimonials"

export default function MarketingDemo() {
  return (
    <div id="acme-home" className="flex flex-col">
      <Nav />
      <Hero />
      <LogoStrip />
      <Benefits />
      <Testimonials />
      <Metrics />
      <Pricing />
      <Insights />
      <FAQ />
      <Newsletter />
      <Footer />
    </div>
  )
}
