import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import { parse as parseTsx } from "@babel/parser"
import { cn } from "cn"
import { convertSite } from "../gen/prepare.mjs"
import {
  SURFACE_HOSTS,
  surfaceHostByOwner,
  validateSurfaceHosts,
  zoneCss,
} from "../gen/zones.mjs"
import { sites } from "../src/sites.mjs"
import { applyFileRules, splitTokens } from "../src/tokens.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const stockDir = join(coreRoot, "stock")

describe("Canonical SURFACE_HOSTS registry and zoneCss (zones.mjs)", () => {
  it("binds dialog Surface tokens to drawer-popup and never drawer-content", () => {
    const css = zoneCss()
    assert.ok(
      css.includes('[data-slot="drawer-popup"]'),
      'Expected zoneCss() to bind [data-slot="drawer-popup"]'
    )
    assert.equal(
      css.includes('[data-slot="drawer-content"]'),
      false,
      'zoneCss() must not bind [data-slot="drawer-content"]'
    )
    const dialogBlock = css.match(
      /:where\(([^)]+)\):not\(\[data-tm-surface\]\),\s*\[data-tm-surface="dialog"\]/
    )
    assert.ok(dialogBlock, "Expected dialog Surface rule in zoneCss()")
    assert.ok(
      dialogBlock[1].includes('[data-slot="drawer-popup"]'),
      "Expected dialog Surface :where() selector to contain drawer-popup"
    )
  })

  it("classifies ContextMenuSubContent as shadow-only, NavigationMenuContent as zone-only, and DrawerContent on drawer-popup", () => {
    const subMenu = surfaceHostByOwner.get("ContextMenuSubContent")
    assert.deepEqual(
      {
        zone: subMenu?.zone,
        selector: subMenu?.selector,
        chrome: subMenu?.chrome,
        shadowToken: subMenu?.shadowToken,
      },
      {
        zone: "menu",
        selector: "context-menu-sub-content",
        chrome: "shadow-only",
        shadowToken: "submenu",
      }
    )

    const drawer = surfaceHostByOwner.get("DrawerContent")
    assert.equal(drawer?.zone, "dialog")
    assert.equal(drawer?.selector, "drawer-popup")
    assert.equal(drawer?.chrome, "panel")

    const navContent = SURFACE_HOSTS.find(
      (host) => host.owner === "NavigationMenuContent"
    )
    assert.equal(navContent?.zone, "menu")
    assert.equal(navContent?.selector, "navigation-menu-content")
    assert.equal(navContent?.chrome, "zone-only")
    assert.ok(
      typeof navContent?.note === "string" && navContent.note.length > 0,
      "Expected inline portal invariant note on NavigationMenuContent"
    )
    assert.equal(surfaceHostByOwner.has("NavigationMenuContent"), false)
  })

  it("fails closed on missing surfaces, unknown surfaces, automatic custom hosts, and duplicate transformed owners", () => {
    // Missing surface zone
    const withoutTooltip = SURFACE_HOSTS.filter(
      (host) => host.zone !== "tooltip"
    )
    assert.throws(
      () => validateSurfaceHosts(withoutTooltip),
      /Missing component host mapping for surface zone "tooltip"/
    )

    // Unknown surface zone
    assert.throws(
      () =>
        validateSurfaceHosts([
          ...SURFACE_HOSTS,
          { zone: "bogus", selector: "bogus-panel", chrome: "zone-only" },
        ]),
      /Unexpected surface host zone "bogus"/
    )

    // Opt-in custom surface cannot declare automatic hosts
    assert.throws(
      () =>
        validateSurfaceHosts([
          ...SURFACE_HOSTS,
          { zone: "custom", selector: "custom-panel", chrome: "zone-only" },
        ]),
      /Surface zone "custom" is opt-in only/
    )

    // Duplicate transformed host owner fails closed
    assert.throws(
      () =>
        validateSurfaceHosts([
          ...SURFACE_HOSTS,
          {
            zone: "menu",
            selector: "duplicate-menu",
            owner: "ContextMenuContent",
            chrome: "panel",
          },
        ]),
      /Duplicate transformed surface host owner "ContextMenuContent"/
    )

    // Transformed host without owner fails closed
    assert.throws(
      () =>
        validateSurfaceHosts([
          ...SURFACE_HOSTS,
          {
            zone: "menu",
            selector: "nameless-menu",
            chrome: "panel",
          },
        ]),
      /Transformed surface host .* must declare an owner/
    )

    // Multiple zone-only slots for one owner (like Sidebar) remain valid
    assert.doesNotThrow(() => validateSurfaceHosts(SURFACE_HOSTS))
  })
})

describe("Direct convertSite rule seam across all rule families (prepare.mjs)", () => {
  it("converts ContextMenuSubContent as shadow-only submenu elevation without duplicating tm-menu", () => {
    const expectedSubmenuShadow =
      "shadow-[shadow:var(--tm-submenu-shadow,var(--tm-menu-shadow,var(--tm-surface-shadow,var(--shadow-lg))))]"

    assert.deepEqual(
      convertSite(
        "context-menu.tsx",
        "ContextMenuSubContent/className",
        "shadow-lg"
      ),
      {
        key: "ContextMenuSubContent/className",
        remove: [],
        replace: {
          "shadow-lg": [expectedSubmenuShadow],
        },
        add: [],
      }
    )

    // Non-shadow site under a shadow-only owner produces no rule
    assert.equal(
      convertSite(
        "context-menu.tsx",
        "ContextMenuSubContent/className",
        "z-50"
      ),
      null
    )
  })

  it("merges ContextMenuContent and ContextMenuSubContent cleanly through cn() and honors caller overrides", () => {
    const stockSrc = readFileSync(join(stockDir, "context-menu.tsx"), "utf8")
    const stockSites = sites("context-menu.tsx", stockSrc)
    const contentSite = stockSites.find(
      (s) => s.key === "ContextMenuContent/cn"
    )
    const subSite = stockSites.find(
      (s) => s.key === "ContextMenuSubContent/className"
    )
    assert.ok(contentSite, "Expected ContextMenuContent/cn site in stock")
    assert.ok(subSite, "Expected ContextMenuSubContent/className site in stock")

    const contentRule = convertSite(
      "context-menu.tsx",
      contentSite.key,
      contentSite.value
    )
    const subRule = convertSite("context-menu.tsx", subSite.key, subSite.value)
    assert.ok(contentRule, "Expected rule for ContextMenuContent/cn")
    assert.ok(subRule, "Expected rule for ContextMenuSubContent/className")

    const applied = applyFileRules("context-menu.tsx", stockSrc, [
      contentRule,
      subRule,
    ])
    assert.deepEqual(applied.errors, [])
    assert.equal(applied.changed, 2)

    const syncedSites = sites("context-menu.tsx", applied.text)
    const syncedContent = syncedSites.find(
      (s) => s.key === "ContextMenuContent/cn"
    )
    const syncedSub = syncedSites.find(
      (s) => s.key === "ContextMenuSubContent/className"
    )
    assert.ok(syncedContent && syncedSub)

    const merged = cn(syncedContent.value, syncedSub.value)
    const mergedTokens = merged.split(/\s+/)
    assert.equal(
      mergedTokens.filter((t) => t === "tm-menu").length,
      1,
      `Expected tm-menu exactly once in merged classes, got: ${merged}`
    )
    assert.equal(
      mergedTokens.includes("shadow-lg"),
      false,
      "Stock shadow-lg must not survive cn() merge"
    )
    assert.ok(
      mergedTokens.includes(
        "shadow-[shadow:var(--tm-submenu-shadow,var(--tm-menu-shadow,var(--tm-surface-shadow,var(--shadow-lg))))]"
      ),
      `Expected submenu shadow cascade in merged classes, got: ${merged}`
    )

    // Trailing caller override wins cleanly through cn()
    const overriddenViaChain = cn(
      syncedContent.value,
      syncedSub.value,
      "shadow-none"
    )
    assert.ok(overriddenViaChain.split(/\s+/).includes("shadow-none"))
    assert.equal(
      overriddenViaChain.includes("--tm-submenu-shadow"),
      false,
      "Caller shadow-none must override submenu shadow cascade"
    )

    // Prop-spread override where caller className replaces subContent's default prop
    const overriddenViaProps = cn(syncedContent.value, "shadow-none")
    assert.ok(overriddenViaProps.split(/\s+/).includes("shadow-none"))
    assert.equal(
      overriddenViaProps.includes("--tm-menu-shadow"),
      false,
      "Caller shadow-none must override inherited menu shadow"
    )
  })

  it("leaves viewport-delegated NavigationMenuContent untouched while applying declarative panel overrides", () => {
    const navSrc = readFileSync(join(stockDir, "navigation-menu.tsx"), "utf8")
    const navSites = sites("navigation-menu.tsx", navSrc)
    const navContentSite = navSites.find(
      (s) => s.key === "NavigationMenuContent/cn"
    )
    assert.ok(navContentSite, "Expected NavigationMenuContent/cn site in stock")
    assert.equal(
      convertSite(
        "navigation-menu.tsx",
        navContentSite.key,
        navContentSite.value
      ),
      null
    )

    // Panel host declarative overrides: PopoverContent, HoverCardContent,
    // DropdownMenuContent, DropdownMenuSubContent, NavigationMenuPositioner
    const popover = convertSite(
      "popover.tsx",
      "PopoverContent/cn",
      "rounded-lg bg-popover p-2.5 text-sm shadow-md ring-1 ring-foreground/10"
    )
    assert.ok(popover)
    assert.deepEqual(popover.add, ["tm-menu"])
    assert.deepEqual(popover.replace["rounded-lg"], [
      "rounded-[var(--tm-popover-radius,var(--tm-menu-radius,var(--radius)))]",
    ])
    assert.match(popover.replace["p-2.5"][0], /^p-\[var\(--tm-popover-padding,/)

    const hoverCard = convertSite(
      "hover-card.tsx",
      "HoverCardContent/cn",
      "rounded-lg bg-popover p-2.5 text-sm shadow-md ring-1 ring-foreground/10"
    )
    assert.ok(hoverCard)
    assert.deepEqual(hoverCard.replace["rounded-lg"], [
      "rounded-[var(--tm-hover-card-radius,var(--tm-menu-radius,var(--radius)))]",
    ])
    assert.match(
      hoverCard.replace["p-2.5"][0],
      /^p-\[var\(--tm-popover-padding,/
    )

    const dropdown = convertSite(
      "dropdown-menu.tsx",
      "DropdownMenuContent/cn",
      "rounded-lg bg-popover p-1 shadow-md ring-1 ring-foreground/10"
    )
    assert.ok(dropdown)
    assert.deepEqual(dropdown.replace["ring-foreground/10"], [
      "ring-[color:var(--tm-dropdown-border,var(--tm-menu-border,var(--tm-surface-border,var(--_tm-zone-border,var(--border)))))]",
    ])

    const navPos = convertSite(
      "navigation-menu.tsx",
      "NavigationMenuPositioner/className",
      "rounded-lg bg-popover shadow ring-1 ring-foreground/10"
    )
    assert.ok(navPos)
    assert.deepEqual(navPos.add, ["tm-menu", "tm-navigation-popup"])
    assert.deepEqual(navPos.replace["rounded-lg"], [
      "rounded-[var(--tm-navigation-radius,var(--tm-menu-radius,var(--radius)))]",
    ])
    assert.deepEqual(navPos.replace["shadow"], [
      "shadow-[shadow:var(--tm-navigation-shadow,var(--tm-menu-shadow,var(--tm-surface-shadow,var(--shadow-sm))))]",
    ])

    // Non-popup helper sites sharing a panel host owner are skipped
    assert.equal(
      convertSite(
        "context-menu.tsx",
        "ContextMenuContent/className",
        "isolate z-50 outline-none"
      ),
      null
    )
    assert.equal(
      convertSite(
        "drawer.tsx",
        "DrawerContent/className",
        "pointer-events-none fixed inset-0 z-50 select-none"
      ),
      null
    )
    assert.equal(
      convertSite(
        "navigation-menu.tsx",
        "NavigationMenuPositioner/className",
        "relative size-full overflow-hidden"
      ),
      null
    )
  })

  it("handles focus, action, badge, and field rule families across 2-segment and 3-segment site keys", () => {
    // Focus (2-segment)
    const tabFocus = convertSite(
      "tabs.tsx",
      "TabsTrigger/cn",
      "focus-visible:ring-3 focus-visible:ring-ring/50"
    )
    assert.ok(tabFocus)
    assert.deepEqual(tabFocus.add, ["tm-focus"])
    assert.deepEqual(tabFocus.replace["focus-visible:ring-3"], [
      "focus-visible:ring-[length:var(--tm-compact-focus-width,var(--tm-focus-width))]",
    ])

    // Action (2-segment base + 3-segment variant with default -> primary + 3-segment size)
    const btnBase = convertSite(
      "button.tsx",
      "buttonVariants/base",
      "rounded-lg text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    )
    assert.ok(btnBase)
    assert.ok(btnBase.add.includes("tm-action"))
    assert.ok(btnBase.add.includes("tm-focus"))
    assert.deepEqual(btnBase.replace["outline-none"], ["tm-control-focus"])

    const btnDefault = convertSite(
      "button.tsx",
      "buttonVariants/variant/default",
      "bg-primary text-primary-foreground hover:bg-primary/80"
    )
    assert.ok(btnDefault)
    assert.ok(btnDefault.add.includes("tm-primary"))
    assert.match(
      btnDefault.replace["hover:bg-primary/80"][0],
      /--tm-button-primary-hover/
    )

    const btnSizeSm = convertSite(
      "button.tsx",
      "buttonVariants/size/sm",
      "h-7 px-2.5 text-[0.8rem]"
    )
    assert.ok(btnSizeSm)
    assert.match(btnSizeSm.replace["h-7"][0], /--tm-button-height-sm/)

    // Badge (2-segment base + 3-segment variant default -> primary)
    const badgeBase = convertSite(
      "badge.tsx",
      "badgeVariants/base",
      "h-5 px-2 text-xs font-medium rounded-4xl"
    )
    assert.ok(badgeBase)
    assert.match(badgeBase.replace["h-5"][0], /--tm-badge-height/)

    const badgeDefault = convertSite(
      "badge.tsx",
      "badgeVariants/variant/default",
      "bg-primary text-primary-foreground hover:bg-primary/80"
    )
    assert.ok(badgeDefault)
    assert.match(
      badgeDefault.replace["bg-primary"][0],
      /--tm-badge-primary-fill/
    )
    assert.match(
      badgeDefault.replace["hover:bg-primary/80"][0],
      /--tm-badge-primary-hover/
    )

    // Field (2-segment Input + 3-segment inputGroupButtonVariants/size/xs)
    const input = convertSite(
      "input.tsx",
      "Input/cn",
      "h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base md:text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    )
    assert.ok(input)
    assert.ok(input.add.includes("tm-field"))
    assert.ok(input.add.includes("tm-focus"))
    assert.deepEqual(input.replace["outline-none"], ["tm-control-focus"])

    const groupBtnXs = convertSite(
      "input-group.tsx",
      "inputGroupButtonVariants/size/xs",
      "h-6 rounded-[calc(var(--radius)-3px)]"
    )
    assert.ok(groupBtnXs)
    assert.match(groupBtnXs.replace["h-6"][0], /--tm-control-height-xs/)
  })
})

const NON_SURFACE_BG_OWNERS = new Set([
  "Command",
  "SelectScrollUpButton",
  "SelectScrollDownButton",
  "Calendar",
  "alertVariants",
  "attachmentVariants",
])

/**
 * Collect string literals from an AST subtree (for inspecting JSX `className`
 * values on a single opening element).
 *
 * @param {unknown} node
 * @param {string[]} out
 */
function collectLiteralStrings(node, out) {
  if (!node || typeof node !== "object") return
  const record = /** @type {Record<string, unknown>} */ (node)
  if (record.type === "StringLiteral" && typeof record.value === "string") {
    out.push(record.value)
  } else if (
    record.type === "TemplateLiteral" &&
    Array.isArray(record.expressions) &&
    record.expressions.length === 0 &&
    Array.isArray(record.quasis) &&
    record.quasis.length === 1
  ) {
    const quasi = record.quasis[0]?.value
    const value = quasi?.cooked ?? quasi?.raw
    if (typeof value === "string") out.push(value)
  }
  for (const [k, v] of Object.entries(record)) {
    if (
      k === "loc" ||
      k === "start" ||
      k === "end" ||
      k === "extra" ||
      k === "leadingComments" ||
      k === "trailingComments" ||
      k === "innerComments"
    ) {
      continue
    }
    if (Array.isArray(v)) {
      for (const item of v) collectLiteralStrings(item, out)
    } else if (v && typeof v === "object") {
      collectLiteralStrings(v, out)
    }
  }
}

/**
 * Scan all Stock TSX files for `(owner -> data-slot -> hasPanelBg)` and
 * every Stock owner whose class-list site contains bare `bg-popover` or `bg-card`.
 */
function scanStockSurfaces() {
  const stockFiles = readdirSync(stockDir)
    .filter((file) => file.endsWith(".tsx"))
    .sort()

  /** @type {Map<string, Map<string, boolean>>} */
  const slotsByOwner = new Map()
  /** @type {Set<string>} */
  const bgOwners = new Set()

  for (const file of stockFiles) {
    const src = readFileSync(join(stockDir, file), "utf8")
    const ast = parseTsx(src, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
      errorRecovery: false,
    })

    /**
     * @param {unknown} node
     * @param {string} owner
     */
    const visit = (node, owner = "module") => {
      if (!node || typeof node !== "object") return
      const record = /** @type {Record<string, unknown>} */ (node)
      let nextOwner = owner
      if (
        (record.type === "FunctionDeclaration" ||
          record.type === "VariableDeclarator") &&
        record.id &&
        typeof record.id === "object" &&
        /** @type {Record<string, unknown>} */ (record.id).type ===
          "Identifier" &&
        typeof (/** @type {Record<string, unknown>} */ (record.id).name) ===
          "string"
      ) {
        nextOwner = /** @type {string} */ (
          /** @type {Record<string, unknown>} */ (record.id).name
        )
      }

      if (
        record.type === "JSXOpeningElement" &&
        Array.isArray(record.attributes)
      ) {
        /** @type {string | null} */
        let slot = null
        let hasPanelBg = false
        for (const attr of record.attributes) {
          if (
            attr?.type !== "JSXAttribute" ||
            attr.name?.type !== "JSXIdentifier"
          ) {
            continue
          }
          if (attr.name.name === "data-slot") {
            if (attr.value?.type === "StringLiteral") {
              slot = attr.value.value
            } else if (
              attr.value?.type === "JSXExpressionContainer" &&
              attr.value.expression?.type === "StringLiteral"
            ) {
              slot = attr.value.expression.value
            }
          } else if (attr.name.name === "className") {
            /** @type {string[]} */
            const literals = []
            collectLiteralStrings(attr.value, literals)
            if (
              literals.some((str) => {
                const toks = splitTokens(str)
                return toks.includes("bg-popover") || toks.includes("bg-card")
              })
            ) {
              hasPanelBg = true
            }
          }
        }
        if (slot) {
          let ownerSlots = slotsByOwner.get(nextOwner)
          if (!ownerSlots) {
            ownerSlots = new Map()
            slotsByOwner.set(nextOwner, ownerSlots)
          }
          ownerSlots.set(slot, (ownerSlots.get(slot) ?? false) || hasPanelBg)
        }
      }

      for (const [k, v] of Object.entries(record)) {
        if (
          k === "loc" ||
          k === "start" ||
          k === "end" ||
          k === "extra" ||
          k === "leadingComments" ||
          k === "trailingComments" ||
          k === "innerComments"
        ) {
          continue
        }
        if (Array.isArray(v)) {
          for (const item of v) {
            if (item && typeof item === "object") visit(item, nextOwner)
          }
        } else if (v && typeof v === "object") {
          visit(v, nextOwner)
        }
      }
    }

    visit(ast.program)

    for (const site of sites(file, src)) {
      const toks = splitTokens(site.value)
      if (toks.includes("bg-popover") || toks.includes("bg-card")) {
        bgOwners.add(site.key.split("/")[0])
      }
    }
  }

  return { stockFiles, slotsByOwner, bgOwners }
}

describe("Bidirectional Stock-vs-SURFACE_HOSTS parity", () => {
  const { stockFiles, slotsByOwner, bgOwners } = scanStockSurfaces()
  const rulesDoc = JSON.parse(
    readFileSync(join(coreRoot, "rules.json"), "utf8")
  )

  it("verifies every bare data-slot in SURFACE_HOSTS exists in its declared Stock owner and panel slots own bg-popover/bg-card", () => {
    assert.ok(stockFiles.length > 0)
    assert.deepEqual(
      stockFiles,
      Object.keys(rulesDoc.upstream.components).sort()
    )
    for (const host of SURFACE_HOSTS) {
      if (!/^[a-z]/.test(host.selector)) continue
      assert.ok(
        host.owner,
        `Bare data-slot "${host.selector}" in SURFACE_HOSTS must declare a Stock owner`
      )
      const ownerSlots = slotsByOwner.get(host.owner)
      assert.ok(
        ownerSlots?.has(host.selector),
        `Expected Stock owner "${host.owner}" to declare data-slot="${host.selector}" (found: ${[...(ownerSlots?.keys() ?? [])].join(", ") || "none"})`
      )
      if (host.chrome === "panel") {
        assert.equal(
          ownerSlots.get(host.selector),
          true,
          `Panel host "${host.owner}" data-slot="${host.selector}" must be the element carrying bg-popover or bg-card`
        )
      }
    }
  })

  it("verifies every non-zone-only host in SURFACE_HOSTS emits at least one rule in rules.json", () => {
    const ruleOwners = new Set()
    for (const fileRules of Object.values(rulesDoc.files)) {
      for (const rule of fileRules) {
        ruleOwners.add(rule.key.split("/")[0])
      }
    }

    for (const host of SURFACE_HOSTS) {
      if (host.chrome === "zone-only") continue
      assert.ok(
        host.owner && ruleOwners.has(host.owner),
        `Expected transformed SURFACE_HOSTS entry "${host.owner}" (${host.chrome}) to emit at least one rule in rules.json`
      )
    }
  })

  it("enforces bidirectional parity between Stock bg-popover/bg-card owners, panel hosts, and the exact 6-owner non-surface allowlist", () => {
    const panelOwners = new Set(
      SURFACE_HOSTS.filter((host) => host.chrome === "panel").map(
        (host) => host.owner
      )
    )

    const unlisted = [...bgOwners]
      .filter(
        (owner) => !panelOwners.has(owner) && !NON_SURFACE_BG_OWNERS.has(owner)
      )
      .sort()
    assert.deepEqual(
      unlisted,
      [],
      `Unclassified Stock bg-popover/bg-card owners found: ${unlisted.join(", ")}`
    )

    const staleAllowlist = [...NON_SURFACE_BG_OWNERS]
      .filter((owner) => !bgOwners.has(owner))
      .sort()
    assert.deepEqual(
      staleAllowlist,
      [],
      `Stale entries in NON_SURFACE_BG_OWNERS no longer carry bg-popover/bg-card: ${staleAllowlist.join(", ")}`
    )

    const stalePanelHosts = [...panelOwners]
      .filter((owner) => !owner || !bgOwners.has(owner))
      .sort()
    assert.deepEqual(
      stalePanelHosts,
      [],
      `Panel hosts in SURFACE_HOSTS without bare bg-popover/bg-card in Stock: ${stalePanelHosts.join(", ")}`
    )

    // Ensure allowlist and panel hosts remain disjoint
    const overlap = [...NON_SURFACE_BG_OWNERS]
      .filter((owner) => panelOwners.has(owner))
      .sort()
    assert.deepEqual(overlap, [])
    assert.equal(NON_SURFACE_BG_OWNERS.size, 6)
  })
})
