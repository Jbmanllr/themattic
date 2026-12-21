import assert from "node:assert/strict"
import { describe, it } from "node:test"
import worker, { type RangeWorkerEnv } from "../../worker/index.ts"

function createAssets(
  files: Record<string, { body: Uint8Array; type: string; etag?: string }>
) {
  const calls: Request[] = []
  const env: RangeWorkerEnv = {
    ASSETS: {
      async fetch(input) {
        const request = input instanceof Request ? input : new Request(input)
        calls.push(request)
        const pathname = new URL(request.url).pathname
        const entry = files[pathname]
        if (!entry) {
          return new Response("Not Found", { status: 404 })
        }
        const headers = new Headers({
          "Content-Type": entry.type,
          "Content-Length": String(entry.body.byteLength),
        })
        if (entry.etag) headers.set("ETag", entry.etag)
        return new Response(new Uint8Array(entry.body), {
          status: 200,
          headers,
        })
      },
    },
  }
  return { env, calls }
}

const sampleBytes = Uint8Array.from({ length: 4096 }, (_, i) => i % 251)

describe("RFC 7233 byte-range media Worker", () => {
  it("returns 206 Partial Content for a valid byte range with one ASSETS.fetch call", async () => {
    const { env, calls } = createAssets({
      "/screens/video/1.mp4": {
        body: sampleBytes,
        type: "video/mp4",
        etag: '"video-1"',
      },
    })

    const response = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        headers: { Range: "bytes=0-1023" },
      }),
      env
    )

    assert.equal(calls.length, 1)
    assert.equal(calls[0].headers.has("Range"), false)
    assert.equal(response.status, 206)
    assert.equal(response.headers.get("Accept-Ranges"), "bytes")
    assert.equal(response.headers.get("Content-Range"), "bytes 0-1023/4096")
    assert.equal(response.headers.get("Content-Length"), "1024")
    assert.equal(
      response.headers.get("Cache-Control"),
      "public, max-age=604800"
    )
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(response.headers.get("Content-Type"), "video/mp4")
    assert.equal(response.headers.get("ETag"), '"video-1"')
    assert.deepEqual(
      new Uint8Array(await response.arrayBuffer()),
      sampleBytes.slice(0, 1024)
    )
  })

  it("handles open-ended, suffix, and end-clamped byte ranges", async () => {
    const { env } = createAssets({
      "/screens/music/1.mp3": { body: sampleBytes, type: "audio/mpeg" },
    })

    const openEnded = await worker.fetch(
      new Request("https://themattic.example/screens/music/1.mp3", {
        headers: { Range: "bytes=3072-" },
      }),
      env
    )
    assert.equal(openEnded.status, 206)
    assert.equal(openEnded.headers.get("Content-Range"), "bytes 3072-4095/4096")
    assert.equal(openEnded.headers.get("Content-Length"), "1024")
    assert.deepEqual(
      new Uint8Array(await openEnded.arrayBuffer()),
      sampleBytes.slice(3072)
    )

    const suffix = await worker.fetch(
      new Request("https://themattic.example/screens/music/1.mp3", {
        headers: { Range: "bytes=-256" },
      }),
      env
    )
    assert.equal(suffix.status, 206)
    assert.equal(suffix.headers.get("Content-Range"), "bytes 3840-4095/4096")
    assert.equal(suffix.headers.get("Content-Length"), "256")
    assert.deepEqual(
      new Uint8Array(await suffix.arrayBuffer()),
      sampleBytes.slice(3840)
    )

    const clamped = await worker.fetch(
      new Request("https://themattic.example/screens/music/1.mp3", {
        headers: { Range: "bytes=4000-99999" },
      }),
      env
    )
    assert.equal(clamped.status, 206)
    assert.equal(clamped.headers.get("Content-Range"), "bytes 4000-4095/4096")
    assert.equal(clamped.headers.get("Content-Length"), "96")
    assert.deepEqual(
      new Uint8Array(await clamped.arrayBuffer()),
      sampleBytes.slice(4000)
    )
  })

  it("returns 416 with Content-Range bytes */<total> for unsatisfiable or malformed ranges", async () => {
    const { env, calls } = createAssets({
      "/screens/video/1.mp4": { body: sampleBytes, type: "video/mp4" },
    })

    for (const header of [
      "bytes=4096-",
      "bytes=999999999-",
      "bytes=500-100",
      "bytes=-0",
      "bytes=abc",
      "bytes=-",
    ]) {
      const response = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: header },
        }),
        env
      )
      assert.equal(response.status, 416, `expected 416 for ${header}`)
      assert.equal(response.headers.get("Content-Range"), "bytes */4096")
      assert.equal(response.headers.get("Accept-Ranges"), "bytes")
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
      assert.equal((await response.arrayBuffer()).byteLength, 0)
    }
    assert.equal(calls.length, 6)
  })

  it("serves full 200 OK with media headers when Range is absent, multi-range, or non-bytes", async () => {
    const { env, calls } = createAssets({
      "/screens/music/1.mp3": { body: sampleBytes, type: "audio/mpeg" },
    })

    for (const headers of [
      {},
      { Range: "bytes=0-10, 20-30" },
      { Range: "items=0-10" },
    ]) {
      const response = await worker.fetch(
        new Request("https://themattic.example/screens/music/1.mp3", {
          headers,
        }),
        env
      )
      assert.equal(response.status, 200)
      assert.equal(response.headers.get("Accept-Ranges"), "bytes")
      assert.equal(
        response.headers.get("Cache-Control"),
        "public, max-age=604800"
      )
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
      assert.equal(response.headers.get("Content-Length"), "4096")
      assert.deepEqual(
        new Uint8Array(await response.arrayBuffer()),
        sampleBytes
      )
    }
    assert.equal(calls.length, 3)
  })

  it("passes through 404 assets and rejects unsupported HTTP methods with 405", async () => {
    const { env, calls } = createAssets({})

    const missing = await worker.fetch(
      new Request("https://themattic.example/screens/video/missing.mp4", {
        headers: { Range: "bytes=0-1023" },
      }),
      env
    )
    assert.equal(missing.status, 404)
    assert.equal(missing.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(calls.length, 1)

    const post = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "POST",
      }),
      env
    )
    assert.equal(post.status, 405)
    assert.equal(post.headers.get("Allow"), "GET, HEAD")
    assert.equal(calls.length, 1)
  })

  it("returns 404 with nosniff and no-store when ASSETS falls back to 200 text/html SPA shell", async () => {
    const calls: Request[] = []
    let cancelCount = 0
    const spaHtml = new TextEncoder().encode(
      "<!doctype html><html><body>SPA fallback</body></html>"
    )
    const env: RangeWorkerEnv = {
      ASSETS: {
        async fetch(input) {
          const request = input instanceof Request ? input : new Request(input)
          calls.push(request)
          const body = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(spaHtml)
              controller.close()
            },
            cancel() {
              cancelCount += 1
            },
          })
          return new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Content-Length": String(spaHtml.byteLength),
            },
          })
        },
      },
    }

    const plainGet = await worker.fetch(
      new Request("https://themattic.example/screens/video/missing.mp4"),
      env
    )
    assert.equal(plainGet.status, 404)
    assert.equal(plainGet.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(plainGet.headers.get("Cache-Control"), "no-store")
    assert.doesNotMatch(await plainGet.text(), /<!doctype|<html/i)

    const rangeGet = await worker.fetch(
      new Request("https://themattic.example/screens/video/missing.mp4", {
        headers: { Range: "bytes=0-10" },
      }),
      env
    )
    assert.equal(rangeGet.status, 404)
    assert.equal(rangeGet.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(rangeGet.headers.get("Cache-Control"), "no-store")
    assert.doesNotMatch(await rangeGet.text(), /<!doctype|<html/i)

    const headMissing = await worker.fetch(
      new Request("https://themattic.example/screens/music/missing.mp3", {
        method: "HEAD",
        headers: { Range: "bytes=0-10" },
      }),
      env
    )
    assert.equal(headMissing.status, 404)
    assert.equal(headMissing.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(headMissing.headers.get("Cache-Control"), "no-store")
    assert.equal((await headMissing.arrayBuffer()).byteLength, 0)

    assert.equal(calls.length, 3)
    assert.equal(cancelCount, 3)
  })

  it("handles HEAD with valid Content-Length without buffering the asset body", async () => {
    const calls: Request[] = []
    let pullCount = 0
    let cancelCount = 0
    const env: RangeWorkerEnv = {
      ASSETS: {
        async fetch(input) {
          const request = input instanceof Request ? input : new Request(input)
          calls.push(request)
          const body = new ReadableStream<Uint8Array>(
            {
              pull(controller) {
                pullCount += 1
                controller.enqueue(new Uint8Array(sampleBytes))
                controller.close()
              },
              cancel() {
                cancelCount += 1
              },
            },
            { highWaterMark: 0 }
          )
          return new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(sampleBytes.byteLength),
              ETag: '"video-1"',
            },
          })
        },
      },
    }

    const headFull = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
      }),
      env
    )
    assert.equal(headFull.status, 200)
    assert.equal(headFull.headers.get("Content-Length"), "4096")
    assert.equal(headFull.headers.get("Accept-Ranges"), "bytes")
    assert.equal(
      headFull.headers.get("Cache-Control"),
      "public, max-age=604800"
    )
    assert.equal(headFull.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(headFull.headers.get("ETag"), '"video-1"')
    assert.equal((await headFull.arrayBuffer()).byteLength, 0)

    const headRange = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
        headers: { Range: "bytes=100-199" },
      }),
      env
    )
    assert.equal(headRange.status, 206)
    assert.equal(headRange.headers.get("Content-Range"), "bytes 100-199/4096")
    assert.equal(headRange.headers.get("Content-Length"), "100")
    assert.equal(headRange.headers.get("Accept-Ranges"), "bytes")
    assert.equal(
      headRange.headers.get("Cache-Control"),
      "public, max-age=604800"
    )
    assert.equal(headRange.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal((await headRange.arrayBuffer()).byteLength, 0)

    const headUnsatisfiable = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
        headers: { Range: "bytes=5000-6000" },
      }),
      env
    )
    assert.equal(headUnsatisfiable.status, 416)
    assert.equal(headUnsatisfiable.headers.get("Content-Range"), "bytes */4096")
    assert.equal(headUnsatisfiable.headers.get("Accept-Ranges"), "bytes")
    assert.equal(
      headUnsatisfiable.headers.get("X-Content-Type-Options"),
      "nosniff"
    )
    assert.equal((await headUnsatisfiable.arrayBuffer()).byteLength, 0)

    assert.equal(calls.length, 3)
    assert.equal(
      pullCount,
      0,
      "HEAD with valid Content-Length must not read body"
    )
    assert.equal(
      cancelCount,
      3,
      "HEAD with valid Content-Length must cancel body"
    )
  })

  it("falls back to buffering on HEAD when Content-Length is missing or invalid", async () => {
    for (const badContentLength of [null, "", "not-a-number", "-10", "12.5"]) {
      const calls: Request[] = []
      const env: RangeWorkerEnv = {
        ASSETS: {
          async fetch(input) {
            const request =
              input instanceof Request ? input : new Request(input)
            calls.push(request)
            const headers = new Headers({ "Content-Type": "audio/mpeg" })
            if (badContentLength !== null) {
              headers.set("Content-Length", badContentLength)
            }
            return new Response(new Uint8Array(sampleBytes), {
              status: 200,
              headers,
            })
          },
        },
      }

      const headFull = await worker.fetch(
        new Request("https://themattic.example/screens/music/1.mp3", {
          method: "HEAD",
        }),
        env
      )
      assert.equal(headFull.status, 200)
      assert.equal(headFull.headers.get("Content-Length"), "4096")
      assert.equal((await headFull.arrayBuffer()).byteLength, 0)

      const headRange = await worker.fetch(
        new Request("https://themattic.example/screens/music/1.mp3", {
          method: "HEAD",
          headers: { Range: "bytes=10-19" },
        }),
        env
      )
      assert.equal(headRange.status, 206)
      assert.equal(headRange.headers.get("Content-Range"), "bytes 10-19/4096")
      assert.equal(headRange.headers.get("Content-Length"), "10")
      assert.equal((await headRange.arrayBuffer()).byteLength, 0)

      const headBadRange = await worker.fetch(
        new Request("https://themattic.example/screens/music/1.mp3", {
          method: "HEAD",
          headers: { Range: "bytes=9999-" },
        }),
        env
      )
      assert.equal(headBadRange.status, 416)
      assert.equal(headBadRange.headers.get("Content-Range"), "bytes */4096")
      assert.equal((await headBadRange.arrayBuffer()).byteLength, 0)
      assert.equal(calls.length, 3)
    }
  })

  it("enforces RFC 9110 §13.1.5 If-Range strong ETag comparison with one ASSETS.fetch call", async () => {
    const { env, calls } = createAssets({
      "/screens/video/strong.mp4": {
        body: sampleBytes,
        type: "video/mp4",
        etag: '"video-1"',
      },
      "/screens/video/weak.mp4": {
        body: sampleBytes,
        type: "video/mp4",
        etag: 'W/"video-1"',
      },
      "/screens/video/no-etag.mp4": {
        body: sampleBytes,
        type: "video/mp4",
      },
    })

    // Matching strong ETag -> 206 Partial Content
    const matched = await worker.fetch(
      new Request("https://themattic.example/screens/video/strong.mp4", {
        headers: {
          Range: "bytes=0-1023",
          "If-Range": '"video-1"',
        },
      }),
      env
    )
    assert.equal(matched.status, 206)
    assert.equal(matched.headers.get("Content-Range"), "bytes 0-1023/4096")
    assert.equal(matched.headers.get("Content-Length"), "1024")
    assert.equal(matched.headers.get("ETag"), '"video-1"')
    assert.deepEqual(
      new Uint8Array(await matched.arrayBuffer()),
      sampleBytes.slice(0, 1024)
    )

    // Mismatched ETag, weak client If-Range, HTTP-date, weak asset ETag, missing asset ETag -> full 200
    const fallbackCases: Array<{
      label: string
      path: string
      range: string
      ifRange: string
    }> = [
      {
        label: "mismatched strong ETag",
        path: "/screens/video/strong.mp4",
        range: "bytes=0-1023",
        ifRange: '"video-stale"',
      },
      {
        label:
          "mismatched strong ETag with unsatisfiable range still returns 200",
        path: "/screens/video/strong.mp4",
        range: "bytes=99999-",
        ifRange: '"video-stale"',
      },
      {
        label: "weak If-Range against strong asset ETag",
        path: "/screens/video/strong.mp4",
        range: "bytes=0-1023",
        ifRange: 'W/"video-1"',
      },
      {
        label: "weak If-Range against matching weak asset ETag",
        path: "/screens/video/weak.mp4",
        range: "bytes=0-1023",
        ifRange: 'W/"video-1"',
      },
      {
        label: "strong If-Range against weak asset ETag",
        path: "/screens/video/weak.mp4",
        range: "bytes=0-1023",
        ifRange: '"video-1"',
      },
      {
        label: "If-Range when asset has no ETag",
        path: "/screens/video/no-etag.mp4",
        range: "bytes=0-1023",
        ifRange: '"video-1"',
      },
      {
        label: "HTTP-date If-Range falls back to full 200",
        path: "/screens/video/strong.mp4",
        range: "bytes=0-1023",
        ifRange: "Wed, 21 Oct 2015 07:28:00 GMT",
      },
    ]

    for (const c of fallbackCases) {
      const response = await worker.fetch(
        new Request(`https://themattic.example${c.path}`, {
          headers: {
            Range: c.range,
            "If-Range": c.ifRange,
          },
        }),
        env
      )
      assert.equal(response.status, 200, `expected 200 for ${c.label}`)
      assert.equal(response.headers.get("Content-Range"), null, c.label)
      assert.equal(response.headers.get("Content-Length"), "4096", c.label)
      assert.equal(response.headers.get("Accept-Ranges"), "bytes", c.label)
      assert.equal(
        response.headers.get("Cache-Control"),
        "public, max-age=604800",
        c.label
      )
      assert.equal(
        response.headers.get("X-Content-Type-Options"),
        "nosniff",
        c.label
      )
      assert.deepEqual(
        new Uint8Array(await response.arrayBuffer()),
        sampleBytes,
        c.label
      )
    }

    assert.equal(calls.length, 1 + fallbackCases.length)
  })

  it("applies If-Range on zero-buffer HEAD requests without reading the body", async () => {
    let pullCount = 0
    let cancelCount = 0
    const env: RangeWorkerEnv = {
      ASSETS: {
        async fetch() {
          const body = new ReadableStream<Uint8Array>(
            {
              pull(controller) {
                pullCount += 1
                controller.enqueue(new Uint8Array(sampleBytes))
                controller.close()
              },
              cancel() {
                cancelCount += 1
              },
            },
            { highWaterMark: 0 }
          )
          return new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(sampleBytes.byteLength),
              ETag: '"video-1"',
            },
          })
        },
      },
    }

    const matchedHead = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
        headers: { Range: "bytes=0-99", "If-Range": '"video-1"' },
      }),
      env
    )
    assert.equal(matchedHead.status, 206)
    assert.equal(matchedHead.headers.get("Content-Range"), "bytes 0-99/4096")
    assert.equal(matchedHead.headers.get("Content-Length"), "100")

    const mismatchedHead = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
        headers: { Range: "bytes=0-99", "If-Range": '"video-2"' },
      }),
      env
    )
    assert.equal(mismatchedHead.status, 200)
    assert.equal(mismatchedHead.headers.get("Content-Range"), null)
    assert.equal(mismatchedHead.headers.get("Content-Length"), "4096")

    assert.equal(pullCount, 0)
    assert.equal(cancelCount, 2)
  })

  it("clamps > Number.MAX_SAFE_INTEGER end and suffix ranges to 206 and rejects huge starts with 416", async () => {
    const { env, calls } = createAssets({
      "/screens/video/1.mp4": {
        body: sampleBytes,
        type: "video/mp4",
        etag: '"video-1"',
      },
    })

    for (const header of [
      "bytes=0-9223372036854775807",
      "bytes=-9223372036854775807",
    ]) {
      const response = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: header },
        }),
        env
      )
      assert.equal(response.status, 206, `expected 206 for ${header}`)
      assert.equal(response.headers.get("Content-Range"), "bytes 0-4095/4096")
      assert.equal(response.headers.get("Content-Length"), "4096")
      assert.equal(response.headers.get("Accept-Ranges"), "bytes")
      assert.equal(
        response.headers.get("Cache-Control"),
        "public, max-age=604800"
      )
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
      assert.deepEqual(
        new Uint8Array(await response.arrayBuffer()),
        sampleBytes
      )
    }

    const offsetClamped = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        headers: { Range: "bytes=1024-9223372036854775807" },
      }),
      env
    )
    assert.equal(offsetClamped.status, 206)
    assert.equal(
      offsetClamped.headers.get("Content-Range"),
      "bytes 1024-4095/4096"
    )
    assert.equal(offsetClamped.headers.get("Content-Length"), "3072")
    assert.deepEqual(
      new Uint8Array(await offsetClamped.arrayBuffer()),
      sampleBytes.slice(1024)
    )

    const hugeStart = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        headers: { Range: "bytes=9223372036854775807-" },
      }),
      env
    )
    assert.equal(hugeStart.status, 416)
    assert.equal(hugeStart.headers.get("Content-Range"), "bytes */4096")
    assert.equal(hugeStart.headers.get("Accept-Ranges"), "bytes")
    assert.equal(hugeStart.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal((await hugeStart.arrayBuffer()).byteLength, 0)

    assert.equal(calls.length, 4)
  })

  it("cancels the upstream stream on GET 416 with known Content-Length without pulling the body", async () => {
    const calls: Request[] = []
    let pullCount = 0
    let cancelCount = 0
    const env: RangeWorkerEnv = {
      ASSETS: {
        async fetch(input) {
          const request = input instanceof Request ? input : new Request(input)
          calls.push(request)
          const body = new ReadableStream<Uint8Array>(
            {
              pull(controller) {
                pullCount += 1
                controller.enqueue(new Uint8Array(sampleBytes))
                controller.close()
              },
              cancel() {
                cancelCount += 1
              },
            },
            { highWaterMark: 0 }
          )
          return new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(sampleBytes.byteLength),
              ETag: '"video-1"',
            },
          })
        },
      },
    }

    const unsatisfiableHeaders = [
      "bytes=5000-6000",
      "bytes=9223372036854775807-",
      "bytes=-0",
      "bytes=abc",
    ]
    for (const header of unsatisfiableHeaders) {
      const response = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: header },
        }),
        env
      )
      assert.equal(response.status, 416, `expected 416 for ${header}`)
      assert.equal(response.headers.get("Content-Range"), "bytes */4096")
      assert.equal(response.headers.get("Accept-Ranges"), "bytes")
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
      assert.equal((await response.arrayBuffer()).byteLength, 0)
    }

    assert.equal(calls.length, unsatisfiableHeaders.length)
    assert.equal(
      pullCount,
      0,
      "GET 416 with known Content-Length must not pull the upstream body"
    )
    assert.equal(
      cancelCount,
      unsatisfiableHeaders.length,
      "GET 416 with known Content-Length must cancel the upstream body"
    )
  })

  it("streams GET 200 directly without eager buffering for multi-range, unknown unit, and empty bytes= when Content-Length is known", async () => {
    const calls: Request[] = []
    let pullCount = 0
    let cancelCount = 0
    const env: RangeWorkerEnv = {
      ASSETS: {
        async fetch(input) {
          const request = input instanceof Request ? input : new Request(input)
          calls.push(request)
          const body = new ReadableStream<Uint8Array>(
            {
              pull(controller) {
                pullCount += 1
                controller.enqueue(new Uint8Array(sampleBytes))
                controller.close()
              },
              cancel() {
                cancelCount += 1
              },
            },
            { highWaterMark: 0 }
          )
          return new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(sampleBytes.byteLength),
              ETag: '"video-1"',
            },
          })
        },
      },
    }

    const passthroughHeaders = ["bytes=0-10, 20-30", "items=0-10", "bytes="]
    for (const header of passthroughHeaders) {
      const pullsBefore = pullCount
      const response = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: header },
        }),
        env
      )
      assert.equal(response.status, 200, `expected 200 for ${header}`)
      assert.equal(response.headers.get("Accept-Ranges"), "bytes")
      assert.equal(
        response.headers.get("Cache-Control"),
        "public, max-age=604800"
      )
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
      assert.equal(response.headers.get("Content-Length"), "4096")
      assert.equal(response.headers.get("Content-Type"), "video/mp4")
      assert.equal(response.headers.get("ETag"), '"video-1"')
      assert.equal(
        pullCount,
        pullsBefore,
        `GET 200 for ${header} must stream without eager arrayBuffer() buffering`
      )

      assert.deepEqual(
        new Uint8Array(await response.arrayBuffer()),
        sampleBytes
      )
      assert.equal(pullCount, pullsBefore + 1)
    }

    assert.equal(calls.length, passthroughHeaders.length)
    assert.equal(cancelCount, 0)
  })

  it("streams GET 206 byte ranges when Content-Length is known, canceling upstream once end is sent without full buffering", async () => {
    const CHUNK_SIZE = 1024
    const TOTAL_CHUNKS = sampleBytes.byteLength / CHUNK_SIZE // 4 chunks of 1024 B

    function createChunkedEnv() {
      let pullCount = 0
      let cancelCount = 0
      const env: RangeWorkerEnv = {
        ASSETS: {
          async fetch() {
            let chunkIndex = 0
            const body = new ReadableStream<Uint8Array>(
              {
                pull(controller) {
                  pullCount += 1
                  if (chunkIndex >= TOTAL_CHUNKS) {
                    controller.close()
                    return
                  }
                  const start = chunkIndex * CHUNK_SIZE
                  chunkIndex += 1
                  controller.enqueue(
                    sampleBytes.subarray(start, start + CHUNK_SIZE)
                  )
                  if (chunkIndex >= TOTAL_CHUNKS) {
                    controller.close()
                  }
                },
                cancel() {
                  cancelCount += 1
                },
              },
              { highWaterMark: 0 }
            )
            return new Response(body, {
              status: 200,
              headers: {
                "Content-Type": "video/mp4",
                "Content-Length": String(sampleBytes.byteLength),
                ETag: '"video-stream-1"',
              },
            })
          },
        },
      }
      return {
        env,
        getPullCount: () => pullCount,
        getCancelCount: () => cancelCount,
      }
    }

    // 1. Prefix slice within chunk 0: never pulls chunks 1..3 and cancels upstream immediately
    {
      const { env, getPullCount, getCancelCount } = createChunkedEnv()
      const res = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: "bytes=0-511" },
        }),
        env
      )
      assert.equal(res.status, 206)
      assert.equal(res.headers.get("Content-Range"), "bytes 0-511/4096")
      assert.equal(res.headers.get("Content-Length"), "512")
      assert.equal(res.headers.get("Accept-Ranges"), "bytes")
      assert.equal(res.headers.get("Cache-Control"), "public, max-age=604800")
      assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff")
      assert.equal(
        getPullCount(),
        0,
        "GET 206 with known Content-Length must return before pulling upstream chunks"
      )

      const bytes = new Uint8Array(await res.arrayBuffer())
      assert.deepEqual(bytes, sampleBytes.subarray(0, 512))
      assert.equal(
        getPullCount(),
        1,
        "Range 0-511 should only pull the first 1024-byte chunk"
      )
      assert.equal(
        getCancelCount(),
        1,
        "Range 0-511 should cancel the upstream stream as soon as byte 511 is sent"
      )
    }

    // 2. Cross-chunk slice spanning chunks 0 and 1 (bytes=1000-1500)
    {
      const { env, getPullCount, getCancelCount } = createChunkedEnv()
      const res = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: "bytes=1000-1500" },
        }),
        env
      )
      assert.equal(res.status, 206)
      assert.equal(res.headers.get("Content-Range"), "bytes 1000-1500/4096")
      assert.equal(res.headers.get("Content-Length"), "501")
      assert.equal(getPullCount(), 0)

      const bytes = new Uint8Array(await res.arrayBuffer())
      assert.deepEqual(bytes, sampleBytes.subarray(1000, 1501))
      assert.equal(getPullCount(), 2)
      assert.equal(getCancelCount(), 1)
    }

    // 3. Mid-file slice starting in chunk 2 (bytes=2500-3000) & exact chunk boundary (bytes=1024-2047)
    for (const [start, end, expectedPulls] of [
      [2500, 3000, 3],
      [1024, 2047, 2],
      [4095, 4095, 4],
    ] as const) {
      const { env, getPullCount } = createChunkedEnv()
      const res = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: `bytes=${start}-${end}` },
        }),
        env
      )
      assert.equal(res.status, 206)
      assert.equal(
        res.headers.get("Content-Range"),
        `bytes ${start}-${end}/4096`
      )
      assert.equal(res.headers.get("Content-Length"), String(end - start + 1))
      const bytes = new Uint8Array(await res.arrayBuffer())
      assert.deepEqual(bytes, sampleBytes.subarray(start, end + 1))
      assert.equal(getPullCount(), expectedPulls)
    }

    // 4. Consumer canceling the 206 response body cancels the upstream stream
    {
      const { env, getCancelCount } = createChunkedEnv()
      const res = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: "bytes=0-3000" },
        }),
        env
      )
      assert.equal(res.status, 206)
      await res.body?.cancel("client aborted")
      assert.equal(
        getCancelCount(),
        1,
        "Canceling the 206 response stream must propagate cancel() upstream"
      )
    }

    // 5. Truncated upstream stream closing before range end rejects consumer read cleanly
    {
      const truncatedEnv: RangeWorkerEnv = {
        ASSETS: {
          async fetch() {
            const body = new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(sampleBytes.subarray(0, 100))
                controller.close()
              },
            })
            return new Response(body, {
              status: 200,
              headers: {
                "Content-Type": "video/mp4",
                "Content-Length": "4096",
                ETag: '"video-truncated"',
              },
            })
          },
        },
      }
      const res = await worker.fetch(
        new Request("https://themattic.example/screens/video/1.mp4", {
          headers: { Range: "bytes=0-511" },
        }),
        truncatedEnv
      )
      assert.equal(res.status, 206)
      await assert.rejects(() => res.arrayBuffer(), /Unexpected end of media/)
    }
  })
})
