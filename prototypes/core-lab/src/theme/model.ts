export const colorPairs = [
  "primary",
  "secondary",
  "accent",
  "background",
  "card",
  "popover",
  "muted",
  "destructive",
  "sidebar",
  "sidebar-primary",
  "sidebar-accent",
];
export const foregroundOf = (name: string) =>
  name === "background" ? "foreground" : name + "-foreground";
export const titleOf = (name: string) =>
  name
    .split("-")
    .map((s) => s[0]?.toUpperCase() + s.slice(1))
    .join(" ");
export const colorKeys = [
  ...colorPairs.flatMap((k) => [k, foregroundOf(k)]),
  "border",
  "input",
  "ring",
  ...Array.from({ length: 5 }, (_, i) => "chart-" + (i + 1)),
];
