export interface AssetFetcher {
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

  if (rawStart === "") {
    const suffix = Number(rawEnd)
    if (!Number.isSafeInteger(suffix) || suffix <= 0) {
      return { kind: "unsatisfiable" }
    }
    return {
      kind: "satisfiable",
      start: Math.max(0, total - suffix),
      end: total - 1,
    }
  }

  const start = Number(rawStart)
  if (!Number.isSafeInteger(start) || start < 0 || start >= total) {
    return { kind: "unsatisfiable" }
  }

  if (rawEnd === "") {
    return { kind: "satisfiable", start, end: total - 1 }
  }

  const end = Number(rawEnd)
  if (!Number.isSafeInteger(end) || end < start) {
    return { kind: "unsatisfiable" }
  }

  return {
    kind: "satisfiable",
    start,
    end: Math.min(end, total - 1),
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

function buildRangeResponse(
  assetHeaders: Headers,
  total: number,
  rangeHeader: string | null,
  body: ArrayBuffer | null
): Response {
  const parsed = parseByteRange(rangeHeader, total)

  switch (parsed.kind) {
    case "none": {
      const headers = buildMediaHeaders(assetHeaders)
      headers.set("Content-Length", String(total))
      return new Response(body, { status: 200, headers })
    }
    case "unsatisfiable": {
      return new Response(null, {
        status: 416,
        headers: {
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes */${total}`,
          "X-Content-Type-Options": "nosniff",
        },
      })
    }
    case "satisfiable": {
      const { start, end } = parsed
      const length = end - start + 1
      const headers = buildMediaHeaders(assetHeaders)
      headers.set("Content-Range", `bytes ${start}-${end}/${total}`)
      headers.set("Content-Length", String(length))
      return new Response(body !== null ? body.slice(start, end + 1) : null, {
        status: 206,
        headers,
      })
    }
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

    if (isHead) {
      const knownLength = parseContentLength(
        assetResponse.headers.get("Content-Length")
      )
      if (knownLength !== null) {
        await assetResponse.body?.cancel()
        return buildRangeResponse(
          assetResponse.headers,
          knownLength,
          effectiveRangeHeader,
          null
        )
      }
    }

    if (!effectiveRangeHeader && !isHead) {
      const headers = buildMediaHeaders(assetResponse.headers)
      const contentLength = assetResponse.headers.get("Content-Length")
      if (contentLength) headers.set("Content-Length", contentLength)
      return new Response(assetResponse.body, {
        status: 200,
        headers,
      })
    }

    const body = await assetResponse.arrayBuffer()
    return buildRangeResponse(
      assetResponse.headers,
      body.byteLength,
      effectiveRangeHeader,
      isHead ? null : body
    )
  },
}
