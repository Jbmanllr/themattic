import { Button } from "@/components/ui/button"

export function LazyChunkFallback({
  label,
  onRetry,
  onClose,
  className,
  role = "alert",
  messageId,
}: {
  label: string
  onRetry: () => void
  onClose?: () => void
  className?: string
  role?: "alert" | "status" | null
  messageId?: string
}) {
  return (
    <div
      className={
        className ? `studio-lazy-fallback ${className}` : "studio-lazy-fallback"
      }
      role={role ?? undefined}
    >
      <small id={messageId} className="hint">
        Failed to load {label}.
      </small>
      <div className="studio-lazy-actions">
        <Button variant="outline" size="xs" type="button" onClick={onRetry}>
          Retry
        </Button>
        {onClose && (
          <Button variant="ghost" size="xs" type="button" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </div>
  )
}
