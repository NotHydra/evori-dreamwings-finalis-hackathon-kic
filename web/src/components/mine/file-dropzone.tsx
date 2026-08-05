import * as React from "react"

import { IconTile } from "@/components/mine/icon-tile"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/i18n"
import { FileSpreadsheet, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

const ACCEPTED_EXTENSIONS = [".xlsx", ".xls", ".csv"]
const MAX_SIZE_MB = 25

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".")
  return dot === -1 ? "" : name.slice(dot).toLowerCase()
}

export function FileDropzone({
  file,
  onFileChange,
  disabled,
  className,
}: {
  file: File | null
  onFileChange: (file: File | null) => void
  disabled?: boolean
  className?: string
}) {
  const { t, formatNumber } = useI18n()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const accept = (candidate: File | undefined) => {
    if (!candidate) return
    if (!ACCEPTED_EXTENSIONS.includes(extensionOf(candidate.name))) {
      setError(t("ingest.dropzone.badType", { types: ACCEPTED_EXTENSIONS.join(", ") }))
      return
    }
    if (candidate.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(t("ingest.dropzone.tooLarge", { max: MAX_SIZE_MB }))
      return
    }
    setError(null)
    onFileChange(candidate)
  }

  if (file) {
    return (
      <div className={cn("flex items-center gap-3 rounded-lg border border-border p-3", className)}>
        <IconTile tone="neutral" size="sm">
          <FileSpreadsheet />
        </IconTile>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{file.name}</span>
          <span className="font-mono text-2xs text-muted-foreground tabular-nums">
            {formatNumber(Math.round(file.size / 1024))} KB
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          aria-label={t("ingest.dropzone.remove")}
          disabled={disabled}
          onClick={() => {
            onFileChange(null)
          }}
        >
          <X />
        </Button>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-8 text-center transition-colors",
          !disabled && "cursor-pointer hover:border-signal/40 hover:bg-muted/70",
          dragging && "border-signal bg-signal/5",
          disabled && "opacity-60"
        )}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => {
          setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (!disabled) accept(event.dataTransfer.files[0])
        }}
      >
        <IconTile tone="neutral">
          <FileSpreadsheet />
        </IconTile>
        <span className="text-sm font-medium">{t("ingest.dropzone.title")}</span>
        <span className="text-xs text-muted-foreground">
          {t("ingest.dropzone.hint", { types: ACCEPTED_EXTENSIONS.join(", "), max: MAX_SIZE_MB })}
        </span>
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          disabled={disabled}
          onChange={(event) => {
            accept(event.target.files?.[0])
            event.target.value = ""
          }}
        />
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
