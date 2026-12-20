import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
const rows = [
  ["Theme only", "", "Uses the theme at rest and on hover."],
  [
    "Stock values as local classes",
    "h-8 rounded-lg px-2.5 text-sm",
    "These original utilities now win over the theme.",
  ],
  ["Local background", "bg-green-600", "The theme still controls hover."],
  ["Local hover", "hover:bg-rose-600", "Only the hover changes."],
  [
    "Original stock hover",
    "hover:bg-primary/80",
    "The original translucent hover wins too.",
  ],
  [
    "Shadow and ring",
    "shadow-none ring-2 ring-amber-500",
    "Tab to the button to inspect the focus ring.",
  ],
  [
    "Local geometry",
    "h-11 px-6 rounded-none font-bold",
    "Local height, padding, weight and corners.",
  ],
]
const scopedPairs: ReadonlyArray<{
  readonly id: string
  readonly surface?: "custom"
  readonly className: string
}> = [
  {
    id: "default",
    className: "flex flex-wrap items-center gap-2",
  },
  {
    id: "custom-surface",
    surface: "custom",
    className:
      "flex flex-wrap items-center gap-2.5 [--tm-zone-custom-primary:#007e68] [--tm-zone-custom-on-primary:#ffffff] [--tm-action-primary-hover:#005441]",
  },
  {
    id: "button-hover",
    className:
      "flex flex-wrap items-center gap-2 [--tm-button-primary-hover:#d45220]",
  },
]
export function Overrides() {
  return (
    <main className="mx-auto grid max-w-3xl gap-5 p-5">
      <Card>
        <CardHeader>
          <CardTitle>Local overrides</CardTitle>
          <CardDescription>
            Each row uses the same primary Button. Hover or tab through the
            examples.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-5">
            {rows.map(([label, classes, note], i) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
                key={label}
              >
                <div className="grid gap-1">
                  <b className="font-medium">{label}</b>
                  <code className="text-xs">{classes || "<Button />"}</code>
                  <span className="text-xs text-muted-foreground">{note}</span>
                </div>
                <Button data-case={i} className={classes}>
                  Preview
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Scoped tokens</CardTitle>
          <CardDescription>
            The second pair inherits its color and hover from a local section.
            The third sets a button-only hover.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-6">
            {scopedPairs.map((pair) => (
              <div
                className={pair.className}
                data-tm-surface={pair.surface}
                key={pair.id}
              >
                <Button>Button</Button>
                <Badge render={<a href="#badge" />}>Badge</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
