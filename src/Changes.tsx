import { Picker, choices } from "./Picker"
import { useState } from "react"
import rules from "@themattic/core/rules.json"

type SiteRule = {
  readonly key: string
  readonly match?: readonly string[]
  readonly remove: readonly string[]
  readonly replace: Readonly<Record<string, readonly string[] | undefined>>
  readonly add: readonly string[]
}

const lists: Readonly<Record<string, readonly SiteRule[]>> = rules.files

export function Changes() {
  const [file, select] = useState("button.tsx")
  const [index, pick] = useState(1)
  const entries = lists[file] ?? []
  const rule = entries[index] ?? entries[0]
  if (!rule) return null

  const replacementEntries = Object.entries(rule.replace).filter(
    (entry): entry is [string, readonly string[]] => Array.isArray(entry[1])
  )
  const stockTokens = [
    ...rule.remove,
    ...replacementEntries.map(([stockToken]) => stockToken),
  ]
  const generatedTokens = [
    ...replacementEntries.flatMap(([, nextTokens]) => nextTokens),
    ...rule.add,
  ]
  const anchors = rule.match ?? []

  return (
    <>
      <p>
        Inspect a class list from the installed adapter. The component API and
        the caller’s className are unchanged.
      </p>
      <div className="source-select">
        <Picker
          label="Source component"
          items={choices(Object.keys(lists))}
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
        <b>Stock values</b>
        <pre>{stockTokens.join("\n") || "No removal"}</pre>
        <b>Generated values</b>
        <pre>{generatedTokens.join("\n")}</pre>
        {anchors.length > 0 && (
          <>
            <b>Match anchors</b>
            <pre>{anchors.join(" ")}</pre>
          </>
        )}
      </div>
    </>
  )
}
