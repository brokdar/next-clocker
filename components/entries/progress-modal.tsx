"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"

interface ProgressModalProps {
  open: boolean
  total: number
  current: number
  onClose: () => void
}

export function ProgressModal({ open, total, current, onClose }: ProgressModalProps) {
  const percent = total > 0 ? Math.round((current / total) * 100) : 0
  const isDone = current >= total && total > 0

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && isDone) onClose() }}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Creating entries</DialogTitle>
          <DialogDescription>
            {isDone
              ? `Done — ${total} ${total === 1 ? "entry" : "entries"} created.`
              : `Creating entry ${current} of ${total}…`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Progress value={percent} />
          <p className="text-right text-xs tabular-nums text-muted-foreground">
            {percent}%
          </p>
        </div>

        {isDone && (
          <DialogFooter>
            <Button onClick={onClose}>Close</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
