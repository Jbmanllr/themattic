import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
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
];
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
            {[
              "",
              "[--_tm-zone-primary:initial] [--primary:#007e68] [--tm-action-primary-hover:#005441]",
              "[--tm-button-primary-hover:#d45220]",
            ].map((cls, i) => (
              <div className={cls} key={i}>
                <div className="flex items-center gap-2">
                  <Button>Button</Button>
                  <Badge render={<a href="#badge" />}>Badge</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
