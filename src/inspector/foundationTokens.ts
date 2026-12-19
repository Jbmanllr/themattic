import type { Tokens } from "@themattic/theme"

export const SHARED_PAINT_KEYS = [
  "tm-material-image",
  "tm-canvas-image",
  "tm-surface-image",
  "tm-page-image",
  "tm-chart-image",
] as const

export const SHARED_PAINT_LABELS: Readonly<Record<string, string>> = {
  "tm-surface-image": "Shared panels",
}

export const CHART_DOT_KEYS = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const

export type ColorTokenSpec = {
  readonly label: string
  readonly token: string
  readonly fallback?: (actual: Tokens) => string
}

export type ColorTokenGroup = {
  readonly title: string
  readonly defaultOpen?: boolean
  readonly showChartDots?: boolean
  readonly items: readonly ColorTokenSpec[]
}

export const tokenGroups: readonly ColorTokenGroup[] = [
  {
    title: "Base",
    defaultOpen: true,
    items: [
      { label: "Background", token: "background" },
      { label: "Foreground", token: "foreground" },
      { label: "Card", token: "card" },
      { label: "Card foreground", token: "card-foreground" },
      { label: "Popover", token: "popover" },
      { label: "Popover foreground", token: "popover-foreground" },
    ],
  },
  {
    title: "Brand & States",
    items: [
      { label: "Primary", token: "primary" },
      { label: "Primary foreground", token: "primary-foreground" },
      { label: "Secondary", token: "secondary" },
      { label: "Secondary foreground", token: "secondary-foreground" },
      { label: "Muted", token: "muted" },
      { label: "Muted foreground", token: "muted-foreground" },
      { label: "Accent", token: "accent" },
      { label: "Accent foreground", token: "accent-foreground" },
      { label: "Destructive", token: "destructive" },
      { label: "Destructive foreground", token: "destructive-foreground" },
    ],
  },
  {
    title: "Borders & Inputs",
    items: [
      { label: "Border", token: "border" },
      { label: "Input", token: "input" },
      { label: "Ring", token: "ring" },
    ],
  },
  {
    title: "Charts",
    showChartDots: true,
    items: [
      { label: "Chart 1", token: "chart-1" },
      { label: "Chart 2", token: "chart-2" },
      { label: "Chart 3", token: "chart-3" },
      { label: "Chart 4", token: "chart-4" },
      { label: "Chart 5", token: "chart-5" },
    ],
  },
  {
    title: "Sidebar",
    items: [
      { label: "Sidebar", token: "sidebar" },
      { label: "Sidebar foreground", token: "sidebar-foreground" },
      { label: "Sidebar primary", token: "sidebar-primary" },
      {
        label: "Sidebar primary foreground",
        token: "sidebar-primary-foreground",
      },
      { label: "Sidebar accent", token: "sidebar-accent" },
      {
        label: "Sidebar accent foreground",
        token: "sidebar-accent-foreground",
      },
      { label: "Sidebar border", token: "sidebar-border" },
      { label: "Sidebar ring", token: "sidebar-ring" },
    ],
  },
  {
    title: "Hover overrides",
    items: [
      {
        label: "Action primary hover",
        token: "tm-action-primary-hover",
        fallback: (a) => a["tm-zone-page-action-hover"] || a.primary || "",
      },
      {
        label: "Button primary hover",
        token: "tm-button-primary-hover",
        fallback: (a) =>
          a["tm-action-primary-hover"] ||
          a["tm-zone-page-action-hover"] ||
          a.primary ||
          "",
      },
      {
        label: "Action secondary hover",
        token: "tm-action-secondary-hover",
        fallback: (a) => a["tm-zone-page-hover"] || a.secondary || "",
      },
      {
        label: "Button secondary hover",
        token: "tm-button-secondary-hover",
        fallback: (a) =>
          a["tm-action-secondary-hover"] ||
          a["tm-zone-page-hover"] ||
          a.secondary ||
          "",
      },
      {
        label: "Action neutral hover",
        token: "tm-action-neutral-hover",
        fallback: (a) => a["tm-zone-page-hover"] || a.muted || "",
      },
      {
        label: "Outline hover",
        token: "tm-button-outline-hover",
        fallback: (a) =>
          a["tm-action-neutral-hover"] ||
          a["tm-zone-page-hover"] ||
          a.muted ||
          "",
      },
      {
        label: "Ghost hover",
        token: "tm-button-ghost-hover",
        fallback: (a) =>
          a["tm-action-neutral-hover"] ||
          a["tm-zone-page-hover"] ||
          a.muted ||
          "",
      },
      {
        label: "Action destructive hover",
        token: "tm-action-destructive-hover",
        fallback: (a) => a.destructive || "",
      },
      {
        label: "Button destructive hover",
        token: "tm-button-destructive-hover",
        fallback: (a) =>
          a["tm-action-destructive-hover"] || a.destructive || "",
      },
    ],
  },
]

const tokenGroupByKey = new Map<string, string>(
  tokenGroups.flatMap((group) =>
    group.items.map((item) => [item.token, group.title] as const)
  )
)

export function groupForToken(token: string): string {
  return tokenGroupByKey.get(token) ?? "Brand & States"
}

export const chartsAndStatusTokens: readonly ColorTokenSpec[] = [
  { label: "Chart 1", token: "chart-1" },
  { label: "Chart 2", token: "chart-2" },
  { label: "Chart 3", token: "chart-3" },
  { label: "Chart 4", token: "chart-4" },
  { label: "Chart 5", token: "chart-5" },
  { label: "Destructive", token: "destructive" },
  { label: "Destructive foreground", token: "destructive-foreground" },
  { label: "Muted", token: "muted" },
]

export const directOverrideTokens: readonly ColorTokenSpec[] = [
  { label: "Primary", token: "primary" },
  { label: "Primary foreground", token: "primary-foreground" },
  {
    label: "Action primary hover",
    token: "tm-action-primary-hover",
    fallback: (a) => a["tm-zone-page-action-hover"] || a.primary || "",
  },
  {
    label: "Button primary hover",
    token: "tm-button-primary-hover",
    fallback: (a) =>
      a["tm-action-primary-hover"] ||
      a["tm-zone-page-action-hover"] ||
      a.primary ||
      "",
  },
  {
    label: "Action neutral hover",
    token: "tm-action-neutral-hover",
    fallback: (a) => a["tm-zone-page-hover"] || a.muted || "",
  },
  { label: "Secondary", token: "secondary" },
  {
    label: "Action secondary hover",
    token: "tm-action-secondary-hover",
    fallback: (a) => a["tm-zone-page-hover"] || a.secondary || "",
  },
  { label: "Accent", token: "accent" },
  { label: "Background", token: "background" },
  { label: "Foreground", token: "foreground" },
]

export const DEFAULT_SERIF_STACK =
  'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif'
export const DEFAULT_MONO_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

export function fontChoices(stacks: readonly string[]) {
  const seen = new Set<string>()
  return stacks.flatMap((value) => {
    if (!value) return []
    const label =
      value === "var(--font-sans)"
        ? "Font sans"
        : value === "var(--font-serif)"
          ? "Font serif"
          : value === "var(--font-mono)"
            ? "Font mono"
            : value.split(",")[0].trim().replaceAll(/['"]/g, "")
    if (seen.has(label)) return []
    seen.add(label)
    return [{ value, label }]
  })
}
