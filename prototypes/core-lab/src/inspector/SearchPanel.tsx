import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { Search, X } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { isColorToken } from "../editor";
import { TokenField } from "./StudioField";
import type { InspectorHelpers } from "./types";

export function SearchPanel({
  helpers,
  allKeys,
  modifiedKeys,
  otherModeModifiedCount,
  hasColorSystemEdits,
  term,
  onTermChange,
  modifiedOnly,
  onModifiedOnlyChange,
  onClose,
}: {
  helpers: InspectorHelpers;
  allKeys: readonly string[];
  modifiedKeys: ReadonlySet<string>;
  otherModeModifiedCount: number;
  hasColorSystemEdits: boolean;
  term: string;
  onTermChange: (value: string) => void;
  modifiedOnly: boolean;
  onModifiedOnlyChange: (value: boolean) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (
        document.querySelector(
          '[data-slot="dialog-content"],[data-slot="select-content"],[data-slot="dropdown-menu-content"],[data-slot="popover-content"]',
        )
      ) {
        return;
      }
      e.preventDefault();
      close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const query = term.trim().toLowerCase();
  const results = useMemo(() => {
    const base = modifiedOnly
      ? allKeys.filter((k) => modifiedKeys.has(k))
      : allKeys;
    if (!query) return base;
    return base.filter((k) => ("--" + k).includes(query));
  }, [allKeys, modifiedKeys, modifiedOnly, query]);

  const modifiedCount = modifiedKeys.size;
  const otherMode = helpers.mode === "light" ? "dark" : "light";
  const otherNotes = [
    otherModeModifiedCount > 0
      ? `${otherModeModifiedCount} in ${otherMode} mode`
      : "",
    hasColorSystemEdits ? "color palette/recipe active" : "",
  ].filter(Boolean);
  const modifiedTitle = [
    `Show tokens edited in ${helpers.mode} mode`,
    otherNotes.length > 0 ? `(${otherNotes.join(" · ")})` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="search-panel">
      <div className="search-bar-sticky">
        <InputGroup className="find">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
            placeholder="Find a token…"
            aria-label="Find a token"
            value={term}
            onChange={(e) => onTermChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Close token search"
              title="Close search (Esc)"
              onClick={onClose}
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
            onPressedChange={onModifiedOnlyChange}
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
  );
}
