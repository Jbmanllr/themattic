import { useRef, useState } from "react"
import { Crosshair, Minus, Plus, X, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DemoLink } from "@/components/DemoLink"
import { type Home, money, photo, roveRoute } from "./model"

function Coast() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 780"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id="blocks"
          width="66"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            fill="var(--plots)"
            stroke="var(--street)"
            strokeWidth="2"
            d="M0 0H66V48H0Z M0 20H66 M42 0V48 M18 20V48"
          />
          <path
            fill="none"
            stroke="var(--roof)"
            strokeWidth="4"
            d="M6 14V6H35V13H19 M49 5V14H60V5 M6 25V41H12V25 M23 29H37V43H24Z M49 30H60V42H48"
          />
        </pattern>
        <pattern id="avenues" href="#blocks" patternTransform="rotate(-24)" />
        <pattern
          id="center"
          href="#blocks"
          patternTransform="rotate(17) scale(.71)"
        />
        <pattern
          id="south"
          href="#blocks"
          patternTransform="rotate(46) scale(.84)"
        />
        <path
          id="coast"
          d="M-20 -20H670V234Q576 229 560 271L541 342 533 398 506 407 481 467 493 503 485 526 450 556 416 565 398 582 369 565 350 516 322 496 264 557 275 571 252 588 218 560 193 551 126 486 Q76 456 -10 493Z"
        />
        <clipPath id="inland">
          <use href="#coast" />
        </clipPath>
        <path
          id="roads"
          d="M-20 305L71 301 184 250 273 252 363 280 407 291Q451 309 518 293L600 275 M243 -10L221 64Q196 116 142 154L-30 226 M-10 107L65 161 96 242 164 390 233 519 293 460 340 333 376 213 408 110 469 -20 M48 300L13 211 M160 385L-5 452 M190 447L321 319 243 235 154 192 147 151 M89 472L172 387 257 298 298 196 386 36 436 -8 M590 260L489 170 453 160 365 138 268 88 199 98 72 -5 M-15 44L162 191 206 223 288 246 380 175 444 196 593 225 662 198 M411 292L370 384 465 424 551 361 M261 296L300 308 339 321 366 383 325 465 438 537 M462 420L396 566 M230 521L273 561 M528 300L493 358 461 417 443 477 439 534 M573 -6L542 82 477 176 414 294 M652 65L520 116 435 115 289 38 187 107 69 162 -4 184"
        />
      </defs>
      <rect width="640" height="780" fill="var(--sea)" />
      <use
        href="#coast"
        fill="var(--sand)"
        stroke="var(--sand)"
        strokeWidth="16"
      />
      <g clipPath="url(#inland)">
        <rect width="640" height="780" fill="url(#avenues)" />
        <path d="M265 -3L160 385 324 496 590 260 590 0Z" fill="url(#center)" />
        <path
          d="M30 520L260 294 340 320 367 384 550 358 550 645H30Z"
          fill="url(#south)"
        />
        <path
          fill="var(--trees)"
          d="M0 0H197L130 40 122 90 60 111 0 75ZM270 0L379 0 350 93 305 114 262 82Z M529 0H640V132L597 153 532 101 491 79Z M0 321L62 311 111 389 35 432 0 411Z M445 199L520 222 487 279 434 260Z M204 203L243 128 277 151 248 217Z M302 371L337 383 313 436 276 413Z M444 442L472 456 439 528 404 502Z"
        />
        <path
          d="M553 -10Q481 70 401 47T237 105Q212 176 173 189T118 348Q145 424 15 501"
          fill="none"
          stroke="var(--sea)"
          strokeWidth="11"
        />
        <use
          href="#roads"
          stroke="var(--outline)"
          fill="none"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <use
          href="#roads"
          stroke="var(--street)"
          fill="none"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </g>
      <path
        d="M390 564L342 604 303 565M361 566L323 605 M347 555L305 597 M334 541L294 581 M460 550L400 611 385 597"
        stroke="var(--plots)"
        strokeWidth="6"
        fill="none"
      />
      <g
        textAnchor="middle"
        fill="var(--foreground)"
        stroke="var(--plots)"
        strokeWidth="4"
        paintOrder="stroke"
        fontSize="16"
        fontWeight="500"
      >
        <text x="312" y="52">
          North Hills
        </text>
        <text x="471" y="209">
          East Point
        </text>
        <text x="83" y="334">
          West Bay
        </text>
        <text x="292" y="309">
          Old Town
        </text>
        <text x="315" y="460">
          South Pier
        </text>
        <text x="292" y="209" fontSize="30" fontWeight="600">
          Porto Sol
        </text>
      </g>
      <text
        x="107"
        y="633"
        fontSize="18"
        fill="var(--foreground)"
        opacity=".68"
        fontStyle="italic"
        letterSpacing="3"
        transform="rotate(17 107 633)"
      >
        Sol Bay
      </text>
    </svg>
  )
}

export function RentalMap({
  homes,
  focus,
  select,
}: {
  homes: Home[]
  focus: string
  select: (id: string) => void
}) {
  const [zoom, scale] = useState(1)
  const [point, move] = useState({ x: 50, y: 50 })
  const [active, set] = useState("")
  const drag = useRef<{
    x: number
    y: number
    left: number
    top: number
  } | null>(null)
  const chosen = homes.find((h) => h.id === active)
  const limit = (n: number) => Math.max(50 / zoom, Math.min(100 - 50 / zoom, n))
  function locate(h: Home) {
    set(h.id)
    select(h.id)
    move({ x: h.x, y: h.y })
    document
      .getElementById("stay-" + h.id)
      ?.scrollIntoView({ block: "nearest" })
  }
  return (
    <div className="rv-map" role="region" aria-label="Rental map">
      <div
        className="rv-land"
        style={{
          width: zoom * 100 + "%",
          height: zoom * 100 + "%",
          left: 50 - limit(point.x) * zoom + "%",
          top: 50 - limit(point.y) * zoom + "%",
        }}
        onPointerDown={(e) => {
          if (e.target instanceof Element && e.target.closest("button")) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: limit(point.x),
            top: limit(point.y),
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (
            d &&
            e.currentTarget.clientWidth > 0 &&
            e.currentTarget.clientHeight > 0
          )
            move({
              x: limit(
                d.left + ((d.x - e.clientX) / e.currentTarget.clientWidth) * 100
              ),
              y: limit(
                d.top + ((d.y - e.clientY) / e.currentTarget.clientHeight) * 100
              ),
            })
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <Coast />
        {homes.map((h) => (
          <div
            key={h.id}
            className="rv-pin"
            style={{
              left: h.x + "%",
              top: h.y + "%",
              zIndex: h.id === focus ? 2 : 1,
            }}
          >
            <Button
              size="sm"
              variant={h.id === focus ? "default" : "secondary"}
              aria-label={h.name + " on map, " + money(h.rate)}
              onClick={() => locate(h)}
            >
              {money(h.rate)}
            </Button>
          </div>
        ))}
      </div>
      <div className="rv-map-tools">
        {[
          { name: "Zoom in", icon: Plus, by: 0.5 },
          { name: "Zoom out", icon: Minus, by: -0.5 },
          { name: "Reset map", icon: Crosshair, by: 0 },
        ].map(({ name, icon: Icon, by }) => (
          <Button
            key={name}
            size="icon"
            variant="secondary"
            aria-label={name}
            disabled={by > 0 ? zoom >= 3 : by < 0 && zoom <= 1}
            onClick={() => {
              scale(by ? zoom + by : 1)
              if (!by) {
                set("")
                select("")
                move({ x: 50, y: 50 })
              }
            }}
          >
            <Icon />
          </Button>
        ))}
      </div>
      {chosen && (
        <Card size="sm" className="rv-map-pop">
          <CardContent>
            <div className="rv-row">
              <DemoLink
                className="rv-row min-w-0 flex-1"
                route={roveRoute("Rental", chosen.id)}
              >
                <img
                  className="size-16 rounded-lg object-cover"
                  alt=""
                  src={photo(chosen.photos[0])}
                />
                <div>
                  <strong>{chosen.name}</strong>
                  <div className="rv-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Star size={12} />
                      {chosen.score}
                    </span>
                    {money(chosen.rate)} / night
                  </div>
                </div>
              </DemoLink>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Close map preview"
                onClick={() => {
                  set("")
                  select("")
                }}
              >
                <X />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
