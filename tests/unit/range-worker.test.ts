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
        })
        if (request.method !== "HEAD") {
          headers.set("Content-Length", String(entry.body.byteLength))
        }
        if (entry.etag) headers.set("ETag", entry.etag)
        return new Response(
          request.method === "HEAD" ? null : new Uint8Array(entry.body),
          {
            status: 200,
            headers,
          }
        )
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

  it("handles HEAD requests with and without Range without sending a body", async () => {
    const { env, calls } = createAssets({
      "/screens/video/1.mp4": { body: sampleBytes, type: "video/mp4" },
    })

    const headFull = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
      }),
      env
    )
    assert.equal(headFull.status, 200)
    assert.equal(headFull.headers.get("Accept-Ranges"), "bytes")
    assert.equal(headFull.headers.get("Content-Length"), "4096")
    assert.equal(
      headFull.headers.get("Cache-Control"),
      "public, max-age=604800"
    )
    assert.equal((await headFull.arrayBuffer()).byteLength, 0)

    const headRange = await worker.fetch(
      new Request("https://themattic.example/screens/video/1.mp4", {
        method: "HEAD",
        headers: { Range: "bytes=0-99" },
      }),
      env
    )
    assert.equal(headRange.status, 206)
    assert.equal(headRange.headers.get("Content-Range"), "bytes 0-99/4096")
    assert.equal(headRange.headers.get("Content-Length"), "100")
    assert.equal((await headRange.arrayBuffer()).byteLength, 0)
    assert.equal(calls.length, 2)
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
})
