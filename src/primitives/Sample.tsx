import { SampleFrame, type Specimen } from "./Backdrops"
import { useLayoutEffect, useRef, type ReactNode } from "react"

export type { Specimen }

export function Sample({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  const value = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = frame.current
    const output = value.current
    if (!el || !output) return
    function measure() {
      if (!el || !output) return
      const rect = el.getBoundingClientRect()
      const fmt = (n: number) => Math.round(n * 100) / 100
      output.textContent = fmt(rect.height) + "px"
      output.title = fmt(rect.width) + " × " + fmt(rect.height) + " px"
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <SampleFrame
      label={label}
      caption={
        <>
          {label}
          <span aria-hidden className="primitive-measure" ref={value} />
        </>
      }
    >
      <div ref={frame} className="primitive-example">
        {children}
      </div>
    </SampleFrame>
  )
}
