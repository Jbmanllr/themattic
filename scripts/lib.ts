import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

export const HTML_ENTRIES = [
  "index.html",
  "preview.html",
  "consumer.html",
] as const

export function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath))
    } else if (entry.isFile()) {
      results.push(fullPath)
    }
  }
  return results.sort()
}
