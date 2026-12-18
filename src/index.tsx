import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { wcagContrast, parse } from "culori";
import { z } from "zod";
import {
  CodeXml,
  FileUp,
  LayoutGrid,
  Monitor,
  Moon,
  PanelRight,
  Redo2,
  RotateCcw,
  Search,
  Sun,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { demoRoute } from "./demoRoutes";
import { DemoNavigation, pages } from "./DemoNavigation";
import { PreviewStage } from "./PreviewStage";
import { Picker, choices } from "./Picker";
import { Segments } from "./StudioControls";
import { ColorDemo, type Selection } from "./ColorDemo";
import { Collection, featured } from "./Collection";
import {
  seedPlans,
  resolveTheme,
  shouldStripZoneDefault,
  backdropRules,
  profilesSchema,
} from "./colorTheme";
import { planSchema, type Surface, type Role } from "./chroma";
import { useTimeline } from "./useTimeline";
import {
  themes,
  css,
  empty,
  fromCss,
  tokenValue,
  isColorToken,
  needsMode,
  isAxis,
  type Theme,
} from "./editor";
import { FoundationsTab } from "./inspector/FoundationsTab";
import { ComponentsTab } from "./inspector/ComponentsTab";
import { SearchPanel } from "./inspector/SearchPanel";
import { ExportDialog, type ExportTab } from "./inspector/ExportDialog";
import { activeEditedKeys } from "./inspector/summary";
import { useElementInspect } from "./inspector/useElementInspect";
import type {
  ComponentFamily,
  FoundationSection,
  InspectMatch,
  InspectorHelpers,
  InspectorTab,
  StudioThemePref,
} from "./inspector/types";
import keys from "./keys.json";
import paletteData from "./palettes.json";
import profileData from "./profiles.json";
import "./studio.css";

const palettes: Record<string, Theme> = paletteData;
const paletteNames = Object.keys(palettes);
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

const modes = ["light", "dark"] as const;
const STUDIO_THEME_KEY = "themattic.corelab.studioTheme";

function loadStudioThemePref(): StudioThemePref {
  try {
    const raw = localStorage.getItem(STUDIO_THEME_KEY);
    if (raw === "light" || raw === "dark" || raw === "match") return raw;
  } catch {
    /* Storage is optional. */
  }
  return "light";
}

function applyStudioThemeToDom(resolved: "light" | "dark") {
  document.documentElement.dataset.studioTheme = resolved;
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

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

// Apply initial studio theme synchronously before first render to prevent FOUC.
const bootStudioPref = loadStudioThemePref();
const bootDraftResult = load();
applyStudioThemeToDom(
  bootStudioPref === "match" ? bootDraftResult.draft.mode : bootStudioPref,
);

const initialPanel = new URLSearchParams(location.search).get("panel");
const openSurfaces = initialPanel === "surfaces";
const openMaterials = initialPanel === "materials";

function Studio() {
  const [initial] = useState(() => bootDraftResult);
  const { draft, setDraft, undo, redo } = useTimeline(initial.draft);
  const { name, edits, mode, custom } = draft;

  const [studioThemePref, setStudioThemePref] =
    useState<StudioThemePref>(bootStudioPref);
  const resolvedStudioTheme: "light" | "dark" =
    studioThemePref === "match" ? mode : studioThemePref;

  useLayoutEffect(() => {
    applyStudioThemeToDom(resolvedStudioTheme);
  }, [resolvedStudioTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(STUDIO_THEME_KEY, studioThemePref);
    } catch {
      /* Storage is optional. */
    }
  }, [studioThemePref]);

  const [selection, choose] = useState<Selection>({
    zone: "page",
    key: "control",
  });
  const [original, compare] = useState(false);
  const [host, mount] = useState<HTMLElement | null>(null);
  const [pixels, setPixels] = useState<Record<string, number>>({});
  const historyByTheme = useRef(new Map<string, Draft>());
  const [browsing, browse] = useState(location.hash === "#Themes");
  const [route, show] = useState(() =>
    demoRoute(location.hash.slice(1), pages),
  );
  const page = route.split("/")[0];

  // Inspector state: 2 tabs (Foundations | Components) + inline search
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() => {
    if (openMaterials) return "foundations";
    if (openSurfaces) return "components";
    if (page === "Colors") return "foundations";
    if (page === "Motifs") return "components";
    return "foundations";
  });
  const [foundationSection, setFoundationSection] = useState<
    FoundationSection | ""
  >(() => {
    if (openMaterials) return "materials";
    if (page === "Colors") return "colors";
    return "colors";
  });
  const [componentFamily, setComponentFamily] = useState<ComponentFamily>(
    () => {
      if (openSurfaces) return "cards";
      if (page === "Motifs") return "segmented";
      return "buttons";
    },
  );
  const [cardsShadowOpen, setCardsShadowOpen] = useState(openSurfaces);
  const [surfaceOverridesOpen, setSurfaceOverridesOpen] = useState(
    () => page === "Colors",
  );
  const [buttonSize, setButtonSize] = useState<"xs" | "sm" | "default" | "lg">(
    "default",
  );
  const [inputKind, setInputKind] = useState<"Input" | "Select">("Input");
  const [selectSize, setSelectSize] = useState<"sm" | "default">("default");

  const [searchOpen, setSearchOpen] = useState(false);
  const [term, search] = useState("");
  const [modifiedOnly, setModifiedOnly] = useState(false);

  const [activeToken, indicate] = useState("");
  const [expanded, enlarge] = useState(false);
  const [hidden, hide] = useState(
    () => innerWidth <= 820 && !openSurfaces && !openMaterials,
  );
  const [inspecting, setInspecting] = useState(false);
  const [loadTick, setLoadTick] = useState(0);

  const [exportPanelTab, setExportPanelTab] = useState<ExportTab>("CSS");
  const [exportOpen, setExportOpen] = useState(false);
  const [error, warn] = useState(initial.message);

  const frame = useRef<HTMLIFrameElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const source = custom || themes[name];
  const colors = palettes[draft.palette];
  const recipeId = draft.palette || "default";
  const recipe = draft.recipes?.[recipeId];
  const otherMode = mode === "light" ? "dark" : "light";
  const profile = colors || custom ? undefined : profiles[name];
  const contextual = !!profile;
  const enabled = recipe?.enabled ?? contextual;

  const base = useMemo<Theme>(() => {
    const next: Theme = { light: { ...source.light }, dark: { ...source.dark } };
    if (!custom && edits.light.radius) {
      for (const [key, value] of Object.entries(next.light)) {
        if (
          key.endsWith("-radius") &&
          key !== "tm-frame-radius" &&
          !value.includes("var(")
        )
          next.light[key] = "var(--radius)";
      }
      next.light["tm-slider-radius"] ??= "var(--radius)";
    }
    if (colors) {
      for (const m of modes) {
        for (const key of Object.keys(next[m])) {
          if (key.startsWith("tm-zone-")) delete next[m][key];
          if (
            /^tm-.*-(hover|border|fill|primary|foreground|edge|base|focus|color)$/.test(
              key,
            ) &&
            /^(#|lch\(|oklch\(|rgb[ab]?\(|hsl)/i.test(next[m][key])
          )
            delete next[m][key];
        }
        for (const key of [
          "tm-layer-content",
          "tm-layer-base-shadow",
          "tm-layer-base-border",
        ])
          delete next[m][key];
        Object.assign(next[m], colors[m]);
      }
    }
    return next;
  }, [source, custom, edits.light.radius, colors]);

  const seeds = useMemo(() => seedPlans(base, profile), [base, profile]);
  const plans = useMemo(
    () => ({
      light: { ...seeds.light, ...recipe?.light },
      dark: { ...seeds.dark, ...recipe?.dark },
    }),
    [seeds, recipe],
  );

  const t = useMemo(() => {
    const resolved = resolveTheme(base, edits, enabled ? plans : null);
    for (const k of Object.keys(edits.light)) {
      if (needsMode(k) && !Object.hasOwn(resolved.dark, k))
        resolved.dark[k] =
          enabled && shouldStripZoneDefault(k, base.light)
            ? "initial"
            : base.light[k] || "initial";
    }
    return resolved;
  }, [base, edits, enabled, plans]);

  const actual = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(
          mode === "light" ? t.light : { ...t.light, ...t.dark },
        ).filter(([, v]) => v !== "initial"),
      ),
    [t, mode],
  );

  const directColors = useMemo(
    () => Object.keys(edits[mode]).filter(isColorToken),
    [edits, mode],
  );

  const paletteScore = useMemo(() => {
    const paletteInk = colors && !enabled && parse(actual["primary-foreground"]);
    const paletteFill = colors && !enabled && parse(actual.primary);
    return paletteInk &&
      paletteFill &&
      (paletteInk.alpha ?? 1) === 1 &&
      (paletteFill.alpha ?? 1) === 1
      ? wcagContrast(paletteInk, paletteFill)
      : undefined;
  }, [colors, enabled, actual]);

  const sheet = useMemo(() => css(t), [t]);
  const previewSheet = useMemo(() => {
    if (page === "Colors" && (original || !enabled)) {
      return css(resolveTheme(base, empty(), original ? seeds : plans));
    }
    if (page === "Primitives" && enabled) {
      return sheet + "\n" + backdropRules(plans[mode], mode, actual);
    }
    return sheet;
  }, [page, original, enabled, base, seeds, plans, sheet, mode, actual]);

  const allKeys = useMemo(
    () =>
      [
        ...new Set([
          ...Object.keys(t.light),
          ...Object.keys(t.dark),
          ...keys,
          "font-sans",
          "font-serif",
          "font-mono",
          "tracking-normal",
        ]),
      ]
        .filter((k) => !k.startsWith("tm-zone-"))
        .sort(),
    [t],
  );

  const modifiedKeys = useMemo(
    () => activeEditedKeys(edits, mode),
    [edits, mode],
  );

  const otherModeModifiedCount = useMemo(() => {
    const other = activeEditedKeys(edits, otherMode);
    let extra = 0;
    for (const k of other) if (!modifiedKeys.has(k)) extra++;
    return extra;
  }, [edits, otherMode, modifiedKeys]);

  const activeRecipeEdited = Boolean(
    recipe && (recipe.enabled !== contextual || recipe.light || recipe.dark),
  );

  const count =
    Object.keys(edits.light).length +
    Object.keys(edits.dark).length +
    Number(!!colors) +
    Number(activeRecipeEdited);

  const targetMode = useCallback(
    (k: string) =>
      needsMode(k) || Object.hasOwn(source.dark, k) ? mode : "light",
    [source.dark, mode],
  );

  const write = useCallback(
    (changes: Record<string, string>) => {
      const normalized =
        Object.hasOwn(changes, "tm-page-image") &&
        (changes["tm-page-image"] === "" ||
          changes["tm-page-image"] === "none") &&
        !Object.hasOwn(changes, "tm-page-period")
          ? { ...changes, "tm-page-period": "" }
          : changes;
      const next = empty();
      for (const [key, value] of Object.entries(normalized)) {
        const checked = value ? tokenValue(key, value, true) : "";
        if (checked === undefined) {
          warn("Invalid CSS value for --" + key);
          return;
        }
        next[targetMode(key)][key] =
          !checked && isAxis(key) && (base.light[key] || base.dark[key])
            ? "initial"
            : checked;
      }
      warn("");
      setDraft((prev) => {
        const nextEdits = {
          light: { ...prev.edits.light },
          dark: { ...prev.edits.dark },
        };
        for (const m of modes)
          for (const [key, value] of Object.entries(next[m])) {
            if (value) nextEdits[m][key] = value;
            else delete nextEdits[m][key];
          }
        return { ...prev, edits: nextEdits };
      });
    },
    [targetMode, base, setDraft],
  );

  const edit = useCallback(
    (k: string, v: string) => {
      write({ [k]: v });
    },
    [write],
  );

  const reset = useCallback(
    (k: string) => {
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
          <RotateCcw />
        </Button>
      ) : null;
    },
    [targetMode, actual, edits, edit],
  );

  const helpers = useMemo<InspectorHelpers>(
    () => ({
      actual,
      base,
      source,
      edits,
      mode,
      pixels,
      activeToken,
      indicate,
      edit,
      write,
      reset,
      targetMode,
    }),
    [
      actual,
      base,
      source,
      edits,
      mode,
      pixels,
      activeToken,
      edit,
      write,
      reset,
      targetMode,
    ],
  );

  function colorChange(changes: Partial<z.infer<typeof recipes>>) {
    const nextRecipes = { ...draft.recipes };
    const next = { enabled, ...recipe, ...changes };
    for (const m of modes) {
      const changed = next[m];
      if (!changed) continue;
      const { curve: _curve, ...values } = changed;
      const { curve: _baseline, ...initialPlan } = seeds[m];
      if (JSON.stringify(values) === JSON.stringify(initialPlan))
        delete next[m];
      else next[m] = values;
    }
    if (next.enabled === contextual && !next.dark && !next.light)
      delete nextRecipes[recipeId];
    else nextRecipes[recipeId] = next;
    setDraft({
      ...draft,
      recipes: Object.keys(nextRecipes).length ? nextRecipes : undefined,
    });
    compare(false);
  }

  function inspectColor(zone: Surface, key: Role) {
    choose({ zone, key });
    if (!enabled) return;
    setInspectorTab("foundations");
    setFoundationSection("colors");
    setSurfaceOverridesOpen(true);
    setSearchOpen(false);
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

  const scaleVisible =
    !searchOpen &&
    inspectorTab === "foundations" &&
    foundationSection === "scale";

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
    if (scaleVisible) {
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
    inspectorTab,
    foundationSection,
    componentFamily,
    buttonSize,
    inputKind,
    selectSize,
    searchOpen,
    term,
    modifiedOnly,
    scaleVisible,
  ]);

  // Global keyboard shortcuts: Undo/Redo (Cmd+Z / Shift+Cmd+Z) and Find token (Cmd+K)
  const toggleSearchShortcut = useEffectEvent(() => {
    if (browsing) return;
    if (hidden) hide(false);
    setSearchOpen((prev) => {
      if (prev) {
        search("");
        setModifiedOnly(false);
        return false;
      }
      return true;
    });
  });

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.defaultPrevented) return;
      const lower = e.key.toLowerCase();
      if (lower === "k") {
        e.preventDefault();
        toggleSearchShortcut();
        return;
      }
      if (lower !== "z") return;
      if (
        e.target !== null &&
        typeof e.target === "object" &&
        "closest" in e.target &&
        typeof e.target.closest === "function" &&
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
  }, [undo, redo, host, loadTick]);

  useEffect(() => {
    if (initial.message && draft === initial.draft) return;
    try {
      localStorage.setItem("tm-core-draft", JSON.stringify(draft));
    } catch {
      /* Storage is optional. */
    }
  }, [draft, initial]);

  const handleInspectSelect = useCallback((match: InspectMatch) => {
    setInspecting(false);
    setSearchOpen(false);
    search("");
    setModifiedOnly(false);
    hide(false);
    enlarge(false);
    setInspectorTab("components");
    setComponentFamily(match.family);
    if (match.family === "buttons" && match.size) {
      setButtonSize(match.size);
    }
    if (match.family === "inputs") {
      if (match.inputKind) setInputKind(match.inputKind);
      if (match.inputKind === "Select" && (match.size === "sm" || match.size === "default")) {
        setSelectSize(match.size);
      }
    }
  }, []);

  const handleInspectCancel = useCallback(() => {
    setInspecting(false);
  }, []);

  useElementInspect({
    active: inspecting && !browsing,
    frame,
    loadTick,
    studioTheme: resolvedStudioTheme,
    onSelect: handleInspectSelect,
    onCancel: handleInspectCancel,
  });

  function navigate(p: string) {
    setInspecting(false);
    browse(p === "Themes");
    if (p !== (location.hash.slice(1) || "Overview"))
      history.pushState(null, "", "#" + p);
    if (p === "Themes") return;
    if (p !== route) mount(null);
    if (p === "Motifs") {
      setInspectorTab("components");
      setComponentFamily("segmented");
      setSearchOpen(false);
      search("");
    }
    if (p === "Colors") {
      setInspectorTab("foundations");
      setFoundationSection("colors");
      setSurfaceOverridesOpen(true);
      setSearchOpen(false);
      search("");
      if (innerWidth > 820) hide(false);
    }
    show(p);
  }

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
      setButtonSize(e.data.size);
      setInspectorTab("components");
      setComponentFamily("buttons");
      hide(false);
      setSearchOpen(false);
      search("");
    }
    window.addEventListener("message", pick);
    window.addEventListener("hashchange", restorePage);
    return () => {
      window.removeEventListener("message", pick);
      window.removeEventListener("hashchange", restorePage);
    };
  }, []);

  function changeTheme(next: string) {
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

  function closeSearch() {
    setSearchOpen(false);
    search("");
    setModifiedOnly(false);
  }

  const themeChoices = useMemo(
    () =>
      choices([
        ...(custom || historyByTheme.current.has("Imported")
          ? ["Imported"]
          : []),
        ...originals,
        ...featured,
      ]),
    [custom],
  );

  const StudioThemeIcon =
    studioThemePref === "dark"
      ? Moon
      : studioThemePref === "match"
        ? Monitor
        : Sun;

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
        <div className="top-left">
          <div className="brand">
            <svg
              width="20"
              height="20"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
            >
              <path d="M2 5 13 1l11 4-11 5Z" fill="var(--studio-brand-top)" />
              <path
                d="m2 9 11 5 11-5v5l-11 5-11-5Z"
                fill="var(--studio-brand-mid)"
              />
              <path
                d="m2 17 11 5 11-5v4l-11 5-11-5Z"
                fill="var(--studio-brand-bot)"
              />
            </svg>
            <strong>Themattic</strong>
          </div>
          <Picker
            label="Theme"
            value={name}
            onChange={changeTheme}
            className="themePick"
            items={themeChoices}
          >
            <i
              aria-hidden="true"
              data-edited={count > 0 || undefined}
              style={{ background: actual.primary }}
            />
          </Picker>
          <Toggle
            size="sm"
            className="themes-toggle"
            aria-label="Browse themes"
            title="Browse all themes"
            pressed={browsing}
            onPressedChange={(open) => navigate(open ? "Themes" : route)}
          >
            <LayoutGrid aria-hidden="true" />
            <span className="themes-label">Themes</span>
          </Toggle>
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
              <ToggleGroupItem
                key={m}
                value={m}
                title={m === "light" ? "Light preview" : "Dark preview"}
                aria-label={m}
              >
                {m === "light" ? <Sun /> : <Moon />}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="top-right">
          <div className="history-tools">
            <Button
              size="icon-xs"
              variant="ghost"
              className="icon"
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
              className="icon"
              aria-label="Redo"
              title="Redo (⇧⌘Z)"
              onClick={redo}
              disabled={!redo}
            >
              <Redo2 />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="reset-btn"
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
              <RotateCcw data-icon="inline-start" />
              <span className="reset-label">Reset</span>
              {count > 0 && <span className="edit-pill">{count}</span>}
            </Button>
          </div>

          <span className="header-sep" aria-hidden="true" />

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="icon"
                  aria-label="Studio theme"
                  title={
                    "Studio theme: " +
                    (studioThemePref === "match"
                      ? "Match preview"
                      : studioThemePref === "dark"
                        ? "Dark"
                        : "Light")
                  }
                />
              }
            >
              <StudioThemeIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Studio theme</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={studioThemePref}
                  onValueChange={(next) => {
                    if (
                      next === "light" ||
                      next === "dark" ||
                      next === "match"
                    ) {
                      setStudioThemePref(next);
                    }
                  }}
                >
                  <DropdownMenuRadioItem value="light" closeOnClick>
                    Light
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark" closeOnClick>
                    Dark
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="match" closeOnClick>
                    Match preview
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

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
                if (browsing) navigate(route);
              } catch (err) {
                warn(String(err));
              }
            }}
          />
          <Button
            size="sm"
            className="cta"
            aria-label="Export"
            title="Export"
            onClick={() => {
              setExportPanelTab("CSS");
              setExportOpen(true);
            }}
          >
            <CodeXml data-icon="inline-start" />
            <span className="cta-label">Export</span>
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
        </div>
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
        inspecting={inspecting}
        onToggleInspect={setInspecting}
        canInspect={!browsing}
        notice={
          error && (
            <Button
              variant="ghost"
              size="sm"
              className="studio-notice"
              onClick={() => warn("")}
            >
              {error} ×
            </Button>
          )
        }
        collection={
          browsing && (
            <Collection
              mode={mode}
              current={name}
              onPick={changeTheme}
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
            setLoadTick((n) => n + 1);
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
              select={inspectColor}
              original={original}
              compare={compare}
              enabled={enabled}
              enable={() => colorChange({ enabled: true })}
              other={plans[otherMode]}
              otherSeed={seeds[otherMode]}
              switchMode={() => setDraft({ ...draft, mode: otherMode })}
              current={actual}
              edits={edits[mode]}
              directColors={directColors}
            />,
            host,
          )}
      </PreviewStage>

      <aside aria-label="Theme inspector">
        <div className="inspector">
          <Segments
            label="Inspector tabs"
            items={["Foundations", "Components"]}
            value={inspectorTab === "foundations" ? "Foundations" : "Components"}
            onChange={(next) => {
              closeSearch();
              setInspectorTab(
                next === "Foundations" ? "foundations" : "components",
              );
            }}
          />
          <Toggle
            size="sm"
            className="icon search-toggle"
            aria-label="Find a token"
            title="Find a token (⌘K)"
            pressed={searchOpen}
            onPressedChange={(next) => {
              if (next) setSearchOpen(true);
              else closeSearch();
            }}
          >
            <Search />
          </Toggle>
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
          {searchOpen ? (
            <SearchPanel
              helpers={helpers}
              frame={frame}
              loadTick={loadTick}
              allKeys={allKeys}
              modifiedKeys={modifiedKeys}
              otherModeModifiedCount={otherModeModifiedCount}
              hasColorSystemEdits={Boolean(colors || activeRecipeEdited)}
              term={term}
              onTermChange={search}
              modifiedOnly={modifiedOnly}
              onModifiedOnlyChange={setModifiedOnly}
              onClose={closeSearch}
            />
          ) : inspectorTab === "foundations" ? (
            <FoundationsTab
              helpers={helpers}
              section={foundationSection}
              setSection={setFoundationSection}
              themeName={name}
              palette={draft.palette || ""}
              paletteNames={paletteNames}
              onPaletteChange={(palette) => setDraft({ ...draft, palette })}
              paletteScore={paletteScore}
              enabled={enabled}
              plan={plans[mode]}
              initialPlan={seeds[mode]}
              otherPlan={plans[otherMode]}
              onColorChange={(plan) => colorChange({ [mode]: plan })}
              onUpdateOther={(plan) => colorChange({ [otherMode]: plan })}
              onToggleContextual={(nextEnabled) =>
                colorChange({ enabled: nextEnabled })
              }
              selection={selection}
              onSelectColor={(zone, key) => choose({ zone, key })}
              page={page}
              onCompareSurfaces={() => navigate("Colors")}
              surfaceOverridesOpen={surfaceOverridesOpen}
              onSurfaceOverridesOpenChange={setSurfaceOverridesOpen}
              links={draft.links ?? {}}
              onLinkChange={(group, value) =>
                setDraft((prev) => ({
                  ...prev,
                  links: { ...prev.links, [group]: value },
                }))
              }
              typefaces={typefaces}
              autoScrollMaterials={openMaterials}
            />
          ) : (
            <ComponentsTab
              helpers={helpers}
              themeName={name}
              family={componentFamily}
              setFamily={setComponentFamily}
              buttonSize={buttonSize}
              setButtonSize={setButtonSize}
              inputKind={inputKind}
              setInputKind={setInputKind}
              selectSize={selectSize}
              setSelectSize={setSelectSize}
              cardsShadowOpen={cardsShadowOpen}
              setCardsShadowOpen={setCardsShadowOpen}
            />
          )}
        </div>
      </aside>

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        panel={exportPanelTab}
        onPanelChange={setExportPanelTab}
        sheet={sheet}
        theme={t}
        plans={enabled ? plans : null}
        selectedZone={selection.zone}
        projectJson={project(draft)}
        hasColorOverrides={modes.some((m) =>
          Object.keys(edits[m]).some(isColorToken),
        )}
        mode={mode}
        onWarn={warn}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Studio />);
