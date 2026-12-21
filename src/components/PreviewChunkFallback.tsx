import { Button } from "@/components/ui/button"

export function PreviewChunkFallback({
  label,
  onRetry,
}: {
  readonly label: string
  readonly onRetry: () => void
}) {
  return (
    <div
      className="flex flex-col items-start gap-2 p-4 text-sm text-muted-foreground"
      role="alert"
    >
      <p className="m-0">Failed to load {label}.</p>
      <Button variant="outline" size="sm" type="button" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}
