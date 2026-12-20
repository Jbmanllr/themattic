import { useState } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Picker, choices } from "@/components/Picker"
import {
  adapterCoverageStats,
  stockRuleLists,
  stockUpstream,
} from "./adapterCoverage"
import { StudioSubsection } from "./StudioField"
import "./stock-classes-tab.css"

const {
  entries: coverageEntries,
  totalStockFiles,
  adaptedFileCount,
  passThroughCount,
  totalClassLists,
} = adapterCoverageStats

export function StockClassesTab() {
  const componentFiles = Object.keys(stockRuleLists)
  const [file, select] = useState(
    Object.hasOwn(stockRuleLists, "button.tsx")
      ? "button.tsx"
      : (componentFiles[0] ?? "")
  )
  const [index, pick] = useState(0)
  const entries = stockRuleLists[file] ?? []
  const rule = entries[index] ?? entries[0]

  const replacementEntries = rule
    ? Object.entries(rule.replace).filter(
        (entry): entry is [string, readonly string[]] => Array.isArray(entry[1])
      )
    : []
  const removed = rule?.remove ?? []
  const added = rule?.add ?? []
  const anchors = rule?.match ?? []

  return (
    <>
      {rule && (
        <>
          <p>
            Inspect primary token-level transforms from{" "}
            <code>@themattic/core/rules.json</code>. The component API and
            caller <code>className</code> overrides stay intact.
          </p>
          <div className="rules-upstream-meta">
            <span>
              Baseline: <code>{stockUpstream.repo}</code> ·{" "}
              <code>{stockUpstream.style}</code>
            </span>
            <span>
              <code>shadcn@{stockUpstream.shadcnVersion}</code> ·{" "}
              <code>{stockUpstream.commit.slice(0, 7)}</code> ·{" "}
              {stockUpstream.date}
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
      )}

      <StudioSubsection
        title={`Adapter coverage · ${adaptedFileCount} adapted files`}
      >
        <p>
          {totalStockFiles} Stock components · {adaptedFileCount} adapted (
          {totalClassLists} class lists) · {passThroughCount} pass-through
        </p>
        <div className="coverage-table-wrap">
          <Table aria-label="Adapter coverage">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Stock component</TableHead>
                <TableHead scope="col" className="text-right">
                  Adapted class lists
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coverageEntries.map((entry) => (
                <TableRow key={entry.file}>
                  <TableCell>
                    <code>{entry.file}</code>
                  </TableCell>
                  <TableCell className="text-right">
                    <code>{entry.count}</code>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </StudioSubsection>
    </>
  )
}
