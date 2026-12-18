import { expect, test } from "@playwright/test"
import { attachErrorListeners } from "../helpers/studio.ts"

test.describe("workerd hosting, clean routes, HTTP headers, notices, and Range media", () => {
  test("clean lowercase routes, redirects, htmlHandling:none, _headers, 206/416 Range, notices, favicons, and zero dark flash @smoke", async ({
    page,
    request,
  }) => {
    const collector = attachErrorListeners(page, {
      allowResponse: (res) => res.status() === 416,
    })

    // 1. Raw HTML on / must NOT hardcode class="dark" (prevents first-paint dark flash)
    const rootRes = await request.get("/", { maxRedirects: 0 })
    expect(rootRes.status()).toBe(200)
    const rootHeaders = rootRes.headers()
    expect(rootHeaders["x-frame-options"]).toBe("DENY")
    expect(rootHeaders["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    )
    expect(rootHeaders["x-content-type-options"]).toBe("nosniff")
    expect(rootHeaders["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin"
    )
    const rootHtml = await rootRes.text()
    expect(rootHtml).toMatch(/<html\s+lang="en"\s*>/i)
    expect(rootHtml).not.toMatch(/<html[^>]*class="[^"]*dark/i)

    // Extract a real built /assets/* URL to check immutable caching header
    const assetMatch = rootHtml.match(/\/assets\/[^"']+\.(?:js|css)/)
    expect(
      assetMatch,
      "Built /assets/* URL should be present in index.html"
    ).toBeTruthy()
    const assetRes = await request.get(assetMatch![0], { maxRedirects: 0 })
    expect(assetRes.status()).toBe(200)
    expect(assetRes.headers()["cache-control"]).toBe(
      "public, max-age=31536000, immutable"
    )

    // 2. htmlHandling: "none" — zero 307 redirects on /preview.html?... and /consumer.html?...
    const previewRes = await request.get("/preview.html?overview", {
      maxRedirects: 0,
    })
    expect(previewRes.status()).toBe(200)
    expect(previewRes.headers()["x-frame-options"]).toBe("SAMEORIGIN")
    expect(previewRes.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'self'"
    )
    expect(previewRes.headers()["x-robots-tag"]).toBe("noindex")

    // Zero --studio-* tokens may leak into /preview.html or /consumer.html CSS bundles
    const previewHtml = await previewRes.text()
    const previewCssHrefs = Array.from(
      previewHtml.matchAll(
        /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/gi
      ),
      (m) => m[1]!
    )
    expect(previewCssHrefs.length).toBeGreaterThan(0)
    for (const href of previewCssHrefs) {
      const cssRes = await request.get(href, { maxRedirects: 0 })
      expect(cssRes.status(), href).toBe(200)
      const cssText = await cssRes.text()
      expect(
        cssText,
        `Preview stylesheet ${href} must not reference --studio-* tokens`
      ).not.toMatch(/--studio-[a-z0-9-]+/i)
    }

    const consumerRes = await request.get("/consumer.html?light", {
      maxRedirects: 0,
    })
    expect(consumerRes.status()).toBe(200)
    expect(consumerRes.headers()["x-frame-options"]).toBe("DENY")
    expect(consumerRes.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    )
    expect(consumerRes.headers()["x-robots-tag"]).toBe("noindex")
    const consumerHtml = await consumerRes.text()
    for (const [, href] of consumerHtml.matchAll(
      /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/gi
    )) {
      const cssRes = await request.get(href!, { maxRedirects: 0 })
      expect(cssRes.status(), href!).toBe(200)
      expect(
        await cssRes.text(),
        `Consumer stylesheet ${href} must not reference --studio-* tokens`
      ).not.toMatch(/--studio-[a-z0-9-]+/i)
    }

    // 3. Hosted plain-text attribution notices and dependencies
    for (const noticePath of [
      "/NOTICE",
      "/LICENSES/shadcn-ui-MIT.txt",
      "/LICENSES/inter-OFL-1.1.txt",
      "/dependencies.md",
    ]) {
      const res = await request.get(noticePath, { maxRedirects: 0 })
      expect(res.status(), noticePath).toBe(200)
      expect(res.headers()["content-type"], noticePath).toBe(
        "text/plain; charset=utf-8"
      )
      expect((await res.text()).length, noticePath).toBeGreaterThan(20)
    }

    // 4. Favicons & Open Graph social card
    const favRes = await request.get("/favicon.svg", { maxRedirects: 0 })
    expect(favRes.status()).toBe(200)
    expect(favRes.headers()["content-type"]).toContain("svg")
    expect(await favRes.text()).toContain("<svg")

    const ogRes = await request.get("/og-image.png", { maxRedirects: 0 })
    expect(ogRes.status()).toBe(200)
    expect(ogRes.headers()["content-type"]).toContain("image/png")
    const ogBody = await ogRes.body()
    expect(ogBody.byteLength).toBeGreaterThan(1000)
    expect(ogBody.byteLength).toBeLessThan(150 * 1024)

    // 5. RFC 7233 206 Partial Content & 416 Range Not Satisfiable on .mp4 and .mp3
    for (const mediaPath of ["/screens/video/0.mp4", "/screens/music/0.mp3"]) {
      const partial = await request.get(mediaPath, {
        headers: { Range: "bytes=0-1023" },
        maxRedirects: 0,
      })
      expect(partial.status(), `${mediaPath} 206`).toBe(206)
      expect(partial.headers()["accept-ranges"]).toBe("bytes")
      expect(partial.headers()["content-range"]).toMatch(/^bytes 0-1023\/\d+$/)
      expect(partial.headers()["content-length"]).toBe("1024")
      expect(partial.headers()["cache-control"]).toBe("public, max-age=604800")
      expect(partial.headers()["x-content-type-options"]).toBe("nosniff")
      expect((await partial.body()).byteLength).toBe(1024)

      const invalidRange = await request.get(mediaPath, {
        headers: { Range: "bytes=999999999-" },
        maxRedirects: 0,
      })
      expect(invalidRange.status(), `${mediaPath} 416`).toBe(416)
      expect(invalidRange.headers()["accept-ranges"]).toBe("bytes")
      expect(invalidRange.headers()["content-range"]).toMatch(/^bytes \*\/\d+$/)
      expect(invalidRange.headers()["x-content-type-options"]).toBe("nosniff")
    }

    // 5b. Nonexistent media paths must return 404 (never 200/206 SPA HTML fallback)
    for (const missingPath of [
      "/screens/video/missing.mp4",
      "/screens/music/missing.mp3",
    ]) {
      const plainMissing = await request.get(missingPath, { maxRedirects: 0 })
      expect(plainMissing.status(), `${missingPath} plain 404`).toBe(404)
      expect(plainMissing.headers()["x-content-type-options"]).toBe("nosniff")
      expect(plainMissing.headers()["cache-control"]).toBe("no-store")
      expect(await plainMissing.text()).not.toMatch(/<!doctype|<html/i)

      const rangeMissing = await request.get(missingPath, {
        headers: { Range: "bytes=0-10" },
        maxRedirects: 0,
      })
      expect(rangeMissing.status(), `${missingPath} range 404`).toBe(404)
      expect(rangeMissing.headers()["x-content-type-options"]).toBe("nosniff")
      expect(rangeMissing.headers()["cache-control"]).toBe("no-store")
      expect(await rangeMissing.text()).not.toMatch(/<!doctype|<html/i)

      const headMissing = await request.head(missingPath, { maxRedirects: 0 })
      expect(headMissing.status(), `${missingPath} HEAD 404`).toBe(404)
      expect(headMissing.headers()["x-content-type-options"]).toBe("nosniff")
      expect(headMissing.headers()["cache-control"]).toBe("no-store")
      expect((await headMissing.body()).byteLength).toBe(0)
    }

    // 6. Zero first-paint dark flash on / (default Light chrome #f5f5f5)
    await page.goto("/")
    await page.frameLocator("iframe").locator("#workspace").waitFor()
    const bootChrome = await page.evaluate(() => ({
      studioTheme: document.documentElement.dataset.studioTheme,
      hasDarkClass: document.documentElement.classList.contains("dark"),
      bg: getComputedStyle(document.querySelector("header.top")!)
        .backgroundColor,
      themeColor: document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]'
      )?.content,
      title: document.title,
    }))
    expect(bootChrome.studioTheme).toBe("light")
    expect(bootChrome.hasDarkClass).toBe(false)
    expect(bootChrome.bg).toBe("rgb(245, 245, 245)")
    expect(bootChrome.themeColor).toBe("#f5f5f5")
    expect(bootChrome.title).toBe("Themattic — Theme Studio for shadcn/ui")

    // 7. Route normalization: /overview -> /, /THEMES -> /themes, legacy #Route -> /route
    await page.goto("/overview")
    await page.waitForURL(/\/$/)
    expect(new URL(page.url()).pathname).toBe("/")

    await page.goto("/THEMES")
    await page.waitForURL(/\/themes$/)
    expect(new URL(page.url()).pathname).toBe("/themes")
    expect(await page.title()).toBe("Themes · Themattic")

    await page.goto("/#Themes")
    await page.waitForURL(/\/themes$/)
    expect(new URL(page.url()).hash).toBe("")
    expect(new URL(page.url()).pathname).toBe("/themes")

    await page.goto("/#Charts/area")
    await page.waitForURL(/\/charts\/area$/)
    expect(new URL(page.url()).hash).toBe("")
    expect(new URL(page.url()).pathname).toBe("/charts/area")

    await page.goto("/?panel=materials#Overview")
    await page.waitForURL(/\/\?panel=materials$/)
    expect(new URL(page.url()).pathname).toBe("/")
    expect(new URL(page.url()).search).toBe("?panel=materials")
    expect(new URL(page.url()).hash).toBe("")

    collector.assertNoErrors()
  })

  test("Native video (/video) and audio (/music) load valid metadata over Range Worker with zero media errors", async ({
    page,
  }) => {
    const collector = attachErrorListeners(page)
    const frame = page.frameLocator("iframe")

    // Video screen: load metadata for real .mp4 element over 206 Range Worker
    await page.goto("/video")
    const video = frame.locator("video").first()
    await video.waitFor()
    const videoState = await video.evaluate(async (el) => {
      const media = el as HTMLVideoElement
      let mediaError: string | null = null
      media.addEventListener("error", () => {
        mediaError = `video error code ${media.error?.code ?? "unknown"}`
      })
      if (media.readyState < 1) {
        media.preload = "metadata"
        media.load()
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(
            () =>
              reject(new Error("Timed out waiting for video loadedmetadata")),
            15_000
          )
          media.addEventListener(
            "loadedmetadata",
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true }
          )
          media.addEventListener(
            "error",
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true }
          )
        })
      }
      return {
        readyState: media.readyState,
        duration: media.duration,
        mediaError,
        hasError: Boolean(media.error),
      }
    })
    expect(videoState.mediaError).toBeNull()
    expect(videoState.hasError).toBe(false)
    expect(videoState.readyState).toBeGreaterThanOrEqual(1)
    expect(Number.isFinite(videoState.duration)).toBe(true)
    expect(videoState.duration).toBeGreaterThan(0)

    // Music screen: load metadata for real .mp3 element over 206 Range Worker
    await page.goto("/music")
    await frame.locator(".demo-surface").filter({ hasText: /\S/ }).waitFor()
    const audio = frame.locator("audio").first()
    await audio.waitFor({ state: "attached" })
    const audioState = await audio.evaluate(async (el) => {
      const media = el as HTMLAudioElement
      let mediaError: string | null = null
      media.addEventListener("error", () => {
        mediaError = `audio error code ${media.error?.code ?? "unknown"}`
      })
      if (media.readyState < 1) {
        media.preload = "metadata"
        media.load()
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(
            () =>
              reject(new Error("Timed out waiting for audio loadedmetadata")),
            15_000
          )
          media.addEventListener(
            "loadedmetadata",
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true }
          )
          media.addEventListener(
            "error",
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true }
          )
        })
      }
      return {
        readyState: media.readyState,
        duration: media.duration,
        mediaError,
        hasError: Boolean(media.error),
      }
    })
    expect(audioState.mediaError).toBeNull()
    expect(audioState.hasError).toBe(false)
    expect(audioState.readyState).toBeGreaterThanOrEqual(1)
    expect(Number.isFinite(audioState.duration)).toBe(true)
    expect(audioState.duration).toBeGreaterThan(0)

    collector.assertNoErrors()
  })
})
