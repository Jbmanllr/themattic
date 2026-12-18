import { useState } from "react";
import { Download } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Picker } from "./Picker";
import { css, type Theme } from "./editor";
import {
  dtcg,
  fitSrgb,
  checks,
  roles,
  clipped,
  matrix,
  zones,
  surfaces,
  type Surface,
} from "./chroma";
import { flatten, type Plans } from "./colorTheme";

function FileLink({ file, data }: { file: string; data: string }) {
  const mime = file.endsWith(".json") ? "application/json" : "text/css";
  return (
    <a
      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
      href={"data:" + mime + ";charset=utf-8," + encodeURIComponent(data)}
      download={file}
    >
      <Download data-icon="inline-start" />
      {file}
    </a>
  );
}
export function ColorFiles({
  theme,
  plans,
  selected,
  project,
  overrides,
}: {
  theme: Theme;
  plans: Plans | null;
  selected: Surface;
  project: string;
  overrides: boolean;
}) {
  const [zone, setZone] = useState(selected);
  const [reduce, setReduce] = useState(false);
  const modes = ["light", "dark"] as const;
  return (
    <div className="theme-files">
      <div>
        <b>Editable project</b>
        <p>
          Save both modes, formulas, references and overrides. Reopen this JSON
          with Import in the toolbar.
        </p>
        <FileLink file="themattic.json" data={project} />
      </div>
      <div>
        <b>shadcn / TweakCN</b>
        <p>
          Standard theme variables for both modes. One surface becomes the page.
          Context, component states and recipes are flattened.
        </p>
        <div>
          {plans && (
            <Picker
              label="Export surface"
              items={zones.map((value) => ({ value, label: surfaces[value] }))}
              value={zone}
              onChange={(v) => {
                const z = zones.find((x) => x === v);
                if (z) setZone(z);
              }}
            />
          )}
          <FileLink file="shadcn.css" data={css(flatten(theme, plans, zone))} />
        </div>
      </div>
      <div>
        <b>Figma · DTCG colors</b>
        {plans ? (
          <>
            <p>
              Import both modes into one collection. Each file contains 105
              resolved sRGB colors with alpha.{" "}
              {overrides ? "Direct CSS overrides are excluded." : ""}
            </p>
            <Label htmlFor="fit-gamut">
              <Switch
                id="fit-gamut"
                size="sm"
                checked={reduce}
                onCheckedChange={setReduce}
              />{" "}
              Reduce chroma to fit sRGB
            </Label>
            <div>
              {modes.map((m) => {
                const values = Object.values(matrix(plans[m], m));
                const audit = values.flatMap((row) => {
                  if (reduce)
                    for (const role of roles) row[role] = fitSrgb(row[role]);
                  return checks(row);
                });
                const count = Object.values(matrix(plans[m], m))
                  .flatMap((row) => Object.values(row))
                  .filter(clipped).length;
                return (
                  <div key={m}>
                    <FileLink
                      file={(m === "dark" ? "Dark" : "Light") + ".tokens.json"}
                      data={dtcg(plans[m], m, reduce)}
                    />
                    <small>
                      {count} {reduce ? "adjusted" : "clipped"} in sRGB
                    </small>
                    <small>
                      {
                        audit.filter((t) => !t.unknown && t.score < t.target)
                          .length
                      }{" "}
                      below target · {audit.filter((t) => t.unknown).length}{" "}
                      unknown
                    </small>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p>
            Switch to Generated mode to generate the seven surface palettes.
          </p>
        )}
      </div>
    </div>
  );
}
