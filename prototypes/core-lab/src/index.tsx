import { demoRoute } from "./demoRoutes";
import { DemoNavigation, pages } from "./DemoNavigation";
import { PreviewStage } from "./PreviewStage";
import { MaterialPaint } from "./MaterialPaint";
import { glassScope, paintTargets } from "./paintTargets";
import { wcagContrast, parse } from "culori";
import { Percent, Spacing } from "./Sizing";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Toggle } from "@/components/ui/toggle";
import { Picker, choices } from "./Picker";
import { Scale, Segments } from "./StudioControls";
import { z } from "zod";
import { ShadowEditor } from "./ShadowEditor";
import { Changes } from "./Changes";
import defaults from "../tools/zone-defaults.json";
import { ColorPanel } from "./ColorPanel";
import { ColorDemo, type Selection } from "./ColorDemo";
import { ColorFiles } from "./ColorFiles";
import {
  seedPlans,
  resolveTheme,
  backdropRules,
  profilesSchema,
} from "./colorTheme";
import { planSchema, type Surface, type Role } from "./chroma";
import { useTimeline } from "./useTimeline";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CodeXml,
  Copy,
  Download,
  FileUp,
  Layers,
  Moon,
  PanelRight,
  RotateCcw,
  Undo2,
  Redo2,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import {
  themes,
  css,
  empty,
  fromCss,
  tokenValue,
  isColorToken,
  needsMode,
  isGlassTint,
  isAxis,
  hex,
  suffix,
  type Theme,
} from "./editor";
import { arc, bars, dots, frost, glass, gradientBars } from "./finishes";
import keys from "./keys.json";
import paletteData from "./palettes.json";
const palettes: Record<string, Theme> = paletteData;
import coverage from "./coverage.json";
import profileData from "./profiles.json";
import { Collection, featured } from "./Collection";
import "./studio.css";

const profiles = profilesSchema.parse(profileData);
const featuredNames = new Set<string>(featured);
const originals = Object.keys(themes)
  .filter((n) => !featuredNames.has(n))
  .sort((a, b) =>
    a === "Linear" ? -1 : b === "Linear" ? 1 : a.localeCompare(b),
  );
const defaultName = originals[0] ?? featured[0];
const typefaces = Array.from(
  new Set(
    Object.values(themes)
      .flatMap(({ light }) => [
        light["font-sans"],
        light["font-serif"],
        light["font-mono"],
        light["tm-heading-font"],
      ])
      .filter((v) => v && !v.startsWith("var(")),
  ),
);

function fontChoices(stacks: string[]) {
  // Prefer the active stack, including its fallbacks, for each family.
  const seen = new Set<string>();
  return stacks.flatMap((value) => {
    if (!value) return [];
    const label =
      value === "var(--font-sans)"
        ? "Body font"
        : value === "var(--font-serif)"
          ? "Theme serif"
          : value === "var(--font-mono)"
            ? "Theme mono"
            : value.split(",")[0].trim().replaceAll(/['"]/g, "");
    if (seen.has(label)) return [];
    seen.add(label);
    return [{ value, label }];
  });
}
const modes = ["light", "dark"] as const;
const savedTokens = z.record(z.string(), z.string());
const savedTheme = z.object({ light: savedTokens, dark: savedTokens });
const recipes = z.strictObject({
  enabled: z.boolean(),
  light: planSchema.optional(),
  dark: planSchema.optional(),
});
const savedDraft = z.strictObject({
  recipes: z
    .record(
      z.string().refine((k) => k === "default" || Object.hasOwn(palettes, k)),
      recipes,
    )
    .optional(),
  name: z.string(),
  palette: z.string(),
  mode: z.enum(modes),
  edits: savedTheme,
  custom: savedTheme.nullable(),
  links: z
    .object({ spacing: z.boolean(), padding: z.boolean(), gap: z.boolean() })
    .partial()
    .optional(),
});
type Draft = z.infer<typeof savedDraft>;
function project(draft: Draft) {
  return JSON.stringify(
    { format: "themattic.core", version: 1, draft },
    null,
    2,
  );
}
function importProject(text: string) {
  const parsed = z
    .strictObject({
      format: z.literal("themattic.core"),
      version: z.literal(1),
      draft: savedDraft,
    })
    .safeParse(JSON.parse(text));
  if (!parsed.success)
    throw Error("Invalid project, color reference or unsupported version.");
  const { draft } = parsed.data;
  if (
    (draft.custom
      ? draft.name !== "Imported"
      : !Object.hasOwn(themes, draft.name)) ||
    (draft.palette && !Object.hasOwn(palettes, draft.palette))
  )
    throw Error("Unknown theme or palette.");
  for (const data of [draft.edits, draft.custom]) {
    if (!data) continue;
    for (const m of modes)
      for (const [k, v] of Object.entries(data[m]))
        if (!tokenValue(k, v)) throw Error("Invalid token --" + k);
  }
  if (
    draft.custom &&
    (!draft.custom.light.primary ||
      !draft.custom.light.background ||
      !draft.custom.dark.background)
  )
    throw Error("Incomplete imported theme.");
  return draft;
}
const emptyDraft = (): Draft => ({
  name: defaultName,
  palette: "",
  mode: "dark",
  edits: empty(),
  custom: null,
});
function load() {
  try {
    const raw = localStorage.getItem("tm-core-draft");
    if (!raw) return { draft: emptyDraft(), message: "" };
    const draft = savedDraft.parse(JSON.parse(raw));
    if (
      draft.custom
        ? draft.name !== "Imported"
        : !Object.hasOwn(themes, draft.name)
    )
      throw Error("Unknown theme");
    if (draft.palette && !Object.hasOwn(palettes, draft.palette))
      draft.palette = "";
    let message = "";
    for (const theme of [draft.edits, draft.custom]) {
      if (!theme) continue;
      for (const m of modes) {
        for (const [k, v] of Object.entries(theme[m])) {
          const value = tokenValue(k, v);
          if (value) theme[m][k] = value;
          else {
            delete theme[m][k];
            message = "Invalid CSS was removed from the saved draft.";
          }
        }
      }
    }
    return { draft, message };
  } catch {
    return {
      draft: emptyDraft(),
      message: `Could not load the saved draft. Previewing ${defaultName}.`,
    };
  }
}
const download = "themattic-core-0.1.0-proto.1.tgz";
const install =
  "pnpm add -D ./" +
  download +
  "\npnpm exec themattic sync --from stock --out src/components/ui\npnpm exec themattic sync --check";
const intro =
  '@import "tailwindcss";\n@import "tw-animate-css";\n@import "shadcn/tailwind.css";\n@import "@themattic/core";\n@import "./theme.css";';
const initialPanel = new URLSearchParams(location.search).get("panel");
const openSurfaces = initialPanel === "surfaces";
const openMaterials = initialPanel === "materials";
function showControls(el: HTMLDivElement | null) {
  el?.scrollIntoView({ block: "start" });
}
function Studio() {
  const [initial] = useState(load);
  const { draft, setDraft, undo, redo } = useTimeline(initial.draft);
  const [selection, choose] = useState<Selection>({
    zone: "page",
    key: "control",
  });
  const [original, compare] = useState(false);
  const [host, mount] = useState<HTMLElement | null>(null);
  const [pixels, setPixels] = useState<Record<string, number>>({});
  const historyByTheme = useRef(new Map<string, Draft>());
  const { name, edits, mode, custom } = draft;
  const [browsing, browse] = useState(location.hash === "#Themes");
  const [route, show] = useState(() =>
    demoRoute(location.hash.slice(1), pages),
  );
  const page = route.split("/")[0];
  const [section, open] = useState(
    openMaterials
      ? "Materials"
      : page === "Colors"
        ? "Colors & hover"
        : page === "Motifs"
          ? "Finish"
          : openSurfaces
            ? "Surfaces"
            : "Controls",
  );
  const [activeToken, indicate] = useState("");
  const [size, selectSize] = useState("default");
  const [paint, setPaint] = useState(
    () =>
      paintTargets.find((t) => t.key === "tm-surface-image") ?? paintTargets[0],
  );
  const [segmentScope, setSegmentScope] = useState("");
  const [scope, setScope] = useState("Family");
  const [expanded, enlarge] = useState(false);
  const [hidden, hide] = useState(
    () => innerWidth <= 820 && !openSurfaces && !openMaterials,
  );
  const [term, search] = useState("");
  const [panel, setPanel] = useState("CSS");
  const [error, warn] = useState(initial.message);
  const [copied, copy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const source = custom || themes[name];
  const base: Theme = { light: { ...source.light }, dark: { ...source.dark } };
  // A global edit replaces the preset's fixed corners. Explicit component
  // edits are merged afterwards and keep priority, including on export.
  if (!custom && edits.light.radius) {
    for (const [key, value] of Object.entries(base.light)) {
      if (
        key.endsWith("-radius") &&
        key !== "tm-frame-radius" &&
        !value.includes("var(")
      )
        base.light[key] = "var(--radius)";
    }
    base.light["tm-slider-radius"] ??= "var(--radius)";
  }
  const colors = palettes[draft.palette];
  if (colors)
    for (const m of modes) {
      for (const key of Object.keys(base[m])) {
        if (key.startsWith("tm-zone-")) delete base[m][key];
        if (
          /^tm-.*-(hover|border|fill|primary|foreground|edge|base|focus|color)$/.test(
            key,
          ) &&
          /^(#|lch\(|oklch\(|rgb[ab]?\(|hsl)/i.test(base[m][key])
        )
          delete base[m][key];
      }
      // Palette swaps remove measured stroke colors. Restore the normal
      // border and shadow path when there is no contour layer to draw.
      for (const key of [
        "tm-layer-content",
        "tm-layer-base-shadow",
        "tm-layer-base-border",
      ])
        delete base[m][key];
      Object.assign(base[m], colors[m]);
    }
  const recipeId = draft.palette || "default";
  const recipe = draft.recipes?.[recipeId];
  const otherMode = mode === "light" ? "dark" : "light";
  const profile = colors || custom ? undefined : profiles[name];
  const contextual = !!profile;
  const enabled = recipe?.enabled ?? contextual;
  const seeds = seedPlans(base, profile);
  const plans = {
    light: { ...seeds.light, ...recipe?.light },
    dark: { ...seeds.dark, ...recipe?.dark },
  };
  function colorChange(changes: Partial<z.infer<typeof recipes>>) {
    const recipes = { ...draft.recipes };
    const next = { enabled, ...recipe, ...changes };
    // Calibration belongs to the preset. Keep saved edits portable.
    for (const m of modes) {
      const changed = next[m];
      if (!changed) continue;
      const { curve: _curve, ...values } = changed;
      const { curve: _baseline, ...initial } = seeds[m];
      if (JSON.stringify(values) === JSON.stringify(initial)) delete next[m];
      else next[m] = values;
    }
    if (next.enabled === contextual && !next.dark && !next.light)
      delete recipes[recipeId];
    else recipes[recipeId] = next;
    setDraft({ ...draft, recipes });
    compare(false);
  }
  function inspect(zone: Surface, key: Role) {
    choose({ zone, key });
    if (!enabled) return;
    open("Colors & hover");
    search("");
    hide(false);
    enlarge(false);
    requestAnimationFrame(() => {
      document
        .querySelector(".color-panel .cp-inspect")
        ?.scrollIntoView({ block: "start" });
      if (innerWidth <= 600)
        host
          ?.querySelector('[data-tm-surface="' + zone + '"]')
          ?.scrollIntoView({ block: "center" });
    });
  }
  const t = resolveTheme(base, edits, enabled ? plans : null);
  const directColors = Object.keys(edits[mode]).filter(isColorToken);
  for (const k of Object.keys(edits.light)) {
    if (needsMode(k) && !Object.hasOwn(t.dark, k))
      t.dark[k] =
        enabled && defaults.zoneDefaults.includes(k)
          ? "initial"
          : base.light[k] || "initial";
  }
  const actual = Object.fromEntries(
    Object.entries(
      mode === "light" ? t.light : { ...t.light, ...t.dark },
    ).filter(([, v]) => v !== "initial"),
  );
  const localGlass = glassScope(paint);
  const paletteInk = colors && !enabled && parse(actual["primary-foreground"]);
  const paletteFill = colors && !enabled && parse(actual.primary);
  const paletteScore =
    paletteInk &&
    paletteFill &&
    (paletteInk.alpha ?? 1) === 1 &&
    (paletteFill.alpha ?? 1) === 1
      ? wcagContrast(paletteInk, paletteFill)
      : undefined;
  function targetMode(k: string) {
    return needsMode(k) || Object.hasOwn(source.dark, k) ? mode : "light";
  }
  const sheet = css(t);
  const previewSheet =
    page === "Colors" && (original || !enabled)
      ? css(resolveTheme(base, empty(), original ? seeds : plans))
      : page === "Primitives" && enabled
        ? sheet + "\n" + backdropRules(plans[mode], mode, actual)
        : sheet;
  const count =
    Object.keys(edits.light).length +
    Object.keys(edits.dark).length +
    Number(!!colors) +
    Object.keys(draft.recipes || {}).length;

  function edit(k: string, v: string) {
    write({ [k]: v });
  }
  function write(changes: Record<string, string>) {
    const next = empty();
    for (const [key, value] of Object.entries(changes)) {
      const checked = value ? tokenValue(key, value, true) : "";
      if (checked === undefined) {
        warn("Invalid CSS value for --" + key);
        return;
      }
      // An imported axis is explicit in the original sheet. The CSS-wide
      // initial value re-enables var() fallback without rewriting that sheet.
      next[targetMode(key)][key] =
        !checked && isAxis(key) && (base.light[key] || base.dark[key])
          ? "initial"
          : checked;
    }
    warn("");
    setDraft((prev) => {
      const edits = {
        light: { ...prev.edits.light },
        dark: { ...prev.edits.dark },
      };
      for (const m of modes)
        for (const [key, value] of Object.entries(next[m])) {
          if (value) edits[m][key] = value;
          else delete edits[m][key];
        }
      return { ...prev, edits };
    });
  }
  const sizing = { tokens: actual, pixels, reset, write };
  function apply() {
    const doc = frame.current?.contentDocument;
    if (!doc?.head) return;
    let style = doc.querySelector("#theme");
    if (!style) {
      style = doc.createElement("style");
      style.id = "theme";
      doc.head.append(style);
    }
    style.textContent = previewSheet;
    doc.documentElement.classList.toggle("dark", mode === "dark");
    doc.documentElement.toggleAttribute("data-tm-contextual", enabled);
    // Resolve formulas in the preview's own root scope. Read all values
    // together so a slider gesture does not relayout between individual fields.
    const probes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-length]"),
      (node) => {
        const probe = doc.createElement("span");
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none";
        const value = node.dataset.length ?? "";
        probe.style.marginLeft = value;
        return { probe, value };
      },
    );
    const lengths: Record<string, number> = {};
    if (section === "Global scale") {
      const root = getComputedStyle(doc.documentElement);
      lengths["1rem"] = parseFloat(root.fontSize);
      for (const key of [
        "spacing",
        "tm-spacing-x",
        "tm-spacing-y",
        "tm-padding-x",
        "tm-padding-y",
        "tm-gap-x",
        "tm-gap-y",
      ]) {
        if (!root.getPropertyValue("--" + key).trim()) continue;
        const value = "var(--" + key + ")";
        const probe = doc.createElement("span");
        probe.style.cssText =
          "position:absolute;visibility:hidden;pointer-events:none;margin-left:" +
          value;
        probes.push({ probe, value });
      }
    }
    if (probes.length) {
      doc.documentElement.append(...probes.map(({ probe }) => probe));
      for (const { probe, value } of probes) {
        const distance = getComputedStyle(probe).marginLeft;
        if (probe.style.marginLeft && distance.endsWith("px"))
          lengths[value] = parseFloat(distance);
      }
      for (const { probe } of probes) probe.remove();
    }
    setPixels(lengths);
  }
  useLayoutEffect(apply, [
    previewSheet,
    mode,
    page,
    scope,
    size,
    section,
    term,
  ]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !(e.metaKey || e.ctrlKey) ||
        e.key.toLowerCase() !== "z" ||
        e.altKey ||
        e.defaultPrevented
      )
        return;
      if (
        e.target instanceof Element &&
        e.target.closest("input,textarea,[contenteditable=true]")
      )
        return;
      e.preventDefault();
      (e.shiftKey ? redo : undo)?.();
    }
    window.addEventListener("keydown", shortcut);
    const child = frame.current?.contentWindow;
    child?.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
      child?.removeEventListener("keydown", shortcut);
    };
  }, [undo, redo, host]);
  useEffect(() => {
    if (initial.message && draft === initial.draft) return;
    try {
      localStorage.setItem("tm-core-draft", JSON.stringify(draft));
    } catch {
      /* Storage is optional. */
    }
  }, [draft, initial]);
  const followPage = useEffectEvent((next: string) => navigate(next));
  useEffect(() => {
    function restorePage() {
      const id = location.hash.slice(1);
      followPage(id === "Themes" ? id : demoRoute(id, pages));
    }
    function pick(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow
      )
        return;
      if (["Product", "Catalog", "FAQ"].includes(e.data?.shopPage)) {
        followPage(e.data.shopPage);
        return;
      }
      if (!["xs", "sm", "default", "lg"].includes(e.data?.size)) return;
      selectSize(e.data.size);
      setScope("Button");
      open("Controls");
      hide(false);
      search("");
    }
    window.addEventListener("message", pick);
    window.addEventListener("hashchange", restorePage);
    return () => {
      window.removeEventListener("message", pick);
      window.removeEventListener("hashchange", restorePage);
    };
  }, []);
  function navigate(p: string) {
    browse(p === "Themes");
    if (p !== (location.hash.slice(1) || "Overview"))
      history.pushState(null, "", "#" + p);
    if (p === "Themes") return;
    if (p !== route) mount(null);
    if (p === "Motifs") {
      open("Finish");
      search("");
    }
    if (p === "Colors") {
      open("Colors & hover");
      search("");
      if (innerWidth > 820) hide(false);
    }
    show(p);
  }
  function change(next: string) {
    if (browsing) navigate(route);
    if (next === name) return;
    compare(false);
    historyByTheme.current.set(name, draft);
    setDraft({
      ...(historyByTheme.current.get(next) || emptyDraft()),
      mode,
      name: next,
    });
  }
  function group(label: string, body: ReactNode) {
    const active = section === label;
    return (
      <Collapsible
        render={<section />}
        open={active}
        onOpenChange={(next) => open(next ? label : "")}
      >
        <CollapsibleTrigger
          render={<Button variant="ghost" className="fold" />}
        >
          {label}
          <ChevronRight data-icon="inline-end" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div
            ref={
              label === "Surfaces" || label === "Materials"
                ? showControls
                : undefined
            }
            className="fields"
          >
            {body}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }
  function reset(k: string) {
    const target = targetMode(k);
    return (isAxis(k) ? !!actual[k] : Object.hasOwn(edits[target], k)) ? (
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={"Reset --" + k}
        title={"Reset --" + k}
        className="revert"
        onClick={() => edit(k, "")}
      >
        <RotateCcw size={12} />
      </Button>
    ) : null;
  }
  function paintLink(key: string, label: string) {
    const target = paintTargets.find((item) => item.key === key);
    if (!target) return null;
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setPaint(target);
          open("Materials");
        }}
      >
        {label} <ChevronRight data-icon="inline-end" />
      </Button>
    );
  }
  const frameShape =
    actual["tm-frame-shape"] ?? (actual["tm-finish-cut"] ? "cut" : "auto");
  const frameEnabled = ["card", "dialog"].some(
    (part) =>
      (actual["tm-" + part + "-frame"] ?? actual["tm-finish-frame"]) ===
      "block",
  );
  const allFramesOff =
    actual["tm-card-frame"] === "none" && actual["tm-dialog-frame"] === "none";
  const gradientFrame =
    !!actual["tm-frame-image"] && actual["tm-frame-image"] !== "none";
  function finishChoice(
    label: string,
    key: string,
    options: Record<string, string>,
    fallback = "none",
  ) {
    const value = actual[key] ?? fallback;
    const items = Object.entries(options).map(([label, value]) => ({
      label,
      value,
    }));
    const selected = items.find((item) => item.value === value);
    return (
      <div
        className="line"
        title={"--" + key}
        onFocusCapture={() => indicate(key)}
      >
        <Label htmlFor={key}>{label}</Label>
        {reset(key)}
        <Picker
          key={key}
          id={key}
          label={label}
          value={selected?.value ?? null}
          placeholder="Custom"
          items={items}
          onChange={(v) => {
            if (
              key === "tm-page-image" &&
              v === dots &&
              !actual["tm-page-period"]
            ) {
              write({ [key]: v, "tm-page-period": "4px" });
              return;
            }
            edit(
              key,
              v === "initial" && !base.light[key] && !base.dark[key] ? "" : v,
            );
          }}
        />
      </div>
    );
  }
  function field(
    label: string,
    k: string,
    fallback = "",
    kind: "color" | "length" | "text" = "length",
    limit = 64,
  ) {
    const raw = actual[k] || fallback;
    const shared = actual[k] === undefined;
    const colorKey =
      kind === "color" && /^var\(--([a-z0-9-]+)\)$/.exec(raw)?.[1];
    const unit = k.endsWith("-opacity") ? "%" : "px";
    const simple =
      (unit === "%" && /^([0-9.]+%)$/.test(raw)) || /^([0-9.]+px|0)$/.test(raw);
    // Only root-relative lengths are measurable without a particular specimen.
    const relative =
      /(?:^|[0-9.])(?:em|ex|ch|cap|ic|lh|cqw|cqh|cqi|cqb|cqmin|cqmax)\b/i.test(
        raw,
      );
    const measure =
      kind === "length" && !simple && !!raw && !raw.includes("%") && !relative;
    const number = simple ? parseFloat(raw) : pixels[raw];
    const slider =
      kind === "length" && Number.isFinite(number) && number < 9999;
    const linked = shared || raw.includes("var(");
    const resolved = measure && slider ? Number(number.toFixed(3)) + "px" : "";
    const display = shared ? "" : linked && resolved ? resolved : raw;
    const info = [
      "--" + k,
      ...(relative
        ? ["Depends on the component. Edit the CSS value directly."]
        : []),
      ...(linked && raw ? ["Follows " + raw] : []),
      ...(resolved ? [resolved] : []),
      ...(Object.hasOwn(source.dark, k) ? [mode + " mode"] : []),
    ].join(" · ");
    return (
      <div
        key={k}
        className={slider ? "line measured" : "line"}
        title={info}
        data-length={measure ? raw : undefined}
        onFocusCapture={() => indicate(k)}
        onPointerDownCapture={() => indicate(k)}
      >
        <Label htmlFor={k}>
          {label}
          {/* A drag can detach a formula. Keep the marker's footprint. */}
          {(slider || (linked && raw)) && (
            <span
              className={cn("linked", !(linked && raw) && "invisible")}
              title={info}
              aria-hidden="true"
            >
              {" "}
              ↗
            </span>
          )}
        </Label>
        {reset(k)}
        {kind === "color" && (
          <Input
            type="color"
            aria-label={label + " picker"}
            value={hex((colorKey && actual[colorKey]) || raw)}
            onChange={(e) => edit(k, e.target.value)}
          />
        )}
        {slider && (
          <Scale
            label={label}
            max={Math.max(limit, Math.ceil(number))}
            step={k === "tm-input-gap" || (number * 2) % 1 !== 0 ? 0.25 : 0.5}
            value={number}
            onChange={(v) => edit(k, v + unit)}
          />
        )}
        <Input
          type="text"
          className={(shared ? "inherited " : "") + (slider ? "number" : "")}
          id={k}
          key={JSON.stringify([k, raw, mode])}
          defaultValue={display}
          ref={(input) => {
            // A late measurement must never replace a field under the cursor.
            if (
              input &&
              input !== document.activeElement &&
              input.value !== display
            )
              input.value = display;
          }}
          placeholder={shared && resolved ? resolved : fallback || "inherit"}
          onFocus={(e) => {
            e.currentTarget.value = actual[k] || "";
            e.currentTarget.select();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = actual[k] || "";
              e.currentTarget.blur();
            }
          }}
          onBlur={(e) => {
            const value = e.target.value.trim();
            e.target.value = display;
            if (value !== (actual[k] || "")) edit(k, value);
          }}
        />
      </div>
    );
  }
  const part = scope === "Family" ? "control" : scope.toLowerCase();
  const unit = suffix(size);
  const height = "tm-" + part + "-height" + unit;
  const corner = "tm-" + part + "-radius" + (scope === "Family" ? "" : unit);
  const padding =
    "tm-" + (scope === "Family" ? "action" : part) + "-padding" + unit;
  const endPadding = "tm-select-padding-end" + unit;
  const cornerFallback =
    actual["tm-" + part + "-radius"] ||
    (scope === "Button" && actual["tm-action-radius" + unit]) ||
    actual["tm-control-radius"] ||
    "var(--tm-control-radius)";
  const padFallback =
    scope === "Button" || scope === "Family"
      ? (scope === "Button" && actual["tm-button-padding"]) ||
        actual["tm-action-padding" + unit] ||
        actual["tm-action-padding"] ||
        "var(--tm-action-padding)"
      : (scope === "Select" && actual["tm-select-padding"]) ||
        actual["tm-field-padding"] ||
        "var(--tm-field-padding)";
  const available =
    scope === "Input"
      ? ["default"]
      : scope === "Select"
        ? ["sm", "default"]
        : ["xs", "sm", "default", "lg"];
  const allKeys = [
    ...new Set([
      ...Object.keys(t.light),
      ...Object.keys(t.dark),
      ...keys,
      "font-sans",
    ]),
  ]
    .filter((k) => !k.startsWith("tm-zone-"))
    .sort();
  const results = allKeys.filter((k) =>
    ("--" + k).includes(term.trim().toLowerCase()),
  );
  function exportPanel(next: string) {
    setPanel(next);
    setExportOpen(true);
  }
  return (
    <div
      className={
        "shell " +
        (browsing ? "browsing " : page === "Colors" ? "with-colors " : "") +
        (hidden ? "closed " : "") +
        (expanded ? "full" : "")
      }
    >
      <header className="top">
        <div className="brand">
          <svg
            width="26"
            height="26"
            viewBox="0 0 26 26"
            fill="none"
            aria-hidden="true"
          >
            <path d="M2 5 13 1l11 4-11 5Z" fill="#c5caff" />
            <path d="m2 9 11 5 11-5v5l-11 5-11-5Z" fill="#959eff" />
            <path d="m2 17 11 5 11-5v4l-11 5-11-5Z" fill="#606ae2" />
          </svg>
          <strong>Themattic</strong>
        </div>
        <Picker
          label="Theme"
          value={name}
          onChange={change}
          className="themePick"
          items={choices([
            ...(custom || historyByTheme.current.has("Imported")
              ? ["Imported"]
              : []),
            ...originals,
            ...featured,
          ])}
        >
          <i
            aria-hidden
            data-edited={count > 0 || undefined}
            style={{ background: actual.primary }}
          />
        </Picker>
        <ToggleGroup
          size="sm"
          className="mode"
          aria-label="Color mode"
          value={[mode]}
          onValueChange={([next]) => {
            if (next === "light" || next === "dark")
              setDraft({ ...draft, mode: next });
          }}
        >
          {modes.map((m) => (
            <ToggleGroupItem key={m} value={m} title={m} aria-label={m}>
              {m === "light" ? <Sun /> : <Moon />}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="spacer" />
        <a
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "standalone",
          )}
          title="Open standalone Linear example"
          href={"/consumer.html?" + mode}
          target="_blank"
          rel="noopener"
        >
          Linear standalone <ArrowUpRight data-icon="inline-end" />
        </a>
        <Button
          size="icon-sm"
          variant="ghost"
          className="icon"
          aria-label="Import theme CSS"
          title="Import a CSS theme or Themattic JSON project"
          onClick={() => file.current?.click()}
        >
          <FileUp />
        </Button>
        <Input
          hidden
          className="hidden"
          aria-label="Theme CSS file"
          ref={file}
          type="file"
          accept=".css,.json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            try {
              const text = await f.text();
              const incoming: Draft = f.name.toLowerCase().endsWith(".json")
                ? importProject(text)
                : {
                    name: "Imported",
                    mode,
                    edits: empty(),
                    palette: "",
                    custom: fromCss(text),
                  };
              historyByTheme.current.set(name, draft);
              setDraft(incoming);
              compare(false);
              warn("");
            } catch (err) {
              warn(String(err));
            }
          }}
        />
        <Button className="cta" onClick={() => exportPanel("CSS")}>
          <CodeXml data-icon="inline-start" /> Export
        </Button>
        <Toggle
          size="sm"
          className="icon"
          aria-label="Toggle inspector"
          title="Toggle inspector"
          disabled={browsing}
          pressed={!hidden && !browsing}
          onPressedChange={(visible) => hide(!visible)}
        >
          <PanelRight />
        </Toggle>
      </header>
      <PreviewStage
        navigation={
          <DemoNavigation
            page={browsing ? "Themes" : page}
            navigate={navigate}
          />
        }
        expanded={expanded}
        enlarge={enlarge}
        notice={
          error && (
            <Button variant="ghost" onClick={() => warn("")}>
              {error} ×
            </Button>
          )
        }
        collection={
          browsing && (
            <Collection
              mode={mode}
              current={name}
              onPick={change}
              originals={originals}
              page={page}
            />
          )
        }
      >
        <iframe
          key={route}
          title="Live preview"
          ref={frame}
          onLoad={(event) => {
            apply();
            if (page === "Colors")
              mount(
                event.currentTarget.contentDocument?.getElementById("root") ??
                  null,
              );
          }}
          src={"/preview.html?" + route}
        />
        {page === "Colors" &&
          host &&
          createPortal(
            <ColorDemo
              mode={mode}
              plan={plans[mode]}
              initial={seeds[mode]}
              selection={selection}
              select={inspect}
              original={original}
              compare={compare}
              enabled={enabled}
              enable={() => colorChange({ enabled: true })}
              other={plans[otherMode]}
              otherSeed={seeds[otherMode]}
              switchMode={() => setDraft({ ...draft, mode: otherMode })}
              current={actual}
              directColors={directColors}
            />,
            host,
          )}
      </PreviewStage>
      <aside>
        <div className="inspector">
          <SlidersHorizontal />
          <b>Tokens</b>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Undo"
            title="Undo (⌘Z)"
            onClick={undo}
            disabled={!undo}
          >
            <Undo2 />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Redo"
            title="Redo (⇧⌘Z)"
            onClick={redo}
            disabled={!redo}
          >
            <Redo2 />
          </Button>
          <div className="spacer" />
          <Button
            variant="ghost"
            size="sm"
            disabled={!count}
            title="Reset edits"
            onClick={() =>
              setDraft({
                ...draft,
                edits: empty(),
                palette: "",
                recipes: undefined,
              })
            }
          >
            <RotateCcw data-icon="inline-start" /> Reset
            {count ? " " + count : ""}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close inspector"
            className="mobileClose"
            onClick={() => hide(true)}
            title="Close inspector"
          >
            <X />
          </Button>
        </div>
        <div className="scroll">
          <InputGroup className="find">
            <InputGroupInput
              placeholder="Find a token…"
              aria-label="Find a token"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            {term && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Clear token search"
                  onClick={() => search("")}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          {term ? (
            <div className="fields raw">
              {results.length
                ? results.map((k) => field("--" + k, k, "", "text"))
                : "No matching tokens"}
            </div>
          ) : (
            <>
              {group(
                "Controls",
                <>
                  <div
                    onFocusCapture={() => indicate("tm-control-scale")}
                    onPointerDownCapture={() => indicate("tm-control-scale")}
                  >
                    <Percent control {...sizing} />
                  </div>
                  <p className="scale-tip">
                    Scales heights from Spacing Y. Fixed heights stay pinned. At
                    small sizes, check that text and icons still fit.
                  </p>
                  <Segments
                    label="Component scope"
                    items={["Family", "Button", "Input", "Select"]}
                    value={scope}
                    onChange={(k) => {
                      setScope(k);
                      selectSize("default");
                    }}
                  />
                  {available.length > 1 && (
                    <Segments
                      label="Size"
                      items={available}
                      value={size}
                      onChange={selectSize}
                    />
                  )}
                  {field(
                    "Height",
                    height,
                    actual["tm-control-height" + unit] ??
                      (unit
                        ? "var(--tm-control-height" + unit + ")"
                        : (actual["tm-" + part + "-base-height"] ??
                          "var(--tm-control-base-height)")),
                  )}
                  {field("Radius", corner, cornerFallback, "length", 32)}
                  {field(
                    scope === "Family"
                      ? "Action padding"
                      : scope === "Select"
                        ? "Left padding"
                        : "Padding",
                    padding,
                    padFallback,
                    "length",
                    40,
                  )}
                  {scope === "Select" &&
                    field(
                      "Right padding",
                      endPadding,
                      actual["tm-select-padding-end"] ||
                        "calc(var(--tm-padding-x,var(--tm-spacing-x,var(--spacing))) * 2)",
                      "length",
                      40,
                    )}
                  {scope === "Family" &&
                    field(
                      "Field padding",
                      "tm-field-padding",
                      "var(--tm-field-padding)",
                      "length",
                      40,
                    )}
                  {scope === "Input" &&
                    field(
                      "Addon gap",
                      "tm-input-gap",
                      "calc(var(--tm-gap-x,var(--tm-spacing-x,var(--spacing))) * 1.5)",
                      "length",
                      24,
                    )}
                  <small className="hint">
                    {scope === "Family"
                      ? "Radius and field padding apply to all sizes."
                      : scope === "Input"
                        ? "Also used by textareas and input groups."
                        : size === "default"
                          ? "Each size has its own height. Other sizes inherit radius and padding unless overridden."
                          : "Only " + size + " · ↗ follows the theme"}
                  </small>
                  <code className="hint">
                    --
                    {([
                      "tm-control-scale",
                      corner,
                      padding,
                      endPadding,
                      scope === "Family" ? "tm-field-padding" : "",
                      scope === "Input" ? "tm-input-gap" : "",
                    ].includes(activeToken) &&
                      activeToken) ||
                      height}
                  </code>
                </>,
              )}
              {group(
                "Global scale",
                <>
                  <Percent {...sizing} />
                  <Spacing
                    key={name}
                    {...sizing}
                    links={draft.links ?? {}}
                    link={(group, value) =>
                      setDraft((prev) => ({
                        ...prev,
                        links: { ...prev.links, [group]: value },
                      }))
                    }
                  />
                  {field("Radius", "radius", "0.625rem", "length", 32)}
                  <small className="hint">
                    Radius links preset corners to the scale. Component edits
                    take priority. Reset restores the preset shapes.
                  </small>
                </>,
              )}
              {group(
                "Colors & hover",
                <>
                  <div className="font">
                    <Label htmlFor="palette-choice">Palette</Label>
                    <Picker
                      id="palette-choice"
                      label="Palette"
                      value={draft.palette || ""}
                      items={[
                        { value: "", label: "From theme" },
                        ...choices(Object.keys(palettes)),
                      ]}
                      onChange={(palette) => setDraft({ ...draft, palette })}
                    />
                  </div>
                  {paletteScore !== undefined && paletteScore < 4.5 && (
                    <small role="status" className="hint">
                      Primary text on primary is {paletteScore.toFixed(2)}:1 in
                      this palette. Adjust either color below to reach 4.5:1.
                    </small>
                  )}
                  <ColorPanel
                    edits={edits[mode]}
                    material={Object.entries(actual).some(
                      ([k, v]) =>
                        (k.endsWith("-image") && v !== "none") ||
                        (isGlassTint(k) && parseFloat(v) < 100),
                    )}
                    enabled={enabled}
                    plan={plans[mode]}
                    other={plans[otherMode]}
                    updateOther={(plan) => colorChange({ [otherMode]: plan })}
                    initial={seeds[mode]}
                    mode={mode}
                    onEnabled={(enabled) => colorChange({ enabled })}
                    selection={selection}
                    select={(zone, key) => choose({ zone, key })}
                    onChange={(plan) => colorChange({ [mode]: plan })}
                  />
                  {page !== "Colors" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate("Colors")}
                    >
                      Compare surfaces
                    </Button>
                  )}
                  <b>Direct overrides · {mode}</b>
                  <p>
                    These take priority over generated colors. Reset a value to
                    restore its link.
                  </p>
                  {field("Primary", "primary", "", "color")}
                  {field("Text on primary", "primary-foreground", "", "color")}
                  {field(
                    "Action hover",
                    "tm-action-primary-hover",
                    actual["tm-zone-page-action-hover"] || actual.primary,
                    "color",
                  )}
                  {field(
                    "Button hover",
                    "tm-button-primary-hover",
                    actual["tm-action-primary-hover"] ||
                      actual["tm-zone-page-action-hover"] ||
                      actual.primary,
                    "color",
                  )}
                  {field(
                    "Neutral hover",
                    "tm-action-neutral-hover",
                    actual["tm-zone-page-hover"] || actual.muted,
                    "color",
                  )}
                  {field("Secondary", "secondary", "", "color")}
                  {field(
                    "Secondary hover",
                    "tm-action-secondary-hover",
                    actual["tm-zone-page-hover"] || actual.secondary,
                    "color",
                  )}
                  {field("Accent surface", "accent", "", "color")}
                  {field("Background", "background", "", "color")}
                  {field("Foreground", "foreground", "", "color")}
                </>,
              )}
              {group(
                "Typography",
                <>
                  <div className="font">
                    <Label htmlFor="font-choice">Font</Label>
                    <Picker
                      id="font-choice"
                      label="Font"
                      value={actual["font-sans"] || "system-ui"}
                      items={fontChoices([
                        actual["font-sans"] || "system-ui",
                        ...typefaces,
                        '"Inter Variable", sans-serif',
                        '"Geist Variable", sans-serif',
                        '"Source Serif 4 Variable", serif',
                        '"JetBrains Mono Variable", monospace',
                        "system-ui",
                      ])}
                      onChange={(font) => edit("font-sans", font)}
                    />
                  </div>
                  <div className="font">
                    <Label htmlFor="heading-choice">Heading font</Label>
                    <Picker
                      id="heading-choice"
                      label="Heading font"
                      value={actual["tm-heading-font"] || "var(--font-sans)"}
                      items={fontChoices([
                        actual["tm-heading-font"] || "var(--font-sans)",
                        "var(--font-sans)",
                        "var(--font-serif)",
                        "var(--font-mono)",
                        ...typefaces,
                      ])}
                      onChange={(v) => edit("tm-heading-font", v)}
                    />
                  </div>
                  {field(
                    "Heading size",
                    "tm-heading-size",
                    "1.55rem",
                    "length",
                    72,
                  )}
                  {field("Actions", "tm-action-size", "", "length", 24)}
                  {field(
                    "Button only",
                    "tm-button-size",
                    actual["tm-action-size"],
                    "length",
                    24,
                  )}
                  <small className="hint">
                    Button only applies to every button size unless that size
                    has its own override.
                  </small>
                  {field("Weight", "tm-action-weight", "", "text")}
                  {field("Line height", "tm-action-leading", "", "text")}
                  {field("Fields", "tm-field-size", "", "length", 24)}
                  {field("Labels", "tm-label-size", "var(--text-sm)", "text")}
                  {field(
                    "Card titles",
                    "tm-title-size",
                    "var(--text-base)",
                    "text",
                  )}
                  {field("Tracking", "tm-action-tracking", "normal", "text")}
                </>,
              )}
              {group(
                "Surfaces",
                <>
                  <ShadowEditor
                    key={name}
                    tokens={actual}
                    mode={mode}
                    edit={edit}
                    reset={reset}
                  />
                  {field("Card fill", "tm-card-fill", actual.card, "color")}
                  {field("Corners", "tm-card-radius", "", "length", 40)}
                  {field(
                    "Spacing",
                    "tm-card-space",
                    "calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps,4))",
                    "length",
                    40,
                  )}
                  {field(
                    "Small card",
                    "tm-card-space-sm",
                    "calc(var(--tm-padding-y,var(--tm-spacing-y,var(--spacing))) * var(--tm-card-steps-sm,3))",
                    "length",
                    40,
                  )}
                  {field("Edge width", "tm-card-width", "1px", "length", 5)}
                  {field(
                    "Edge color",
                    "tm-card-border",
                    actual.border,
                    "color",
                  )}
                  {field(
                    "Menu radius",
                    "tm-menu-radius",
                    actual.radius || "var(--radius)",
                    "length",
                    36,
                  )}
                  {field(
                    "Dialog radius",
                    "tm-dialog-radius",
                    "var(--radius-xl)",
                    "length",
                    36,
                  )}
                </>,
              )}
              {group(
                "Materials",
                <>
                  <MaterialPaint
                    key={name + mode}
                    target={paint}
                    choose={setPaint}
                    mode={mode}
                    write={write}
                    tokens={actual}
                    preset={
                      (mode === "dark" ? base.dark[paint.key] : undefined) ??
                      base.light[paint.key]
                    }
                    edit={edit}
                    reset={reset(paint.key)}
                  />
                  {paint.key === "tm-frame-image" && !frameEnabled && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        allFramesOff
                          ? open("Finish")
                          : edit("tm-finish-frame", "block")
                      }
                    >
                      {allFramesOff
                        ? "Edit frame overrides"
                        : "Enable inset frame"}
                    </Button>
                  )}
                  {paint.key === "tm-title-rule-image" &&
                    field(
                      "Title rule",
                      "tm-title-rule-height",
                      "0px",
                      "length",
                      24,
                    )}
                  {paint.key === "tm-switch-image" && (
                    <>
                      {field(
                        "On fill",
                        "tm-switch-on-fill",
                        "var(--primary)",
                        "color",
                      )}
                      {field(
                        "Off fill",
                        "tm-switch-off-fill",
                        "var(--input)",
                        "color",
                      )}
                      {field(
                        "Thumb fill",
                        "tm-thumb-fill",
                        "var(--background)",
                        "color",
                      )}
                    </>
                  )}
                  <small className="hint">
                    Edit a layer to customize this target in {mode} mode. Off
                    hides the paint. Inherit follows the parent.
                  </small>
                  {!localGlass && <b>Shared glass settings</b>}
                  {localGlass ? (
                    <div className="material-filter">
                      {finishChoice(
                        paint.label + " glass",
                        localGlass.prefix + "filter",
                        {
                          Inherit: "initial",
                          Off: "none",
                          Frosted: localGlass.frost,
                        },
                        "initial",
                      )}
                      {actual[localGlass.prefix + "filter"]?.includes(
                        "var(--" + localGlass.prefix + "blur",
                      ) &&
                        field(
                          paint.label + " blur",
                          localGlass.prefix + "blur",
                          actual[localGlass.base + "blur"] ?? "13px",
                          "length",
                          40,
                        )}
                      {field(
                        paint.label + " tint",
                        localGlass.prefix + "opacity",
                        actual[localGlass.base + "opacity"] ?? "100%",
                        "length",
                        100,
                      )}
                      <small className="hint">
                        Glass follows{" "}
                        {localGlass.base === "tm-finish-"
                          ? "Finish"
                          : localGlass.base === "tm-surface-"
                            ? "Panel glass"
                            : "Control glass"}
                        . Choose Frosted to adjust the blur here.
                      </small>
                    </div>
                  ) : (
                    (["surface", "control"] as const).map((part) => {
                      const title = part === "surface" ? "Panel" : "Control";
                      const prefix = "tm-" + part + "-";
                      const filter = actual[prefix + "filter"];
                      return (
                        <div key={part} className="material-filter">
                          {finishChoice(title + " glass", prefix + "filter", {
                            Off: "none",
                            Frosted: frost[part],
                          })}
                          {filter?.includes("var(--" + prefix + "blur") &&
                            field(
                              title + " blur",
                              prefix + "blur",
                              "13px",
                              "length",
                              40,
                            )}
                          {field(
                            title + " tint",
                            prefix + "opacity",
                            "100%",
                            "length",
                            100,
                          )}
                        </div>
                      );
                    })
                  )}
                  {!localGlass && (
                    <small className="hint">
                      Lower the tint to reveal the backdrop. Menus and segmented
                      choices follow Finish by default.
                    </small>
                  )}
                </>,
              )}
              {group(
                "Finish",
                <>
                  <small className="hint">
                    Menus and segmented choices share this backdrop. Lower Tint
                    opacity below 100% to see the blur behind a solid fill.
                  </small>
                  {finishChoice("Backdrop", "tm-finish-filter", {
                    Off: "none",
                    Frosted: glass,
                  })}
                  {actual["tm-finish-filter"] &&
                    actual["tm-finish-filter"] !== "none" &&
                    field("Blur", "tm-finish-blur", "13px", "length", 32)}
                  {field(
                    "Tint opacity",
                    "tm-finish-opacity",
                    "100%",
                    "length",
                    100,
                  )}
                  {field(
                    "Group tint",
                    "tm-segment-fill",
                    "transparent",
                    "color",
                  )}
                  {field(
                    "Group inset",
                    "tm-segment-padding",
                    "0px",
                    "length",
                    12,
                  )}
                  {field("Button gap", "tm-segment-gap", "0px", "length", 12)}
                  <div className="line">
                    <Label htmlFor="selection-scope">Selection scope</Label>
                    <Picker
                      id="selection-scope"
                      label="Selection scope"
                      value={segmentScope}
                      items={[
                        { value: "", label: "All three" },
                        { value: "button-", label: "ButtonGroup" },
                        { value: "toggle-", label: "ToggleGroup" },
                        { value: "tab-", label: "Tabs" },
                      ]}
                      onChange={setSegmentScope}
                    />
                  </div>
                  {field(
                    "Selected fill",
                    "tm-segment-" + segmentScope + "active-fill",
                    (segmentScope && actual["tm-segment-active-fill"]) ||
                      actual["tm-button-secondary-pressed-fill"] ||
                      "var(--primary)",
                    "color",
                  )}
                  {field(
                    "Selected text",
                    "tm-segment-" + segmentScope + "active-foreground",
                    (segmentScope && actual["tm-segment-active-foreground"]) ||
                      actual["tm-button-secondary-pressed-foreground"] ||
                      "var(--primary-foreground)",
                    "color",
                  )}
                  {field("Key cut", "tm-segment-cut", "0px", "length", 10)}
                  {field(
                    "Highlight",
                    "tm-glint-color",
                    "var(--chart-2)",
                    "color",
                  )}
                  <small className="hint">
                    Frames and edges sit above the surface. Shadows stay
                    independent.
                  </small>
                  {finishChoice("Inset frame", "tm-finish-frame", {
                    Off: "none",
                    On: "block",
                  })}
                  {frameEnabled && (
                    <>
                      {finishChoice(
                        "Frame shape",
                        "tm-frame-shape",
                        {
                          Auto: "auto",
                          Square: "square",
                          Rounded: "rounded",
                          Cut: "cut",
                        },
                        frameShape,
                      )}
                      {frameShape === "auto" && (
                        <small className="hint">
                          Follows each panel’s radius minus the inset.
                        </small>
                      )}
                      {frameShape === "rounded" &&
                        field(
                          "Frame radius",
                          "tm-frame-radius",
                          actual.radius ?? "0px",
                          "length",
                          48,
                        )}
                      {frameShape === "cut" &&
                        field(
                          "Corner cut",
                          "tm-finish-cut",
                          actual["tm-finish-inset"] ?? "6px",
                          "length",
                          32,
                        )}
                      {field("Inset", "tm-finish-inset", "6px", "length", 24)}
                      {field("Stroke", "tm-finish-width", "1px", "length", 8)}
                      {!gradientFrame &&
                        finishChoice(
                          "Stroke style",
                          "tm-frame-style",
                          {
                            Solid: "solid",
                            Dashed: "dashed",
                            Dotted: "dotted",
                            Double: "double",
                          },
                          "solid",
                        )}
                      {!gradientFrame &&
                        field(
                          "Frame color",
                          "tm-frame-color",
                          actual["tm-finish-color"] ?? "var(--primary)",
                          "color",
                        )}
                      {field(
                        "Opacity",
                        "tm-frame-opacity",
                        "100%",
                        "length",
                        100,
                      )}
                      {gradientFrame && (
                        <small className="hint">
                          The gradient paints a continuous line. Turn it off to
                          use a stroke style.
                        </small>
                      )}
                      {paintLink("tm-frame-image", "Frame gradient")}
                    </>
                  )}
                  {finishChoice(
                    "Card frame",
                    "tm-card-frame",
                    { Inherit: "initial", On: "block", Off: "none" },
                    "initial",
                  )}
                  {finishChoice(
                    "Dialog frame",
                    "tm-dialog-frame",
                    { Inherit: "initial", On: "block", Off: "none" },
                    "initial",
                  )}
                  {finishChoice(
                    "Card edge",
                    "tm-card-rule",
                    {
                      Off: "0px",
                      Top: "3px 0 0",
                      Left: "0 0 0 3px",
                      Bottom: "0 0 3px",
                    },
                    "0px",
                  )}
                  {finishChoice(
                    "Dialog edge",
                    "tm-dialog-rule",
                    {
                      Off: "0px",
                      Top: "4px 0 0",
                      Left: "0 0 0 4px",
                      Bottom: "0 0 4px",
                    },
                    "0px",
                  )}
                  {field(
                    "Line color",
                    "tm-finish-color",
                    "var(--primary)",
                    "color",
                  )}
                  {field(
                    "Title rule",
                    "tm-title-rule-height",
                    "0px",
                    "length",
                    24,
                  )}
                  {paintLink("tm-title-rule-image", "Title gradient")}
                  <small className="hint">
                    Patterns follow the palette. View the header and chart
                    together in Overview.
                  </small>
                  {finishChoice("Page texture", "tm-page-image", {
                    Off: "none",
                    Dots: dots,
                  })}
                  {actual["tm-page-image"] &&
                    actual["tm-page-image"] !== "none" &&
                    field("Repeat", "tm-page-period", "auto", "length", 64)}
                  {paintLink("tm-page-image", "Texture layers")}
                  {finishChoice("Action art", "tm-action-image", {
                    Off: "none",
                    Arc: arc,
                  })}
                  {paintLink("tm-action-image", "Action layers")}
                  {actual["tm-action-image"] &&
                    actual["tm-action-image"] !== "none" && (
                      <>
                        {field(
                          "Art height",
                          "tm-action-height",
                          "100%",
                          "length",
                          240,
                        )}
                        {paintLink("tm-action-mask-image", "Action mask")}
                      </>
                    )}
                  {finishChoice(
                    "Chart bars",
                    "tm-chart-image",
                    {
                      Solid: "linear-gradient(var(--primary),var(--primary))",
                      Segments: bars,
                      Gradient: gradientBars,
                    },
                    "linear-gradient(var(--primary),var(--primary))",
                  )}
                  {paintLink("tm-chart-image", "Chart layers")}
                </>,
              )}
              {group(
                "Focus",
                <>
                  {field("Ring color", "ring", "", "color")}
                  {field("Width", "tm-focus-width", "", "length", 8)}
                  {field("Opacity", "tm-focus-opacity", "", "length", 100)}
                  <p>Press Tab in the preview to inspect keyboard focus.</p>
                </>,
              )}
            </>
          )}
        </div>
        <Button
          variant="ghost"
          className="install"
          onClick={() => exportPanel("Class diff")}
        >
          <CodeXml data-icon="inline-start" /> Compare stock classes{" "}
          <ChevronRight data-icon="inline-end" />
        </Button>
        <Button
          variant="ghost"
          className="install"
          onClick={() => exportPanel("Install")}
        >
          <Layers data-icon="inline-start" /> Install in an app{" "}
          <ChevronRight data-icon="inline-end" />
        </Button>
      </aside>
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="export-panel">
          <DialogHeader>
            <DialogTitle>Use this theme</DialogTitle>
            <DialogDescription className="sr-only">
              Export CSS, inspect class changes or install the theme.
            </DialogDescription>
          </DialogHeader>
          <Segments
            label="Theme tools"
            items={["CSS", "Files", "Class diff", "Install", "Coverage"]}
            value={panel}
            onChange={setPanel}
          />
          {panel === "CSS" ? (
            <>
              <p>Both modes · CSS variables only</p>
              <pre>{sheet}</pre>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(sheet);
                      copy(true);
                      setTimeout(() => copy(false), 1500);
                    } catch {
                      warn("Select the CSS to copy manually.");
                    }
                  }}
                >
                  {copied ? (
                    <Check data-icon="inline-start" />
                  ) : (
                    <Copy data-icon="inline-start" />
                  )}
                  {copied ? "Copied" : "Copy CSS"}
                </Button>
                <a
                  className={buttonVariants()}
                  href={
                    "data:text/css;charset=utf-8," + encodeURIComponent(sheet)
                  }
                  download="theme.css"
                >
                  <Download data-icon="inline-start" /> theme.css
                </a>
              </DialogFooter>
            </>
          ) : panel === "Files" ? (
            <ColorFiles
              theme={t}
              plans={enabled ? plans : null}
              selected={selection.zone}
              project={project(draft)}
              overrides={modes.some((m) =>
                Object.keys(edits[m]).some(isColorToken),
              )}
            />
          ) : panel === "Class diff" ? (
            <Changes />
          ) : panel === "Install" ? (
            <>
              <p>
                Use a separate stock/ folder for the supported shadcn Base Nova
                files. Keep the existing @/components/ui imports. Reserve the
                output directory for generated files.
              </p>
              <pre>{install}</pre>
              <p>
                Import these styles in order. Include the generated folder in
                Tailwind’s sources and load your chosen fonts.
              </p>
              <pre>{intro}</pre>
              <DialogFooter>
                <a
                  className={buttonVariants({ variant: "ghost" })}
                  href={"/consumer.html?" + mode}
                  target="_blank"
                  rel="noreferrer"
                >
                  Linear example <ArrowUpRight data-icon="inline-end" />
                </a>
                <a className={buttonVariants()} href={"/" + download} download>
                  <Download data-icon="inline-start" /> @themattic/core
                </a>
              </DialogFooter>
            </>
          ) : (
            <>
              <p>
                58 TSX files · {Object.keys(coverage).length} adapted ·{" "}
                {Object.values(coverage).reduce((a, b) => a + b, 0)} class lists
              </p>
              <p>
                The presets reproduce selected metrics. Unmanaged details retain
                the original Base Nova styling. A changed class list stops
                synchronization before writing.
              </p>
              <pre>
                {Object.entries(coverage)
                  .map(([k, n]) => k.padEnd(30) + n)
                  .join("\n")}
              </pre>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Studio />);
