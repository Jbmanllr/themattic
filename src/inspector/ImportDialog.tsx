import { FileUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function ImportDialog({
  open,
  onOpenChange,
  onChooseFile,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onChooseFile: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="import-panel">
        <DialogHeader>
          <DialogTitle>Import theme</DialogTitle>
          <DialogDescription>
            Load a CSS theme stylesheet or a saved Themattic JSON Project into
            your current Draft.
          </DialogDescription>
        </DialogHeader>
        <div className="import-drop-zone">
          <p>
            Supports <code>.css</code> theme sheets (<code>:root</code> /{" "}
            <code>.dark</code>) and <code>themattic.json</code> Project files.
          </p>
          <Button
            size="sm"
            onClick={() => {
              onChooseFile()
              onOpenChange(false)
            }}
          >
            <FileUp data-icon="inline-start" />
            Choose .css or .json file
          </Button>
        </div>
        <DialogFooter>
          <DialogClose render={<Button size="sm" variant="outline" />}>
            Cancel
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
