"use client"

import * as React from "react"
import { CircleHelp } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const shortcuts: { keys: string; description: string }[] = [
  { keys: "↑ / ↓", description: "Navigate between days" },
  { keys: "Enter", description: "Open entry drawer" },
  { keys: "Escape", description: "Close drawer" },
  { keys: "Ctrl+S", description: "Save entry (in drawer)" },
  { keys: "Ctrl+C", description: "Copy entry" },
  { keys: "Ctrl+X", description: "Cut entry (paste moves it)" },
  { keys: "Ctrl+V", description: "Paste entry, replacing the day" },
  { keys: "Drag", description: "Move a day onto another day" },
  { keys: "Ctrl+Drag", description: "Copy a day (Option on Mac)" },
  { keys: "Delete", description: "Delete entry" },
  { keys: "D", description: "Toggle dark / light mode" },
  { keys: "?", description: "Show this help" },
]

export function KeyboardShortcutHelp() {
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key !== "?") return

      const target = event.target
      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT"
        ) {
          return
        }
      }

      setOpen(true)
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        {/* A real trigger, so closing the dialog returns focus to it */}
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            // Shortcuts need a keyboard: hide only on narrow touch screens (phones),
            // where the header needs the room. Narrow desktop windows keep it.
            className="max-sm:size-11 max-sm:pointer-coarse:hidden"
            aria-label="Keyboard shortcuts"
          >
            <CircleHelp className="size-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
          </DialogHeader>
          <table className="w-full text-sm">
            <tbody>
              {shortcuts.map(({ keys, description }) => (
                <tr key={keys} className="border-b last:border-0">
                  <td className="py-2 pr-4">
                    <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-medium">
                      {keys}
                    </kbd>
                  </td>
                  <td className="py-2 text-muted-foreground">{description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DialogContent>
      </Dialog>
    </>
  )
}
