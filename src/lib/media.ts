const mediaBase = (import.meta.env.VITE_MEDIA_BASE ?? "").replace(/\/+$/, "")

export function mediaUrl(path: `/screens/${string}`): string {
  return `${mediaBase}${path}`
}
