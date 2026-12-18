import { Picker, choices } from "./Picker";
import { useState } from "react";
import rules from "../package/rules.json";

const lists: Record<string, string[][]> = rules;

export function Changes() {
  const [file, select] = useState("button.tsx");
  const [index, pick] = useState(1);
  const entries = lists[file];
  const [, before, after] = entries[index];
  const prev = before.split(" ").filter(Boolean);
  const next = after.split(" ").filter(Boolean);
  const kept = prev.filter((k) => next.includes(k));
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
            select(name);
            pick(0);
          }}
        />
        <Picker
          label="Class list"
          value={String(index)}
          onChange={(i) => pick(Number(i))}
          items={entries.map(([key], i) => ({ label: key, value: String(i) }))}
        />
      </div>
      <div className="changes">
        <b>Stock values</b>
        <pre>
          {prev.filter((k) => !kept.includes(k)).join("\n") || "No removal"}
        </pre>
        <b>Generated values</b>
        <pre>{next.filter((k) => !kept.includes(k)).join("\n")}</pre>
        {kept.length > 0 && (
          <>
            <b>Kept</b>
            <pre>{kept.join(" ")}</pre>
          </>
        )}
      </div>
    </>
  );
}
