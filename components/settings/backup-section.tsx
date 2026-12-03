"use client"

import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { Download, Upload } from "lucide-react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"

export function BackupSection() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [isRestoring, startRestoreTransition] = useTransition()

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (file) {
      setPendingFile(file)
    }
    // Reset so the same file can be re-selected
    e.target.value = ""
  }

  function handleRestoreConfirm() {
    if (!pendingFile) return
    const file = pendingFile
    setPendingFile(null)

    startRestoreTransition(async () => {
      try {
        const formData = new FormData()
        formData.append("file", file)

        const response = await fetch("/api/backup", {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const body = await response.json().catch(() => ({}))
          throw new Error(body?.error ?? "Restore failed")
        }

        toast.success(
          "Database restored successfully. Reload the app to see changes."
        )
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to restore backup"
        )
      }
    })
  }

  function handleDialogOpenChange(open: boolean) {
    if (!open) {
      setPendingFile(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          Data Management
        </CardTitle>
        <CardDescription>
          Download a backup of your database or restore from a previous backup
          file.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Download */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Download Backup</p>
          <p className="text-xs text-muted-foreground">
            Save a copy of your entire database to your device.
          </p>
          <Button variant="outline" asChild>
            <a href="/api/backup" download="clocker-backup.db">
              <Download className="size-4" />
              Download Backup
            </a>
          </Button>
        </div>

        <Separator />

        {/* Restore */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Restore from Backup</p>
          <p className="text-xs text-muted-foreground">
            Replace your current database with a backup file. This action cannot
            be undone.
          </p>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".db,application/octet-stream"
            className="sr-only"
            aria-label="Select backup file"
            onChange={handleFileSelect}
          />

          <AlertDialog
            open={pendingFile !== null}
            onOpenChange={handleDialogOpenChange}
          >
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRestoring}
              >
                <Upload className="size-4" />
                {isRestoring ? "Restoring..." : "Restore from Backup"}
              </Button>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Restore database?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will replace your current database with{" "}
                  <strong className="text-foreground">
                    {pendingFile?.name}
                  </strong>
                  . All existing data will be permanently overwritten. This
                  action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={handleRestoreConfirm}
                >
                  Restore
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  )
}
