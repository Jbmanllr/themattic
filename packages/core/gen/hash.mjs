import { createHash } from "node:crypto"

export function sha256Lf(content) {
  const lf = content.replace(/\r\n/g, "\n")
  return "sha256:" + createHash("sha256").update(lf, "utf8").digest("hex")
}
