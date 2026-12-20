import type { RefObject } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { CatalogAlert } from "./studioCatalogs"

function NoticeBanner({
  tone,
  text,
  actionLabel,
  onAction,
  dismissLabel,
  onDismiss,
  returnFocusRef,
}: {
  tone: "status" | "alert"
  text: string
  actionLabel?: string
  onAction?: () => void
  dismissLabel: string
  onDismiss: () => void
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const restoreFocus = () => returnFocusRef.current?.focus()
  return (
    <div className={`studio-notice studio-notice-${tone}`}>
      <span className="studio-notice-text">{text}</span>
      {actionLabel && onAction && (
        <Button
          variant="outline"
          size="xs"
          type="button"
          className="studio-notice-action"
          onClick={() => {
            onAction()
            restoreFocus()
          }}
        >
          {actionLabel}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-xs"
        type="button"
        className="studio-notice-dismiss"
        aria-label={dismissLabel}
        onClick={() => {
          onDismiss()
          restoreFocus()
        }}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  )
}

export function StudioNotices({
  statusNotice,
  onDismissStatus,
  showSwitchNotice,
  themeLabel,
  onRestoreEdits,
  onDismissSwitchNotice,
  catalogAlert,
  onDismissCatalogAlert,
  error,
  onDismissError,
  returnFocusRef,
}: {
  statusNotice: string
  onDismissStatus: () => void
  showSwitchNotice: boolean
  themeLabel: string
  onRestoreEdits: () => void
  onDismissSwitchNotice: () => void
  catalogAlert: CatalogAlert | null
  onDismissCatalogAlert: () => void
  error: string
  onDismissError: () => void
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="studio-live-region"
      >
        {statusNotice && (
          <NoticeBanner
            tone="status"
            text={statusNotice}
            dismissLabel="Dismiss status notice"
            onDismiss={onDismissStatus}
            returnFocusRef={returnFocusRef}
          />
        )}
        {showSwitchNotice && (
          <NoticeBanner
            tone="status"
            text={`Applied ${themeLabel}. Undo restores your previous edits.`}
            actionLabel="Restore edits"
            onAction={onRestoreEdits}
            dismissLabel="Dismiss Preset switch notice"
            onDismiss={onDismissSwitchNotice}
            returnFocusRef={returnFocusRef}
          />
        )}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="studio-live-region"
      >
        {catalogAlert && (
          <NoticeBanner
            tone="alert"
            text={catalogAlert.message}
            actionLabel="Retry"
            onAction={catalogAlert.retry}
            dismissLabel="Dismiss catalog error notice"
            onDismiss={onDismissCatalogAlert}
            returnFocusRef={returnFocusRef}
          />
        )}
        {error && (
          <NoticeBanner
            tone="alert"
            text={error}
            dismissLabel="Dismiss error notice"
            onDismiss={onDismissError}
            returnFocusRef={returnFocusRef}
          />
        )}
      </div>
    </>
  )
}
