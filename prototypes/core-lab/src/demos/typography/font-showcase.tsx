// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"

export function DemoFontShowcase() {
  return (
    <Card className="flex flex-1 flex-col">
      <CardHeader>
        <CardTitle>Font Showcase</CardTitle>
        <CardDescription>View theme fonts in different styles</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 overflow-hidden">
        <ScrollArea className="h-52 w-full @3xl:h-100">
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="mb-2 text-lg font-semibold text-muted-foreground">
                Sans-Serif
              </h3>
              <div className="flex flex-col gap-1 font-sans">
                <div className="line-clamp-1 text-base font-light">
                  Light Weight Text
                </div>
                <div className="line-clamp-1 text-base">
                  Regular Weight Text
                </div>
                <div className="line-clamp-1 text-base font-medium">
                  Medium Weight Text
                </div>
                <div className="line-clamp-1 text-base font-semibold">
                  Semibold Weight Text
                </div>
                <div className="line-clamp-1 text-base font-bold">
                  Bold Weight Text
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-muted-foreground">
                Serif
              </h3>
              <div className="flex flex-col gap-1 font-serif">
                <div className="line-clamp-1 text-base font-light">
                  Light Weight Text
                </div>
                <div className="line-clamp-1 text-base">
                  Regular Weight Text
                </div>
                <div className="line-clamp-1 text-base font-medium">
                  Medium Weight Text
                </div>
                <div className="line-clamp-1 text-base font-semibold">
                  Semibold Weight Text
                </div>
                <div className="line-clamp-1 text-base font-bold">
                  Bold Weight Text
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-muted-foreground">
                Monospace
              </h3>
              <div className="flex flex-col gap-1 font-mono">
                <div className="line-clamp-1 text-base font-light">
                  Light Weight Text
                </div>
                <div className="line-clamp-1 text-base">
                  Regular Weight Text
                </div>
                <div className="line-clamp-1 text-base font-medium">
                  Medium Weight Text
                </div>
                <div className="line-clamp-1 text-base font-semibold">
                  Semibold Weight Text
                </div>
                <div className="line-clamp-1 text-base font-bold">
                  Bold Weight Text
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
