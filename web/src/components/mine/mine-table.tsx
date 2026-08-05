import * as React from "react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState } from "@/components/mine/empty-state"
import { cn } from "@/lib/utils"

export interface MineColumn<T> {
  key: string
  header: React.ReactNode
  align?: "left" | "right"
  /** Render the cell for a row. */
  cell: (row: T) => React.ReactNode
  headClassName?: string
  cellClassName?: string
}

/**
 * Shared data table: sticky header, consistent hover/zebra, a built-in scroll
 * container (one unified max-height across the app), and an empty state. Each
 * view supplies a typed `columns` config instead of hand-rolling the markup.
 */
export function MineTable<T>({
  columns,
  rows,
  getRowKey,
  empty,
  maxHeight = "max-h-[60vh]",
  className,
}: {
  columns: MineColumn<T>[]
  rows: T[]
  getRowKey: (row: T, index: number) => string
  empty?: React.ReactNode
  maxHeight?: string
  className?: string
}) {
  return (
    <Table containerClassName={cn(maxHeight, "overflow-auto", className)}>
      <TableHeader className="sticky top-0 z-10 [&_th]:bg-card [&_th]:shadow-[inset_0_-1px_0_var(--border)]">
        <TableRow className="hover:bg-transparent">
          {columns.map((c) => (
            <TableHead key={c.key} className={cn(c.align === "right" && "text-right", c.headClassName)}>
              {c.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={columns.length} className="h-48 p-0">
              {empty ?? <EmptyState title="No data" />}
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row, i) => (
            <TableRow key={getRowKey(row, i)}>
              {columns.map((c) => (
                <TableCell key={c.key} className={cn(c.align === "right" && "text-right", c.cellClassName)}>
                  {c.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  )
}
