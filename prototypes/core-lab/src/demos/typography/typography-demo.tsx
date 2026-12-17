// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { BlogPost } from "./blog-post"
import { DemoFontShowcase } from "./font-showcase"

export default function TypographyDemo() {
  return (
    <div className="relative grid grid-cols-1 gap-4 p-4 @xl:p-6 @3xl:grid-cols-9">
      <div className="min-w-0 @3xl:sticky @3xl:top-6 @3xl:col-span-3 @3xl:self-start">
        <DemoFontShowcase />
      </div>
      <div className="min-w-0 @3xl:col-span-6">
        <BlogPost />
      </div>
    </div>
  )
}
