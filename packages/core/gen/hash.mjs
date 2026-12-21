import { createHash } from "node:crypto"

/**
 * @param {string} content
 * @returns {string}
 */
export function sha256(content) {
  return createHash("sha256").update(content, "utf8").digest("hex")
}

/**
 * @param {string} content
 * @returns {string}
 */
export function sha256Lf(content) {
  const lf = content.replace(/\r\n/g, "\n")
  return "sha256:" + sha256(lf)
}
