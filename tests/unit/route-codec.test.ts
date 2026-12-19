import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  allDemoPages,
  chartCategories,
  demoNavGroups,
  formatPreviewUrl,
  formatStudioPath,
  formatStudioUrl,
  isChartCategory,
  isRovePage,
  pageTitles,
  parsePreviewSearch,
  parseStudioLocation,
  parseStudioTarget,
  primaryPages,
  rovePages,
  studioDocumentTitle,
} from "../../src/routeCodec.ts"

describe("Studio routeCodec", () => {
  it("parses root and canonical lowercase paths without requiring replaceState", () => {
    const root = parseStudioLocation({ pathname: "/", search: "", hash: "" })
    assert.deepEqual(root, {
      target: { kind: "demo", page: "Overview", route: "Overview" },
      panel: null,
      canonicalUrl: "/",
      needsReplace: false,
    })

    const themes = parseStudioLocation({
      pathname: "/themes",
      search: "",
      hash: "",
    })
    assert.deepEqual(themes, {
      target: { kind: "themes" },
      panel: null,
      canonicalUrl: "/themes",
      needsReplace: false,
    })

    const chart = parseStudioLocation({
      pathname: "/charts/area",
      search: "",
      hash: "",
    })
    assert.deepEqual(chart, {
      target: {
        kind: "demo",
        page: "Charts",
        detail: "area",
        route: "Charts/area",
      },
      panel: null,
      canonicalUrl: "/charts/area",
      needsReplace: false,
    })

    const rental = parseStudioLocation({
      pathname: "/rental/villa-sol",
      search: "",
      hash: "",
    })
    assert.deepEqual(rental, {
      target: {
        kind: "demo",
        page: "Rental",
        detail: "villa-sol",
        route: "Rental/villa-sol",
      },
      panel: null,
      canonicalUrl: "/rental/villa-sol",
      needsReplace: false,
    })

    for (const [path, page] of [
      ["/primitives", "Primitives"],
      ["/colors", "Colors"],
      ["/motifs", "Motifs"],
      ["/overrides", "Overrides"],
      ["/music", "Music"],
      ["/video", "Video"],
      ["/faq", "FAQ"],
      ["/issues", "Issues"],
      ["/application", "Application"],
    ] as const) {
      const parsed = parseStudioLocation({
        pathname: path,
        search: "",
        hash: "",
      })
      assert.equal(parsed.target.kind, "demo")
      if (parsed.target.kind === "demo") {
        assert.equal(parsed.target.page, page)
        assert.equal(parsed.target.route, page)
      }
      assert.equal(parsed.canonicalUrl, path)
      assert.equal(parsed.needsReplace, false)
    }
  })

  it("normalizes /overview, mixed-case paths, trailing slashes, and invalid routes via replaceState", () => {
    const overview = parseStudioLocation({
      pathname: "/overview",
      search: "",
      hash: "",
    })
    assert.equal(overview.canonicalUrl, "/")
    assert.equal(overview.needsReplace, true)
    assert.deepEqual(overview.target, {
      kind: "demo",
      page: "Overview",
      route: "Overview",
    })

    const mixedThemes = parseStudioLocation({
      pathname: "/Themes/",
      search: "",
      hash: "",
    })
    assert.equal(mixedThemes.canonicalUrl, "/themes")
    assert.equal(mixedThemes.needsReplace, true)
    assert.deepEqual(mixedThemes.target, { kind: "themes" })

    const mixedChart = parseStudioLocation({
      pathname: "/Charts/Area",
      search: "",
      hash: "",
    })
    assert.equal(mixedChart.canonicalUrl, "/charts/area")
    assert.equal(mixedChart.needsReplace, true)
    assert.deepEqual(mixedChart.target, {
      kind: "demo",
      page: "Charts",
      detail: "area",
      route: "Charts/area",
    })

    const mixedRental = parseStudioLocation({
      pathname: "/Rental/Villa-Sol",
      search: "",
      hash: "",
    })
    assert.equal(mixedRental.canonicalUrl, "/rental/villa-sol")
    assert.equal(mixedRental.needsReplace, true)

    const badChart = parseStudioLocation({
      pathname: "/charts/unknown",
      search: "",
      hash: "",
    })
    assert.equal(badChart.canonicalUrl, "/charts")
    assert.equal(badChart.needsReplace, true)

    const unknown = parseStudioLocation({
      pathname: "/does-not-exist",
      search: "",
      hash: "",
    })
    assert.equal(unknown.canonicalUrl, "/")
    assert.equal(unknown.needsReplace, true)
  })

  it("preserves ?panel=surfaces and ?panel=materials across parsing and formatting", () => {
    const surfaces = parseStudioLocation({
      pathname: "/overview",
      search: "?panel=surfaces",
      hash: "",
    })
    assert.equal(surfaces.panel, "surfaces")
    assert.equal(surfaces.canonicalUrl, "/?panel=surfaces")
    assert.equal(surfaces.needsReplace, true)

    const materials = parseStudioLocation({
      pathname: "/primitives",
      search: "?panel=materials",
      hash: "",
    })
    assert.equal(materials.panel, "materials")
    assert.equal(materials.canonicalUrl, "/primitives?panel=materials")
    assert.equal(materials.needsReplace, false)

    assert.equal(
      formatStudioUrl("Themes", "?panel=materials"),
      "/themes?panel=materials"
    )
    assert.equal(
      formatStudioUrl("Overview", "?panel=surfaces"),
      "/?panel=surfaces"
    )
    assert.equal(formatStudioUrl("Colors", "?foo=bar"), "/colors")
  })

  it("performs one-way migration from legacy #Route bookmarks", () => {
    const legacyThemes = parseStudioLocation({
      pathname: "/",
      search: "",
      hash: "#Themes",
    })
    assert.deepEqual(legacyThemes, {
      target: { kind: "themes" },
      panel: null,
      canonicalUrl: "/themes",
      needsReplace: true,
    })

    const legacyCharts = parseStudioLocation({
      pathname: "/",
      search: "",
      hash: "#Charts/area",
    })
    assert.deepEqual(legacyCharts, {
      target: {
        kind: "demo",
        page: "Charts",
        detail: "area",
        route: "Charts/area",
      },
      panel: null,
      canonicalUrl: "/charts/area",
      needsReplace: true,
    })

    const legacyOverviewPanel = parseStudioLocation({
      pathname: "/",
      search: "?panel=materials",
      hash: "#Overview",
    })
    assert.deepEqual(legacyOverviewPanel, {
      target: { kind: "demo", page: "Overview", route: "Overview" },
      panel: "materials",
      canonicalUrl: "/?panel=materials",
      needsReplace: true,
    })

    const legacyRental = parseStudioLocation({
      pathname: "/",
      search: "",
      hash: "#Rental/villa-sol",
    })
    assert.equal(legacyRental.canonicalUrl, "/rental/villa-sol")
    assert.equal(legacyRental.needsReplace, true)
  })

  it("encodes studio paths, parses/formats preview queries, and produces document titles", () => {
    assert.equal(formatStudioPath("Overview"), "/")
    assert.equal(formatStudioPath("Themes"), "/themes")
    assert.equal(formatStudioPath("Charts/radar"), "/charts/radar")
    assert.equal(formatStudioPath("Rental/maris"), "/rental/maris")
    assert.equal(formatStudioPath("FAQ"), "/faq")

    assert.equal(formatPreviewUrl("Overview"), "/preview.html?overview")
    assert.equal(formatPreviewUrl("Charts/area"), "/preview.html?charts/area")
    assert.equal(formatPreviewUrl("Rental/maris"), "/preview.html?rental/maris")
    assert.equal(formatPreviewUrl("Colors"), "/preview.html?colors")

    assert.deepEqual(parsePreviewSearch("?Colors"), {
      page: "Colors",
      route: "Colors",
    })
    assert.deepEqual(parsePreviewSearch("?colors"), {
      page: "Colors",
      route: "Colors",
    })
    assert.deepEqual(parsePreviewSearch("?Charts/area"), {
      page: "Charts",
      detail: "area",
      route: "Charts/area",
    })
    assert.deepEqual(parsePreviewSearch("?rental/villa-sol"), {
      page: "Rental",
      detail: "villa-sol",
      route: "Rental/villa-sol",
    })
    assert.deepEqual(parsePreviewSearch(""), {
      page: "Overview",
      route: "Overview",
    })

    assert.equal(
      studioDocumentTitle("Overview"),
      "Themattic — Theme Studio for shadcn/ui"
    )
    assert.equal(studioDocumentTitle("Themes"), "Themes · Themattic")
    assert.equal(studioDocumentTitle("Primitives"), "Primitives · Themattic")
    assert.equal(studioDocumentTitle("Charts/area"), "Charts · Themattic")
    assert.equal(studioDocumentTitle("Colors"), "Colors · Themattic")
    assert.equal(
      studioDocumentTitle("Motifs"),
      "Motifs & segmented · Themattic"
    )
    assert.equal(
      studioDocumentTitle("Overrides"),
      "Local overrides · Themattic"
    )
    assert.equal(studioDocumentTitle("FAQ"), "Help & FAQ · Themattic")
  })

  it("round-trips every demo page and rejects malformed slugs or non-route hashes", () => {
    for (const page of allDemoPages) {
      const path = formatStudioPath(page)
      const parsed = parseStudioLocation({
        pathname: path,
        search: "",
        hash: "",
      })
      assert.equal(parsed.target.kind, "demo")
      if (parsed.target.kind === "demo") {
        assert.equal(parsed.target.page, page)
      }
      assert.equal(parsed.canonicalUrl, path)
      assert.equal(parsed.needsReplace, false)
    }

    assert.equal(parseStudioTarget("themes/extra"), null)
    assert.deepEqual(parseStudioTarget("Rental/bad_slug!"), {
      kind: "demo",
      page: "Rental",
      route: "Rental",
    })
    assert.deepEqual(parseStudioTarget("Rental/maris/extra"), {
      kind: "demo",
      page: "Rental",
      route: "Rental",
    })

    const indexHtml = parseStudioLocation({
      pathname: "/index.html",
      search: "",
      hash: "",
    })
    assert.equal(indexHtml.canonicalUrl, "/")
    assert.equal(indexHtml.needsReplace, true)

    const unrelatedHash = parseStudioLocation({
      pathname: "/primitives",
      search: "",
      hash: "#not-a-route",
    })
    assert.equal(unrelatedHash.canonicalUrl, "/primitives")
    assert.equal(unrelatedHash.needsReplace, false)

    const upperPanel = parseStudioLocation({
      pathname: "/primitives",
      search: "?panel=SURFACES",
      hash: "",
    })
    assert.equal(upperPanel.panel, "surfaces")
    assert.equal(upperPanel.canonicalUrl, "/primitives?panel=surfaces")
    assert.equal(upperPanel.needsReplace, true)

    const extraNonDetail = parseStudioLocation({
      pathname: "/primitives/extra",
      search: "",
      hash: "",
    })
    assert.deepEqual(extraNonDetail.target, {
      kind: "demo",
      page: "Primitives",
      route: "Primitives",
    })
    assert.equal(extraNonDetail.canonicalUrl, "/primitives")
    assert.equal(extraNonDetail.needsReplace, true)
  })

  it("keeps demoNavGroups, pageTitles, isRovePage, and isChartCategory complete against DemoPage", () => {
    const groupedPages = demoNavGroups.flatMap((group) => group.pages)
    const combined = [...primaryPages, ...groupedPages]
    assert.equal(
      new Set(combined).size,
      combined.length,
      "primaryPages and demoNavGroups must not contain duplicate DemoPages"
    )
    assert.deepEqual(
      [...combined].sort(),
      [...allDemoPages].sort(),
      "primaryPages + demoNavGroups must partition allDemoPages completely"
    )

    for (const page of allDemoPages) {
      assert.ok(pageTitles[page].length > 0, `missing title for ${page}`)
    }
    for (const page of rovePages) {
      assert.equal(isRovePage(page), true)
    }
    assert.equal(isRovePage("Overview"), false)
    assert.equal(isRovePage("Unknown"), false)

    for (const category of chartCategories) {
      assert.equal(isChartCategory(category), true)
    }
    assert.equal(isChartCategory("unknown"), false)
    assert.equal(isChartCategory(undefined), false)
  })
})
