import { useEffect } from "react"
import { ArrowUpRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import collection from "./generated/collection.json"
import type { Mode, Theme, Tokens } from "@themattic/theme"
import type { CollectionThemeName } from "./shell/themeResolution"
import { loadAllDisplayFonts } from "./themeFonts"
import "./collection.css"

const series = (n: number) => Array.from({ length: n }, (_, i) => i)
type Name = CollectionThemeName

function stops(...colors: string[]) {
  return colors.map((color, i) => (
    <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
  ))
}

// Specular highlights and cast shadows run from upper left to lower right.
function ClayCover({ dark, ink }: { dark: boolean; ink: Tokens }) {
  return (
    <>
      <defs>
        <linearGradient id="clay-bg" x2=".8" y2="1">
          {stops(ink.background, ink.card)}
        </linearGradient>
        <linearGradient id="clay-edge" x2=".68" y2="1">
          {stops("#f7edff", "#cda7ff", "#8f67d2", "#7145b9")}
        </linearGradient>
        <radialGradient id="clay-face" cx=".32" cy=".2" r=".86">
          {stops("#e3ccff", "#cfb0ff", "#bf99ff", "#a784f5")}
        </radialGradient>
        <radialGradient id="clay-button" cx=".28" cy=".2" r=".82">
          {stops("#effff7", "#a6f9de", "#77e8be", "#48be99", "#307976")}
        </radialGradient>
        <radialGradient id="clay-coral" cx=".27" cy=".22" r=".8">
          {stops("#fff3ec", "#ffaba7", "#ff747d", "#d84168", "#ff8e8b")}
        </radialGradient>
        <radialGradient id="clay-peach" cx=".26" cy=".18" r=".82">
          {stops("#fffbeb", "#ffdbaf", "#ffb682", "#ec8562", "#ffca88")}
        </radialGradient>
        <filter id="clay-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      <rect width="408" height="192" fill="url(#clay-bg)" />
      <g
        transform="translate(297 93) rotate(-9)"
        style={{
          filter:
            "drop-shadow(8px 12px 9px #36126f55) drop-shadow(2px 4px 3px #39105d52)",
        }}
      >
        <rect
          x="-69"
          y="-69"
          width="141"
          height="141"
          rx="36"
          fill="url(#clay-edge)"
        />
        <rect
          x="-65"
          y="-65"
          width="132"
          height="132"
          rx="33"
          fill="url(#clay-face)"
          filter="url(#clay-soft)"
        />
        <path
          d="M-62 21V-32Q-62 -62 -32 -62H28"
          stroke="white"
          strokeWidth="8"
          filter="url(#clay-soft)"
          fill="none"
        />
        <path
          d="M-63 7V-34Q-63 -64 -32 -63H26L-32 -61Q-60 -60 -61 -33Z"
          fill="#fff"
        />
        <g
          style={{
            filter:
              "drop-shadow(-3px -3px 3px #fff9) drop-shadow(5px 7px 5px #39187270)",
          }}
        >
          <circle r="40" fill="url(#clay-button)" />
          <path d="M-35 -3Q-32 -32 -3 -35Q-28 -30 -35 -3" fill="white" />
          <path
            d="M-16 0L-5 11L17 -10"
            stroke="#f8fffb"
            strokeWidth="10"
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ filter: "drop-shadow(1px 3px 3px #0d756b9c)" }}
          />
        </g>
      </g>
      <g style={{ filter: "drop-shadow(5px 9px 6px #5b2a9970)" }}>
        <circle cx="215" cy="144" r="24" fill="url(#clay-coral)" />
        <circle cx="373" cy="42" r="16" fill="url(#clay-peach)" />
      </g>
      <text
        x="19"
        y="121"
        fontSize="87"
        fontWeight="960"
        letterSpacing="-5"
        fill={dark ? ink.foreground : ink.primary}
      >
        Clay
      </text>
    </>
  )
}

function ReliefCover({ dark, ink }: { dark: boolean; ink: Tokens }) {
  const light = dark ? "#58769a" : "#ffffff"
  const shade = dark ? "#060e1b" : "#8fa6c0"
  const raised = `drop-shadow(-6px -6px 7px ${light}aa) drop-shadow(8px 9px 9px ${shade}bb)`
  return (
    <>
      <defs>
        <linearGradient id="dial-plate" x2=".62" y2="1">
          {stops(ink.popover, ink.card, ink.background)}
        </linearGradient>
        <linearGradient id="dial-well" x2=".8" y2="1">
          {stops(shade, ink.background, ink.muted, ink.background, light)}
        </linearGradient>
        <linearGradient id="dial-edge" x2=".8" y2="1">
          {stops(light, ink.card, ink.muted)}
        </linearGradient>
        <linearGradient id="dial-orange" x2=".3" y2="1">
          {stops("#ffb671", "#ff8735", "#ee5911")}
        </linearGradient>
      </defs>
      <rect width="408" height="192" fill={ink.background} />
      <g transform="translate(304 96)">
        <circle
          r="78"
          fill="url(#dial-plate)"
          stroke="url(#dial-edge)"
          strokeWidth="2"
          style={{ filter: raised }}
        />
        <circle r="66" fill="url(#dial-well)" />
        <circle r="62" fill={ink.background} style={{ filter: "blur(3px)" }} />
        <path
          d="M-52 0 A52 52 0 0 0 -17.785 48.864"
          fill="none"
          stroke="url(#dial-orange)"
          strokeLinecap="round"
          strokeWidth="23"
          style={{ filter: "drop-shadow(1px 4px 4px #ed671056)" }}
        />
        {series(23).map((i) => (
          <path
            key={i}
            transform={`rotate(${i * 10 - 70})`}
            d={i % 3 === 1 ? "M0 -59v9" : "M0 -59v5"}
            fill="none"
            stroke={ink.foreground}
            strokeOpacity={i % 3 === 1 ? ".52" : ".25"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
        <circle
          r="36"
          fill="url(#dial-plate)"
          stroke="url(#dial-edge)"
          strokeWidth="2.5"
          style={{ filter: raised }}
        />
        <circle r="12" fill="url(#dial-well)" />
        <circle r="9" fill="#1d3456" stroke="#10213e" />
        <circle
          cx="-2"
          cy="-2"
          r="5"
          fill="#52698a"
          style={{ filter: "blur(2px)" }}
        />
      </g>
      <text
        x="20"
        y="120"
        fontSize="74"
        fontWeight="805"
        letterSpacing="-4"
        fill={ink.foreground}
      >
        Relief
      </text>
    </>
  )
}

function StudioCover({ dark, ink }: { dark: boolean; ink: Tokens }) {
  return (
    <>
      <defs>
        <linearGradient id="vu-panel" x2=".22" y2="1">
          {stops(ink.muted, ink.popover, ink.card, ink.background, ink.border)}
        </linearGradient>
        <pattern
          id="vu-grain"
          width="11"
          height="5"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 0H11M0 3H11" stroke="#fff" opacity=".12" />
          <path d="M0 1H11" stroke="#000" opacity=".06" />
        </pattern>
        <linearGradient id="vu-rim" x2="0" y2="1">
          {stops("#3d4147", "#888c91", "#e7ebed", "#fff")}
        </linearGradient>
        <radialGradient id="vu-scale" cx=".5" cy=".58" r=".66">
          {stops(
            "#fffde0",
            "#fff0b9",
            dark ? "#ffc26a" : "#ffdf94",
            "#c98446",
            "#6c4024"
          )}
        </radialGradient>
        <linearGradient id="vu-rocker" x2=".95" y2=".05">
          {stops(
            "#ae1b05",
            "#f43511",
            "#e1310d",
            "#ff5121",
            "#ff5728",
            "#be240d"
          )}
        </linearGradient>
      </defs>
      <rect width="408" height="192" fill="url(#vu-panel)" />
      <rect width="408" height="192" fill="url(#vu-grain)" />
      <text
        x="20"
        y="99"
        fontSize="64"
        fontWeight="725"
        letterSpacing="-3.8"
        fill={ink.foreground}
      >
        Studio
      </text>
      <g transform="translate(24 117)">
        <rect
          width="58"
          height="31"
          rx="7"
          fill="#17171a"
          stroke="url(#vu-rim)"
          strokeWidth="3"
        />
        <path
          d="M9 4Q29 6 47 2Q54 1 54 7V23Q54 30 47 29Q29 25 9 28Q5 28 5 23V9Q5 4 9 4Z"
          fill="url(#vu-rocker)"
        />
        <path
          d="M9 5Q28 7 48 3"
          fill="none"
          stroke="#ffaf89"
          strokeWidth="1.5"
        />
        <path d="M44 10V21" stroke="#fff5cb" strokeWidth="2.5" />
        {series(5).map((i) => (
          <path
            key={i}
            d={`M${11 + i * 3} 8v16`}
            stroke="#8b190a"
            opacity=".42"
          />
        ))}
      </g>
      <g transform="translate(301 150)">
        <rect
          x="-87"
          y="-120"
          width="174"
          height="132"
          rx="13"
          fill="#232224"
          stroke="url(#vu-rim)"
          strokeWidth="4"
        />
        <rect
          x="-80"
          y="-113"
          width="160"
          height="118"
          rx="8"
          fill="url(#vu-scale)"
        />
        <path
          d="M-68 -53A86 86 0 0 1 68 -53"
          fill="none"
          stroke="#352a1e"
          strokeWidth="2"
        />
        <path
          d="M22 -83A86 86 0 0 1 68 -53"
          fill="none"
          stroke="#d22a13"
          strokeWidth="5"
        />
        {series(41).map((i) => (
          <path
            key={i}
            d={i % 5 ? "M0 -85v6" : "M0 -85v14"}
            transform={`rotate(${(i - 20) * 2.6})`}
            stroke={i >= 26 ? "#c61a0e" : "#352a1e"}
            strokeWidth={i % 5 ? 1.2 : 2}
          />
        ))}
        {["−20", "−10", "−7", "−5", "−3", "0", "+1", "+2", "+3"].map(
          (label, i) => (
            <text
              key={label}
              transform={`rotate(${(i - 4) * 12})`}
              y="-91"
              fontSize="10"
              fontWeight="720"
              textAnchor="middle"
              fill={i > 5 ? "#c61a0e" : "#352a1e"}
            >
              {label}
            </text>
          )
        )}
        <text
          y="-30"
          fontSize="15"
          fontWeight="700"
          letterSpacing="2"
          textAnchor="middle"
          fill="#412716"
        >
          VU
        </text>
        <path
          d="M-2 0L42 -86L2 0Z"
          fill="#b31c0e"
          style={{ filter: "drop-shadow(3px 1px 1.5px #6f170578)" }}
        />
        <path d="M-34 6V-4Q0 -25 34 -4V6" fill="#282423" />
        <circle cy="-4" r="6" fill="url(#vu-rim)" />
        <path
          d="M-80 -46V-105Q-80 -113 -72 -113H58Z"
          fill="#fff"
          opacity=".16"
        />
      </g>
    </>
  )
}

function GlassCover({ dark, ink }: { dark: boolean; ink: Tokens }) {
  return (
    <>
      <defs>
        <linearGradient id="glass-bloom" x1=".1" y1=".3" x2=".95" y2=".8">
          {dark
            ? stops("#281631", "#51254c", "#9a315f", "#472078")
            : stops("#fff2e9", "#ffd9e9", "#ff9fb9", "#ac78e3")}
        </linearGradient>
        <radialGradient id="glass-rose" cx=".36" cy=".2" r=".83">
          {stops("#fff0bc", "#ff996b", "#ff3069", "#af006b", "#58248b")}
        </radialGradient>
        <linearGradient id="glass-pane" x2=".84" y2="1">
          {stops("#ffffffc9", "#ffedf858", "#f7e5ff36", "#dab9ff84")}
        </linearGradient>
        <linearGradient id="glass-edge" x2=".44" y2="1">
          {stops("#ffffffe6", "#ffffff94", "#ffc2f14d", "#ffffff82", "#fff")}
        </linearGradient>
        <radialGradient id="glass-plum" cx=".32" cy=".17" r=".89">
          {stops("#ffc0e6", "#ed739e", "#ab47aa", "#58118b", "#431576")}
        </radialGradient>
        <clipPath id="glass-window">
          <rect
            x="207"
            y="50"
            width="141"
            height="109"
            rx="24"
            transform="rotate(-12 277 104)"
          />
        </clipPath>
        <g id="glass-light">
          <rect
            x="267"
            y="12"
            width="137"
            height="110"
            rx="24"
            transform="rotate(14 336 67)"
            fill="url(#glass-pane)"
            stroke="url(#glass-edge)"
            strokeWidth="2"
          />
          <circle cx="320" cy="78" r="53" fill="url(#glass-rose)" />
          <circle cx="287" cy="174" r="57" fill="url(#glass-plum)" />
        </g>
      </defs>
      <rect width="408" height="192" fill="url(#glass-bloom)" />
      <use href="#glass-light" />
      <g clipPath="url(#glass-window)">
        <use href="#glass-light" style={{ filter: "blur(13px)" }} />
      </g>
      <rect
        x="207"
        y="50"
        width="141"
        height="109"
        rx="24"
        transform="rotate(-12 277 104)"
        fill="url(#glass-pane)"
        stroke="url(#glass-edge)"
        strokeWidth="2.5"
        style={{ filter: "drop-shadow(6px 13px 10px #74104947)" }}
      />
      <text
        x="20"
        y="119"
        fontSize="71"
        fontWeight="600"
        letterSpacing="-4.6"
        fill={ink.foreground}
      >
        Glass
      </text>
    </>
  )
}

function LiquidCover({ dark, ink }: { dark: boolean; ink: Tokens }) {
  return (
    <>
      <defs>
        <linearGradient id="ocean" x1=".17" y1=".6" x2=".87" y2=".4">
          {dark
            ? stops("#02152d", "#043961", "#137daa", "#11c0c7")
            : stops("#dafaff", "#a8f3ff", "#51eee1", "#16b3cc")}
        </linearGradient>
        <linearGradient id="ocean-swell" x1=".58" y1=".8" x2=".88" y2=".25">
          {stops("#0245df", "#057bbf", "#09b7cb", "#6bfff1", "#baffff")}
        </linearGradient>
        <linearGradient id="ocean-ray" x1=".22" y1=".9" x2=".95" y2=".24">
          {stops("#fff7b600", "#fff1ab", "#ffb735", "#fff2aa", "#fff7b600")}
        </linearGradient>
        <radialGradient id="ocean-lens" cx=".47" cy=".45" r=".57">
          <stop stopColor="#c8ffff" stopOpacity=".05" />
          <stop offset=".69" stopColor="#00a0df" stopOpacity=".09" />
          <stop offset=".84" stopColor="#002794" stopOpacity=".53" />
          <stop offset=".91" stopColor="#30e5ff" stopOpacity=".86" />
          <stop offset=".96" stopColor="#edffff" />
          <stop offset="1" stopColor="#a8edff" />
        </radialGradient>
        <linearGradient id="ocean-edge" x2=".37" y2="1">
          {stops("#fff", "#d4ffff", "#0031c4a6", "#c4f0ff", "#fff")}
        </linearGradient>
        <g id="liquid-drop">
          <path
            d="M-63 -8C-60 -48 -21 -74 21 -60C68 -44 67 -7 55 25C43 58 0 75 -33 54Q-65 34 -63 -8Z"
            fill="url(#ocean-lens)"
            stroke="url(#ocean-edge)"
            strokeWidth="2.2"
          />
          <path
            d="M-54 -12Q-36 -68 16 -56Q-28 -60 -54 -12M-32 49Q13 65 47 27Q17 72 -32 49"
            fill="#fff"
          />
          <ellipse
            cx="-25"
            cy="-45"
            rx="13"
            ry="3"
            fill="#fff"
            transform="rotate(-32 -25 -45)"
            opacity=".86"
          />
        </g>
      </defs>
      <rect width="408" height="192" fill="url(#ocean)" />
      <path
        d="M-15 212C212 123 293 197 374 -24H432V203Z"
        fill="url(#ocean-swell)"
      />
      <path
        d="M142 197C300 170 317 169 434 45V210Z"
        fill="#0830aa"
        opacity=".64"
      />
      <path
        d="M107 195Q251 130 318 89Q372 58 423 -64C356 134 187 144 107 195"
        fill="url(#ocean-ray)"
      />
      <g style={{ filter: "drop-shadow(3px 7px 5px #002e934d)" }}>
        <path
          d="M249 102Q253 34 320 35Q340 36 359 60C324 59 316 135 261 131Z"
          fill="url(#ocean-swell)"
          opacity=".9"
        />
        <path
          d="M253 117C309 132 306 34 362 65C304 49 334 132 255 123Z"
          fill="url(#ocean-ray)"
        />
        <use href="#liquid-drop" transform="translate(309 94)" />
        <use href="#liquid-drop" transform="translate(230 40) scale(.31)" />
        <use href="#liquid-drop" transform="translate(375 155) scale(.27)" />
      </g>
      <text
        x="19"
        y="118"
        fontSize="72"
        fontWeight="640"
        letterSpacing="-4.3"
        fill={ink.foreground}
      >
        Liquid
      </text>
    </>
  )
}

// The covers are illustrations for the picker. Only the theme's tokens
// cross into the live preview, which keeps the same component tree.
function Artwork({ name, ink, mode }: { name: Name; ink: Tokens; mode: Mode }) {
  const dark = mode === "dark"
  const {
    foreground: fg,
    background: bg,
    primary,
    secondary,
    "chart-2": second,
  } = ink
  switch (name) {
    case "Clay":
      return <ClayCover dark={dark} ink={ink} />
    case "Relief":
      return <ReliefCover dark={dark} ink={ink} />
    case "Studio":
      return <StudioCover dark={dark} ink={ink} />
    case "Glass":
      return <GlassCover dark={dark} ink={ink} />
    case "Liquid":
      return <LiquidCover dark={dark} ink={ink} />
    case "Blockprint": {
      const line = dark ? bg : fg
      const star = series(28)
        .map((i) => {
          const a = (i * Math.PI) / 14,
            r = i % 2 ? 54 : 75
          return [Math.cos(a) * r, Math.sin(a) * r].join(",")
        })
        .join(" ")
      return (
        <>
          <defs>
            <pattern
              id="dots"
              width={7}
              height={7}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={2} cy={2} r={1.4} fill={line} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={dark ? second : bg} />
          <path d="M170 -24H420V160Z" fill="url(#dots)" />
          <g
            transform="translate(331 70) rotate(16)"
            stroke={line}
            strokeWidth={3.5}
            strokeLinejoin="round"
          >
            <polygon points={star} fill={line} transform="translate(5 5)" />
            <polygon points={star} fill={dark ? primary : secondary} />
            <g fill={line}>
              <ellipse cx={-12} cy={-9} rx={2} ry={10} />
              <ellipse cx={12} cy={-9} rx={2} ry={10} />
            </g>
            <path
              d="M-25 9 Q0 44 25 9 M-29 12l8 -6 M21 6l8 6"
              fill="none"
              strokeLinecap="round"
            />
          </g>
          <g
            transform="translate(-10 101) rotate(-5)"
            stroke={line}
            strokeWidth={3.5}
          >
            <rect x={5} y={5} width={280} height={77} fill={line} />
            <rect width={280} height={77} fill={dark ? ink.accent : primary} />
            <text
              x={29}
              y={55}
              fontWeight={700}
              fontSize={52}
              letterSpacing="-3.2"
              stroke="none"
              fill={dark ? fg : bg}
            >
              {name}
            </text>
          </g>
        </>
      )
    }
    case "Velocity":
      return (
        <>
          <rect width="100%" height="100%" fill={bg} />
          <g transform="skewX(-19)" fill="none">
            {series(7).map((i) => (
              <path
                key={i}
                d={
                  "M" +
                  (268 + i * 21) +
                  " -16 v32 q0 " +
                  (66 + i * 17) +
                  " -" +
                  (70 + i * 21) +
                  " " +
                  (66 + i * 17) +
                  " H0"
                }
                stroke={i === 5 ? fg : primary}
                strokeWidth={i === 5 ? 3 : 12}
              />
            ))}
          </g>
          <path d="M0 50 L310 50 260 154H0Z" fill={bg} />
          <text
            x={43}
            y={131}
            transform="skewX(-11)"
            fontSize={79}
            letterSpacing="-2"
            fontWeight={800}
            fill={fg}
          >
            VELOCITY
          </text>
        </>
      )
    case "Folio":
      return (
        <>
          <rect width="100%" height="100%" fill={bg} />
          <path d="M24 22H384M24 170H384" stroke={primary} />
          <g transform="translate(309 96)" fill="none" stroke={primary}>
            {series(32).map((i) => (
              <ellipse
                key={i}
                rx="19"
                ry="66"
                transform={"rotate(" + i * 5.625 + ")"}
              />
            ))}
            <circle r="20" fill={bg} />
            <circle r="15" />
            <path
              d="M0 -13 Q2 -2 12 0 Q2 2 0 13 Q-2 2 -12 0 Q-2 -2 0 -13Z"
              fill={primary}
            />
          </g>
          <text
            x={23}
            y={133}
            fontSize={97}
            letterSpacing="-6"
            fontWeight={500}
            fill={primary}
          >
            {name}
          </text>
        </>
      )
    case "Raster":
      return (
        <>
          <rect width="100%" height="100%" fill={primary} />
          <g transform="translate(285 0)">
            {series(6).map((i) => (
              <g
                key={i}
                transform={
                  "translate(" +
                  (i % 2) * 89 +
                  " " +
                  (Math.floor(i / 2) * 85 - 27) +
                  ")"
                }
              >
                <path d="M0 0H85A85 85 0 0 1 0 85Z" fill={i % 2 ? fg : bg} />
                <path
                  d="M0 0H42.5A42.5 42.5 0 0 1 0 42.5Z"
                  fill={i % 2 ? bg : fg}
                />
              </g>
            ))}
          </g>
          <text
            x={19}
            y={167}
            fontSize={85}
            letterSpacing="-5"
            fontWeight={810}
            fill={ink["primary-foreground"]}
          >
            {name}
          </text>
        </>
      )
    case "Relay":
      return (
        <>
          <defs>
            <pattern
              id="grid"
              width={21}
              height={21}
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M0 21V0H21"
                stroke={primary}
                strokeOpacity=".37"
                strokeWidth="1.2"
                fill="none"
              />
              <path d="M10 10h1v1h-1Z" fill={primary} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={bg} />
          <rect width="100%" height="100%" fill="url(#grid)" />
          <path
            d="M0 63H408M315 0V192"
            stroke={primary}
            strokeDasharray="2 4"
          />
          <g fill="none" strokeLinejoin="round">
            {[7, 2.6].map((w, i) => (
              <path
                key={w}
                d="M0 63H154l22 -24 21 49 23 -50 24 96 24 -118 24 142 23 -130 23 89 21 -70 20 16H408"
                stroke={primary}
                strokeWidth={w}
                opacity={i ? 1 : 0.14}
              />
            ))}
            <circle
              cx={292}
              cy={158}
              r={5}
              stroke={second}
              strokeWidth={2}
              fill={bg}
            />
          </g>
          <rect x="21" y="21" width="13" height="13" rx="1" fill={second} />
          <text
            x={16}
            y={158}
            fontSize={69}
            letterSpacing="-4"
            fontWeight={600}
            fill={fg}
          >
            Relay
          </text>
        </>
      )
    case "Mochi":
      return (
        <>
          <defs>
            <radialGradient id="m-bg" cx=".2" cy=".2" r="1">
              <stop stopColor={dark ? ink.sidebar : ink.card} />
              <stop offset="1" stopColor={ink.accent} />
            </radialGradient>
            <radialGradient id="m-petal" cx=".27" cy=".24" r=".84">
              <stop stopColor="#fff" />
              <stop offset=".34" stopColor={dark ? primary : bg} />
              <stop
                offset=".92"
                stopColor={dark ? ink["chart-3"] : primary}
                stopOpacity=".84"
              />
              <stop offset="1" stopColor={dark ? primary : ink["chart-4"]} />
            </radialGradient>
            <radialGradient id="m-pearl" cx=".28" cy=".2" r=".84">
              <stop stopColor="#fff" />
              <stop offset=".42" stopColor={dark ? second : secondary} />
              <stop offset="1" stopColor={dark ? secondary : second} />
            </radialGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#m-bg)" />
          <g transform="translate(336 91)">
            {series(7).map((i) => (
              <ellipse
                key={i}
                cy={-62}
                rx={34}
                ry={54}
                transform={"rotate(" + i * (360 / 7) + ")"}
                fill="url(#m-petal)"
              />
            ))}
            <circle r={42} fill="url(#m-pearl)" />
          </g>
          <circle cx={212} cy={35} r={13} fill="url(#m-pearl)" />
          <circle cx={241} cy={167} r={20} fill="url(#m-petal)" />
          <text
            x={19}
            y={122}
            fontSize={78}
            letterSpacing="-4.8"
            fontWeight={970}
            fill={primary}
          >
            {name}
          </text>
        </>
      )
    case "Écrin": {
      const lacquer = dark ? bg : primary
      const gold = "url(#gilt)"
      return (
        <>
          <defs>
            <linearGradient
              id="gilt"
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="408"
            >
              <stop stopColor="#c5924e" />
              <stop offset=".25" stopColor="#ffe7ab" />
              <stop offset=".58" stopColor="#e9b668" />
              <stop offset=".83" stopColor="#fff1bc" />
              <stop offset="1" stopColor="#cd9446" />
            </linearGradient>
            <clipPath id="fan">
              <path d="M37 94V75L70 42H111L139 14H269L297 42H338L371 75V94Z" />
            </clipPath>
          </defs>
          <rect width="100%" height="100%" fill={lacquer} />
          <g clipPath="url(#fan)">
            {series(33).map((i) => (
              <path
                key={i}
                fill={gold}
                transform={`rotate(${(i - 16) * 5.3} 204 103)`}
                d={i % 2 ? "M204 103L203 -77H205Z" : "M204 103L199 -77H209Z"}
              />
            ))}
            <circle
              cx="204"
              cy="106"
              r="44"
              stroke={lacquer}
              strokeWidth="5"
              fill="none"
            />
            <circle
              cx="204"
              cy="106"
              r="38"
              stroke={gold}
              strokeWidth="2"
              fill={lacquer}
            />
            <circle cx="204" cy="106" r="33" fill={gold} />
          </g>
          <g fill="none" stroke={gold} strokeWidth="1.6">
            <path d="M31 13H377L395 31V161L377 179H31L13 161V31Z" />
            <path d="M13 84L62 35H108L130 13M278 13L300 35H346L395 84M13 94H395" />
            <path d="M13 104H79L90 115V158L79 169H21M395 104H329L318 115V158L329 169H387" />
          </g>
          <path
            fill={gold}
            d="M13 134H45L56 123L69 136L56 149L45 138H13ZM395 134H363L352 123L339 136L352 149L363 138H395Z"
          />
          <text
            x="208"
            y="156"
            textAnchor="middle"
            fontSize="50"
            letterSpacing="8"
            fontWeight="600"
            fill={dark ? fg : bg}
          >
            ÉCRIN
          </text>
        </>
      )
    }
    case "Prisme":
      return (
        <>
          <defs>
            <linearGradient id="wave" x1=".2" y1=".9" x2=".95" y2=".1">
              <stop stopColor="#2248e6" />
              <stop offset=".35" stopColor="#5621e8" />
              <stop offset=".62" stopColor="#0062ff" />
              <stop offset=".85" stopColor="#08d9ee" />
              <stop offset="1" stopColor="#63ffe9" />
            </linearGradient>
            <radialGradient id="lens" cx=".43" cy=".38" r=".64">
              <stop stopColor="#8aeaff" stopOpacity=".09" />
              <stop offset=".53" stopColor="#3346fa" stopOpacity=".14" />
              <stop offset=".78" stopColor="#002ecc" stopOpacity=".5" />
              <stop offset=".92" stopColor="#80faff" stopOpacity=".95" />
              <stop offset="1" stopColor="#ffffff" />
            </radialGradient>
            <linearGradient id="glint" x1="0" y1="0" x2=".5" y2="1">
              <stop stopColor="white" />
              <stop offset=".45" stopColor="white" stopOpacity="0" />
              <stop offset=".87" stopColor="#28fbff" stopOpacity=".55" />
              <stop offset="1" stopColor="white" />
            </linearGradient>
            <clipPath id="glass">
              <circle cx="321" cy="91" r="78" />
            </clipPath>
          </defs>
          <rect width="100%" height="100%" fill={bg} />
          <path
            d="M76 209C188 118 310 201 365 -14H434V50C335 242 210 180 170 209Z"
            fill="url(#wave)"
          />
          <g clipPath="url(#glass)">
            <circle cx="321" cy="91" r="78" fill={bg} />
            <path
              d="M220 141C326 116 307 -10 400 8L438 116Q345 45 314 186H214Z"
              fill="url(#wave)"
            />
            <circle cx="321" cy="91" r="78" fill="url(#lens)" />
            <ellipse
              cx="306"
              cy="52"
              rx="56"
              ry="27"
              transform="rotate(-26 306 52)"
              fill="url(#glint)"
              opacity=".6"
            />
            <path
              d="M253 78Q267 19 330 18Q268 9 253 78M335 163Q378 158 392 111Q378 151 335 163"
              fill="white"
            />
          </g>
          <circle
            cx="321"
            cy="91"
            r="78"
            stroke="url(#glint)"
            strokeWidth="3"
            fill="none"
          />
          <text
            x="17"
            y="116"
            fontSize="72"
            letterSpacing="-5"
            fontWeight="600"
            fill={fg}
          >
            {name}
          </text>
        </>
      )
    case "Bitmap":
      return (
        <>
          <defs>
            <pattern
              id="screen"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
            >
              <rect width="3" height="3" fill={fg} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={bg} />
          <g shapeRendering="crispEdges">
            <rect width="100%" height="100%" fill="url(#screen)" />
            <rect x="30" y="30" width="330" height="144" fill={fg} />
            <rect
              x="24"
              y="24"
              width="330"
              height="144"
              fill={bg}
              stroke={fg}
              strokeWidth="4"
            />
            <path
              d="M24 54H354M62 33H344M62 39H344M62 45H344"
              stroke={fg}
              strokeWidth="3"
            />
            <rect
              x="35"
              y="32"
              width="14"
              height="14"
              stroke={fg}
              strokeWidth="3"
              fill={bg}
            />
            <g transform="translate(306 80) scale(5)">
              <path
                fill={fg}
                d="M-7 0H-3V1H-7ZM-5 -4H-4V-3H-3V-2H-4V-3H-5ZM3 -3H4V-4H5V-3H4V-2H3ZM-4 3H-3V4H-4V5H-5V4H-4Z"
              />
              <path
                fill={fg}
                d="M0 0H2V1H3V2H4V3H5V4H6V5H7V6H8V7H9V8H10V9H11V10H12V12H8V14H9V16H10V18H8V19H5V17H4V15H3V14H2V15H1V16H0Z"
              />
              <path
                fill={bg}
                d="M1 2H2V3H3V4H4V5H5V6H6V7H7V8H8V9H9V10H10V11H7V12H6V13H7V15H8V17H6V15H5V13H4V12H3V13H2V14H1Z"
              />
            </g>
          </g>
          <text
            x="41"
            y="136"
            fontSize="94"
            fontWeight="400"
            textLength="222"
            lengthAdjust="spacingAndGlyphs"
            fill={fg}
          >
            {name}
          </text>
        </>
      )
  }
}

export function Collection({
  mode,
  current,
  onPick,
  themes,
  featured,
  originals,
  page,
}: {
  mode: Mode
  current: string
  onPick: (name: string) => void
  themes: Readonly<Record<string, Theme>>
  featured: readonly CollectionThemeName[]
  originals: readonly string[]
  page: string
}) {
  useEffect(() => {
    void loadAllDisplayFonts()
  }, [])

  return (
    <section className="collection" aria-label="Theme collection">
      <div className="shelf">
        <h1>Theme collection</h1>
        <p>
          Choose a theme to see it in {page}. Switch between light and dark
          above.
        </p>
        <div className="covers">
          {featured.map((name) => {
            const theme = themes[name]
            if (!theme) return null
            const { light, dark } = theme
            const ink = { ...light, ...(mode === "dark" ? dark : {}) }
            const face = ink["tm-heading-font"]
              .replace("var(--font-sans)", ink["font-sans"])
              .replace("var(--font-serif)", ink["font-serif"])
            const { style, intent } = collection[name]
            return (
              <Button
                key={name}
                variant="ghost"
                className="cover"
                onClick={() => onPick(name)}
                aria-label={"Apply " + name + " · " + style}
                aria-description={intent}
                aria-current={name === current ? "true" : undefined}
              >
                <svg
                  viewBox="0 0 408 192"
                  aria-hidden="true"
                  className="art"
                  style={{ fontFamily: face }}
                >
                  <Artwork name={name} ink={ink} mode={mode} />
                </svg>
                <span className="caption">
                  <span>{style}</span>
                  <span aria-hidden className="inks">
                    {[
                      "background",
                      "primary",
                      "chart-2",
                      "chart-3",
                      "foreground",
                    ].map((key) => (
                      <i key={key} style={{ background: ink[key] }} />
                    ))}
                  </span>
                  {current === name ? <Check /> : <ArrowUpRight />}
                </span>
              </Button>
            )
          })}
        </div>
        <div className="other-themes">
          {originals.map((name) => (
            <Button
              size="sm"
              key={name}
              variant={name === current ? "secondary" : "ghost"}
              aria-current={name === current ? "true" : undefined}
              onClick={() => onPick(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        <footer className="studio-legal-footer shelf-footer">
          <a href="/NOTICE" target="_blank" rel="noopener noreferrer">
            Licenses &amp; Notices
          </a>
          <span aria-hidden="true">·</span>
          <a href="/dependencies.md" target="_blank" rel="noopener noreferrer">
            Dependencies
          </a>
        </footer>
      </div>
    </section>
  )
}
