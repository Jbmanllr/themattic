import { useState } from "react"
import { Picker, choices } from "../Picker"
import rules from "@themattic/core/rules.json"

type SiteRule = {
  readonly key: string
  readonly match?: readonly string[]
  readonly remove: readonly string[]
  readonly replace: Readonly<Record<string, readonly string[] | undefined>>
  readonly add: readonly string[]
}

const lists: Readonly<Record<string, readonly SiteRule[]>> = rules.files
const upstream = rules.upstream

export function Changes() {
  const componentFiles = Object.keys(lists)
  const [file, select] = useState(
    Object.hasOwn(lists, "button.tsx")
      ? "button.tsx"
      : (componentFiles[0] ?? "")
  )
  const [index, pick] = useState(0)
  const entries = lists[file] ?? []
  const rule = entries[index] ?? entries[0]
  if (!rule) return null

  const replacementEntries = Object.entries(rule.replace).filter(
    (entry): entry is [string, readonly string[]] => Array.isArray(entry[1])
  )
  const removed = rule.remove
  const added = rule.add
  const anchors = rule.match ?? []

  return (
    <>
      <p>
        Inspect primary token-level transforms from{" "}
        <code>@themattic/core/rules.json</code>. The component API and caller{" "}
        <code>className</code> overrides stay intact.
      </p>
      <div className="rules-upstream-meta">
        <span>
          Baseline: <code>{upstream.repo}</code> · <code>{upstream.style}</code>
        </span>
        <span>
          <code>shadcn@{upstream.shadcnVersion}</code> ·{" "}
          <code>{upstream.commit.slice(0, 7)}</code> · {upstream.date}
        </span>
      </div>
      <div className="source-select">
        <Picker
          label="Source component"
          items={choices(componentFiles)}
          value={file}
          onChange={(name) => {
            select(name)
            pick(0)
          }}
        />
        <Picker
          label="Class list"
          value={String(index)}
          onChange={(i) => pick(Number(i))}
          items={entries.map((entry, i) => ({
            label: entry.key,
            value: String(i),
          }))}
        />
      </div>
      <div className="changes">
        {anchors.length > 0 && (
          <div className="change-section">
            <b>Match context</b>
            <pre className="change-match">{anchors.join(" ")}</pre>
          </div>
        )}
        {removed.length > 0 && (
          <div className="change-section">
            <b>Removed</b>
            <pre className="change-del">{removed.join("\n")}</pre>
          </div>
        )}
        {replacementEntries.length > 0 && (
          <div className="change-section">
            <b>Replaced</b>
            <div className="change-replacements">
              {replacementEntries.map(([fromToken, toTokens]) => (
                <div key={fromToken} className="change-replace-row">
                  <code className="change-del">{fromToken}</code>
                  <span className="change-arrow" aria-hidden="true">
                    →
                  </span>
                  <code className="change-add">{toTokens.join(" ")}</code>
                </div>
              ))}
            </div>
          </div>
        )}
        {added.length > 0 && (
          <div className="change-section">
            <b>Added</b>
            <pre className="change-add">{added.join("\n")}</pre>
          </div>
        )}
      </div>
    </>
  )
}
