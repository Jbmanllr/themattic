import { useEffect, useMemo, useRef } from "react"
import { Search, X } from "lucide-react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Toggle } from "@/components/ui/toggle"
import { isColorToken, otherMode } from "@themattic/theme"
import generatedKeys from "../generated/keys.json"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import { TokenField } from "./StudioField"
import type { InspectorHelpers } from "./types"

export function SearchPanel({
  helpers,
  themeKeys,
  modifiedKeys,
  otherModeModifiedCount,
  hasColorSystemEdits,
}: {
  helpers: InspectorHelpers
  themeKeys: readonly string[]
  modifiedKeys: ReadonlySet<string>
  otherModeModifiedCount: number
  hasColorSystemEdits: boolean
}) {
  const navigation = useWorkspaceNavigation()
  const { searchTerm: term, modifiedOnly } = useWorkspaceSelector(
    navigation,
    (s) => ({
      searchTerm: s.searchTerm,
      modifiedOnly: s.modifiedOnly,
    }),
    shallowEqual
  )
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const allKeys = useMemo(
    () =>
      [
        ...new Set([
          ...themeKeys,
          ...generatedKeys,
          "font-sans",
          "font-serif",
          "font-mono",
          "tracking-normal",
        ]),
      ]
        .filter((k) => !k.startsWith("tm-zone-"))
        .sort(),
    [themeKeys]
  )

  const query = term.trim().toLowerCase()
  const results = useMemo(() => {
    const base = modifiedOnly
      ? allKeys.filter((k) => modifiedKeys.has(k))
      : allKeys
    if (!query) return base
    return base.filter((k) => ("--" + k).includes(query))
  }, [allKeys, modifiedKeys, modifiedOnly, query])

  const modifiedCount = modifiedKeys.size
  const alternateMode = otherMode(helpers.mode)
  const otherNotes = [
    otherModeModifiedCount > 0
      ? `${otherModeModifiedCount} in ${alternateMode} mode`
      : "",
    hasColorSystemEdits ? "color palette / Surface plan active" : "",
  ].filter(Boolean)
  const modifiedTitle = [
    `Show tokens edited in ${helpers.mode} mode`,
    otherNotes.length > 0 ? `(${otherNotes.join(" · ")})` : "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div className="search-panel">
      <div className="search-bar-sticky">
        <InputGroup className="find">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
            data-studio-search="true"
            placeholder="Find a token…"
            aria-label="Find a token"
            value={term}
            onChange={(e) => navigation.setSearchTerm(e.target.value)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Close token search"
              title="Close search (Esc)"
              onClick={navigation.closeSearch}
            >
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <div className="search-filters">
          <Toggle
            size="sm"
            variant="outline"
            className="modified-chip"
            title={modifiedTitle}
            pressed={modifiedOnly}
            onPressedChange={navigation.setModifiedOnly}
          >
            Modified only{modifiedCount > 0 ? ` · ${modifiedCount}` : ""}
          </Toggle>
          <span className="search-count">
            {results.length} {results.length === 1 ? "token" : "tokens"}
          </span>
        </div>
      </div>

      <div className="fields raw">
        {results.length > 0 ? (
          results.map((k) => (
            <TokenField
              key={k}
              helpers={helpers}
              label={"--" + k}
              token={k}
              kind={isColorToken(k) ? "color" : "text"}
            />
          ))
        ) : (
          <p className="search-empty">
            {modifiedOnly && modifiedCount === 0
              ? otherNotes.length > 0
                ? `No token edits in ${helpers.mode} mode (${otherNotes.join(" · ")}).`
                : "No modified tokens yet."
              : "No matching tokens."}
          </p>
        )}
      </div>
    </div>
  )
}
