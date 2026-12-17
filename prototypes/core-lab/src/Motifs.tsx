import { useId, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpLeft,
  Ellipsis,
  Focus,
  RotateCcw,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import "./motifs.css";

const series = (count: number) => Array.from({ length: count }, (_, i) => i);

function Waves({ count }: { count: number }) {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".13" y2=".88">
          <stop stopColor="var(--spark)" />
          <stop offset=".34" stopColor="var(--chart-3)" />
          <stop offset=".68" stopColor="var(--chart-4)" />
          <stop offset="1" stopColor="var(--card)" />
        </linearGradient>
      </defs>
      {series(count).map((i) => {
        const t = i / (count - 1);
        return (
          <path
            key={i}
            d={`M-10 ${38 + t * 152} C130 ${-110 + t * 420} 250 ${320 - t * 290} 470 ${-55 + t * 206} V300H-10Z`}
            fill={`url(#${id})`}
            fillOpacity=".84"
            stroke="var(--spark)"
            strokeWidth="1.5"
          />
        );
      })}
    </>
  );
}

function Folds({ count }: { count: number }) {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x1=".28" y1="1" x2=".58" y2="0">
          <stop stopColor="var(--chart-4)" />
          <stop offset=".58" stopColor="var(--chart-3)" />
          <stop offset="1" stopColor="var(--spark)" />
        </linearGradient>
      </defs>
      <g transform={`translate(55 0) skewX(-28) scale(${4 / count} 1)`}>
        {series(count).map((i) => (
          <g key={i} transform={`translate(${i * 115} 0)`}>
            <path d="M0 -12L115 52V212L0 148Z" fill={`url(#${id})`} />
            <path d="M0 -12L115 52V212Z" fill="var(--chart-4)" opacity=".5" />
            <path d="M0 148L115 52V212Z" fill="var(--spark)" opacity=".4" />
            <path
              d="M0 -12L115 52L0 148"
              stroke="var(--gleam)"
              fill="none"
              opacity=".6"
            />
          </g>
        ))}
      </g>
    </>
  );
}

const orbs = [
  [275, 64, 128],
  [106, 145, 80],
  [413, 55, 42],
  [164, 36, 21],
  [379, 194, 64],
  [24, 46, 32],
  [219, 182, 45],
];

function Orbs({ count }: { count: number }) {
  const id = useId();
  return (
    <>
      <defs>
        <radialGradient id={id} cx=".38" cy=".28" r=".74">
          <stop stopColor="var(--gleam)" />
          <stop offset=".22" stopColor="var(--spark)" />
          <stop offset=".51" stopColor="var(--chart-3)" />
          <stop offset=".82" stopColor="var(--chart-4)" />
          <stop offset=".97" stopColor="var(--spark)" />
          <stop offset="1" stopColor="var(--chart-3)" />
        </radialGradient>
      </defs>
      {orbs.slice(0, count).map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${r})`}>
          <circle r="1" fill={`url(#${id})`} />
          <path
            d="M-.87 -.32Q-.64 -.99 .06 -.93Q-.58 -.87 -.87 -.32"
            fill="var(--gleam)"
          />
        </g>
      ))}
    </>
  );
}

function Flutes({ count }: { count: number }) {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id}>
          <stop stopColor="var(--chart-4)" />
          <stop offset=".34" stopColor="var(--chart-3)" />
          <stop offset=".86" stopColor="var(--spark)" />
          <stop offset="1" stopColor="var(--gleam)" />
        </linearGradient>
      </defs>
      <g transform="rotate(-24 230 100)">
        {series(count).map((i) => {
          const t = (i + 0.5) / count;
          const length = 36 + 276 * Math.sin(t * Math.PI);
          return (
            <rect
              key={i}
              x={(460 * i) / count}
              y={100 - length / 2 + 52 * Math.sin(t * 2 * Math.PI)}
              width={460 / count}
              height={length}
              fill={`url(#${id})`}
              rx={230 / count}
            />
          );
        })}
      </g>
    </>
  );
}

const prints = [
  { title: "Waves", sizes: [3, 5, 9], Drawing: Waves },
  { title: "Folds", sizes: [2, 4, 6], Drawing: Folds },
  { title: "Orbs", sizes: [1, 3, orbs.length], Drawing: Orbs },
  { title: "Flutes", sizes: [8, 16, 32], Drawing: Flutes },
];

function Print({ title, sizes, Drawing }: (typeof prints)[number]) {
  const [count, setCount] = useState(sizes[1]);
  const [mirror, setMirror] = useState(false);
  const [invert, setInvert] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        <CardAction>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={title + " options"}
                />
              }
            >
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="motif-menu">
              <DropdownMenuCheckboxItem
                checked={mirror}
                onCheckedChange={setMirror}
              >
                Flip horizontally
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={invert}
                onCheckedChange={setInvert}
              >
                Flip vertically
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setMirror(false);
                  setInvert(false);
                  setCount(sizes[1]);
                }}
              >
                <RotateCcw /> Reset
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="motif-art">
          <svg
            viewBox="0 0 460 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{ scale: `${mirror ? -1 : 1} ${invert ? -1 : 1}` }}
          >
            <Drawing count={count} />
          </svg>
          <ButtonGroup aria-label={title}>
            {sizes.map((n) => (
              <Button
                key={n}
                size="sm"
                variant={count === n ? "secondary" : "outline"}
                aria-pressed={count === n}
                onClick={() => setCount(n)}
              >
                {n}
              </Button>
            ))}
          </ButtonGroup>
        </div>
      </CardContent>
    </Card>
  );
}

const periods = [
  {
    label: "7d",
    total: "1,284",
    heights: [22, 46, 30, 68, 40, 56, 72, 92, 56, 44, 63, 71, 47, 63, 81, 100],
  },
  {
    label: "14d",
    total: "2,318",
    heights: [54, 29, 44, 70, 53, 43, 22, 30, 65, 48, 78, 94, 72, 85, 57, 68],
  },
  {
    label: "30d",
    total: "5,107",
    heights: [37, 58, 70, 46, 40, 60, 48, 60, 93, 78, 70, 52, 44, 71, 91, 77],
  },
];

function Summary({ period }: { period: (typeof periods)[number] }) {
  return (
    <div className="period-summary">
      <div>
        <strong>{period.total}</strong>
        <span>changes</span>
      </div>
      <div className="volume" aria-hidden="true">
        {period.heights.map((height, i) => (
          <i key={i} style={{ height: height + "%" }} />
        ))}
      </div>
    </div>
  );
}

function PeriodExample({
  kind,
  shared,
}: {
  kind: "ButtonGroup" | "ToggleGroup" | "Tabs";
  shared: boolean;
}) {
  const [value, setValue] = useState("7d");
  const selected = periods.find((p) => p.label === value) ?? periods[0];
  const label = kind + " period";
  const choice =
    kind === "ButtonGroup" ? (
      <ButtonGroup aria-label={label} data-tm-segmented={shared}>
        {periods.map(({ label }) => (
          <Button
            key={label}
            size="sm"
            aria-pressed={label === value}
            variant={label === value ? "secondary" : "outline"}
            onClick={() => setValue(label)}
          >
            {label}
          </Button>
        ))}
      </ButtonGroup>
    ) : kind === "ToggleGroup" ? (
      <ToggleGroup
        aria-label={label}
        data-tm-segmented={shared}
        size="sm"
        value={[value]}
        onValueChange={([next]) => {
          if (next) setValue(next);
        }}
      >
        {periods.map(({ label }) => (
          <ToggleGroupItem key={label} value={label}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    ) : (
      <TabsList aria-label={label} data-tm-segmented={shared}>
        {periods.map(({ label }) => (
          <TabsTrigger key={label} value={label}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    );

  const card = (
    <Card>
      <CardHeader>
        <h2>{kind}</h2>
        <CardAction>{choice}</CardAction>
      </CardHeader>
      <CardContent>
        {kind === "Tabs" ? (
          periods.map((period) => (
            <TabsContent key={period.label} value={period.label}>
              <Summary period={period} />
            </TabsContent>
          ))
        ) : (
          <div aria-live="polite" aria-atomic="true">
            <Summary period={selected} />
          </div>
        )}
      </CardContent>
    </Card>
  );
  return kind === "Tabs" ? (
    <Tabs value={value} onValueChange={setValue}>
      {card}
    </Tabs>
  ) : (
    card
  );
}

function SegmentedExamples() {
  const [shared, setShared] = useState(true);
  return (
    <section className="segment-examples" aria-label="Segmented controls">
      <header>
        <h2>Segmented controls</h2>
        <Label>
          <Switch size="sm" checked={shared} onCheckedChange={setShared} />
          Shared finish
        </Label>
      </header>
      <div className="segment-cards">
        {(["ButtonGroup", "ToggleGroup", "Tabs"] as const).map((kind) => (
          <PeriodExample key={kind} kind={kind} shared={shared} />
        ))}
      </div>
    </section>
  );
}

const positions = [
  { value: "start", label: "Top left", Icon: ArrowUpLeft },
  { value: "center", label: "Center", Icon: Focus },
  { value: "end", label: "Bottom right", Icon: ArrowDownRight },
];

export function Motifs() {
  const [position, setPosition] = useState("end");
  return (
    <main className="motifs" data-position={position}>
      <h1 className="sr-only">Motifs and segmented controls</h1>
      <SegmentedExamples />
      <header>
        <h2>Motifs</h2>
        <ToggleGroup
          aria-label="Control position"
          variant="outline"
          spacing={0}
          size="sm"
          value={[position]}
          onValueChange={([next]) => {
            if (next) setPosition(next);
          }}
        >
          {positions.map(({ value, label, Icon }) => (
            <Tooltip key={value}>
              <TooltipTrigger
                render={<ToggleGroupItem value={value} aria-label={label} />}
              >
                <Icon />
              </TooltipTrigger>
              <TooltipContent role="tooltip">{label}</TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>
      </header>
      {prints.map((print) => (
        <Print key={print.title} {...print} />
      ))}
    </main>
  );
}
