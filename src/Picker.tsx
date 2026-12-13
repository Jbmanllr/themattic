import { Button } from "@base-ui/react/button"
import { useLayoutEffect, useRef } from "react"

export const variants = ["Studio", "Inspector", "Focus"] as const

export function Picker({
  active,
  select,
}: {
  active: number
  select: (next: number) => void
}) {
  const picker = useRef<HTMLElement>(null)
  const highlight = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const nav = picker.current!
    const bar = highlight.current!
    function moveHighlight() {
      const current = nav.querySelector<HTMLElement>("[data-active]")!
      bar.style.width = current.offsetWidth + "px"
      bar.style.transform = "translateX(" + current.offsetLeft + "px)"
    }
    moveHighlight()
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => nav.setAttribute("data-ready", ""))
    )
    function keydown(event: KeyboardEvent) {
      const unmodified =
        !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
      if (!unmodified || event.defaultPrevented) return
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest(
            "input,textarea,select,[role=slider],[role=combobox],[role=menu]"
          ))
      )
        return
      const number = Number(event.key)
      const count = variants.length
      if (number >= 1 && number <= count) select(number - 1)
      if (event.key === "ArrowRight") select((active + 1) % count)
      if (event.key === "ArrowLeft") select((active - 1 + count) % count)
      if (event.key.toLowerCase() === "r") select(active)
    }
    document.addEventListener("keydown", keydown)
    window.addEventListener("resize", moveHighlight)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener("keydown", keydown)
      window.removeEventListener("resize", moveHighlight)
    }
  }, [active, select])

  return (
    <nav ref={picker} className="proto-picker" aria-label="Prototype variants">
      <span
        ref={highlight}
        className="proto-picker-highlight"
        aria-hidden="true"
      />
      {variants.map((name, index) => (
        <Button
          key={name}
          className="proto-picker-item"
          data-active={index === active ? "" : undefined}
          aria-current={index === active ? "true" : undefined}
          onClick={() => select(index)}
        >
          {name}
        </Button>
      ))}
    </nav>
  )
}
