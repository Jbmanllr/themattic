interface AssetFetcher {
  fetch(input: Request | string): Promise<Response>
}

export interface RangeWorkerEnv {
  ASSETS: AssetFetcher
}

const MEDIA_CACHE_CONTROL = "public, max-age=604800"

type ParsedRange =
  | { kind: "none" }
  | { kind: "satisfiable"; start: number; end: number }
  | { kind: "unsatisfiable" }

function parseByteRange(header: string | null, total: number): ParsedRange {
  if (!header) return { kind: "none" }
  const match = /^bytes=(.+)$/i.exec(header.trim())
  if (!match) return { kind: "none" }
  const spec = match[1].trim()
  if (spec.includes(",")) return { kind: "none" }

  const parts = /^(\d*)-(\d*)$/.exec(spec)
  if (!parts) return { kind: "unsatisfiable" }

  const [, rawStart, rawEnd] = parts
  if (rawStart === "" && rawEnd === "") return { kind: "unsatisfiable" }
  if (total <= 0) return { kind: "unsatisfiable" }

  const totalBig = BigInt(total)
  const lastByte = totalBig - 1n

  if (rawStart === "") {
    const suffix = BigInt(rawEnd)
    if (suffix <= 0n) {
      return { kind: "unsatisfiable" }
    }
    return {
      kind: "satisfiable",
      start: suffix >= totalBig ? 0 : Number(totalBig - suffix),
      end: total - 1,
    }
  }

  const start = BigInt(rawStart)
  if (start >= totalBig) {
    return { kind: "unsatisfiable" }
  }

  if (rawEnd === "") {
    return { kind: "satisfiable", start: Number(start), end: total - 1 }
  }

  const end = BigInt(rawEnd)
  if (end < start) {
    return { kind: "unsatisfiable" }
  }

  return {
    kind: "satisfiable",
    start: Number(start),
    end: end < lastByte ? Number(end) : total - 1,
  }
}

function parseContentLength(header: string | null): number | null {
  if (!header) return null
  const trimmed = header.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isSafeInteger(value) ? value : null
}

function isStrongEtag(value: string): boolean {
  return /^"[^"]*"$/.test(value)
}

function ifRangeMatches(
  ifRangeHeader: string | null,
  assetEtag: string | null
): boolean {
  if (ifRangeHeader === null) return true
  const ifRange = ifRangeHeader.trim()
  const etag = assetEtag?.trim() ?? ""
  return isStrongEtag(ifRange) && isStrongEtag(etag) && ifRange === etag
}

function buildMediaHeaders(source: Headers): Headers {
  const headers = new Headers()
  const contentType = source.get("Content-Type")
  if (contentType) headers.set("Content-Type", contentType)
  const etag = source.get("ETag")
  if (etag) headers.set("ETag", etag)
  headers.set("Accept-Ranges", "bytes")
  headers.set("Cache-Control", MEDIA_CACHE_CONTROL)
  headers.set("X-Content-Type-Options", "nosniff")
  return headers
}

function buildFullMediaResponse(
  assetHeaders: Headers,
  contentLength: number | null,
  body: ArrayBuffer | Response["body"]
): Response {
  const headers = buildMediaHeaders(assetHeaders)
  if (contentLength !== null) {
    headers.set("Content-Length", String(contentLength))
  }
  return new Response(body, { status: 200, headers })
}

function buildUnsatisfiableResponse(total: number): Response {
  return new Response(null, {
    status: 416,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes */${total}`,
      "X-Content-Type-Options": "nosniff",
    },
  })
}

function sliceReadableStream(
  source: ReadableStream<Uint8Array>,
  start: number,
  end: number
): ReadableStream<Uint8Array> {
  const reader = source.getReader()
  let offset = 0
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            if (offset <= end) {
              controller.error(
                new RangeError(
                  "Unexpected end of media stream before range end"
                )
              )
            } else {
              controller.close()
            }
            return
          }
          if (value.byteLength === 0) continue
          const chunkStart = offset
          const chunkEnd = offset + value.byteLength - 1
          offset += value.byteLength
          if (chunkEnd < start) continue
          const sliceStart = Math.max(0, start - chunkStart)
          const sliceEnd = Math.min(value.byteLength, end - chunkStart + 1)
          const slice =
            sliceStart === 0 && sliceEnd === value.byteLength
              ? value
              : value.subarray(sliceStart, sliceEnd)
          controller.enqueue(slice)
          if (offset > end) {
            await reader.cancel()
            controller.close()
          }
          return
        }
      },
      async cancel(reason) {
        await reader.cancel(reason)
      },
    },
    { highWaterMark: 0 }
  )
}

function buildPartialMediaResponse(
  assetHeaders: Headers,
  total: number,
  start: number,
  end: number,
  body: ArrayBuffer | ReadableStream<Uint8Array> | null
): Response {
  const length = end - start + 1
  const headers = buildMediaHeaders(assetHeaders)
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`)
  headers.set("Content-Length", String(length))
  return new Response(body, { status: 206, headers })
}

function buildRangeResponse(
  assetHeaders: Headers,
  total: number,
  parsed: ParsedRange,
  body: ArrayBuffer | null
): Response {
  switch (parsed.kind) {
    case "none":
      return buildFullMediaResponse(assetHeaders, total, body)
    case "unsatisfiable":
      return buildUnsatisfiableResponse(total)
    case "satisfiable":
      return buildPartialMediaResponse(
        assetHeaders,
        total,
        parsed.start,
        parsed.end,
        body !== null ? body.slice(parsed.start, parsed.end + 1) : null
      )
    default: {
      const _exhaustive: never = parsed
      return _exhaustive
    }
  }
}

export default {
  async fetch(request: Request, env: RangeWorkerEnv): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: {
          Allow: "GET, HEAD",
          "X-Content-Type-Options": "nosniff",
        },
      })
    }

    const rangeHeader = request.headers.get("Range")
    const ifRangeHeader = request.headers.get("If-Range")
    const isHead = request.method === "HEAD"
    const assetResponse = await env.ASSETS.fetch(
      new Request(request.url, { method: "GET" })
    )

    if (assetResponse.status !== 200) {
      if (isHead) await assetResponse.body?.cancel()
      const headers = new Headers(assetResponse.headers)
      headers.set("X-Content-Type-Options", "nosniff")
      return new Response(isHead ? null : assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers,
      })
    }

    const contentType = assetResponse.headers.get("Content-Type") ?? ""
    if (!/^(?:video|audio)\//i.test(contentType)) {
      await assetResponse.body?.cancel()
      return new Response(isHead ? null : "Not Found", {
        status: 404,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    }

    const effectiveRangeHeader =
      rangeHeader &&
      ifRangeMatches(ifRangeHeader, assetResponse.headers.get("ETag"))
        ? rangeHeader
        : null

    const knownLength = parseContentLength(
      assetResponse.headers.get("Content-Length")
    )

    if (knownLength !== null) {
      const parsed = parseByteRange(effectiveRangeHeader, knownLength)
      if (isHead) {
        await assetResponse.body?.cancel()
        return buildRangeResponse(
          assetResponse.headers,
          knownLength,
          parsed,
          null
        )
      }
      if (parsed.kind === "none") {
        return buildFullMediaResponse(
          assetResponse.headers,
          knownLength,
          assetResponse.body
        )
      }
      if (parsed.kind === "unsatisfiable") {
        await assetResponse.body?.cancel()
        return buildUnsatisfiableResponse(knownLength)
      }
      if (assetResponse.body !== null) {
        return buildPartialMediaResponse(
          assetResponse.headers,
          knownLength,
          parsed.start,
          parsed.end,
          sliceReadableStream(assetResponse.body, parsed.start, parsed.end)
        )
      }
    }

    if (!effectiveRangeHeader && !isHead) {
      return buildFullMediaResponse(
        assetResponse.headers,
        null,
        assetResponse.body
      )
    }

    const body = await assetResponse.arrayBuffer()
    const parsed = parseByteRange(effectiveRangeHeader, body.byteLength)
    return buildRangeResponse(
      assetResponse.headers,
      body.byteLength,
      parsed,
      isHead ? null : body
    )
  },
}
