import * as React from "react"

import { type MineColumn, MineTable } from "@/components/mine/mine-table"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination"
import { useI18n } from "@/i18n/i18n"
import { ChevronDown, ChevronsUpDown, ChevronUp } from "@/lib/icons"
import { cn } from "@/lib/utils"

export type SortDirection = "asc" | "desc"

export interface DataColumn<T> extends MineColumn<T> {
  /** Provide to make the column sortable. Returns the value to order by. */
  sortValue?: (row: T) => string | number | null | undefined
}

export interface SortState {
  key: string
  direction: SortDirection
}

export interface ServerPaginationState {
  page: number
  totalItems: number
  onPageChange: (page: number) => void
  onSortChange?: (sort: string) => void
}

type Sortable = string | number | null | undefined

// Absent values always sink, whichever direction is active: a gap is not a small number.
function compare(a: Sortable, b: Sortable): number {
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b))
}

/**
 * Adds sorting, pagination, selection and bulk actions around MineTable rather than inside it,
 * so the carried-over presentational component stays untouched.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  empty,
  pageSize = 25,
  defaultSort,
  selectable = false,
  bulkActions,
  onRowClick,
  maxHeight,
  className,
  serverPagination,
}: {
  columns: DataColumn<T>[]
  rows: T[]
  getRowKey: (row: T, index: number) => string
  empty?: React.ReactNode
  pageSize?: number
  defaultSort?: SortState
  selectable?: boolean
  /** Rendered when at least one row is selected. */
  bulkActions?: (selected: T[], clear: () => void) => React.ReactNode
  onRowClick?: (row: T) => void
  maxHeight?: string
  className?: string
  serverPagination?: ServerPaginationState
}) {
  const { t, formatNumber } = useI18n()
  const [sort, setSort] = React.useState<SortState | null>(defaultSort ?? null)
  const [page, setPage] = React.useState(1)
  const [selectedKeys, setSelectedKeys] = React.useState<Set<string>>(new Set())

  const columnByKey = React.useMemo(
    () => new Map(columns.map((column) => [column.key, column])),
    [columns]
  )

  const sorted = React.useMemo(() => {
    if (serverPagination) return rows
    if (!sort) return rows
    const sortValue = columnByKey.get(sort.key)?.sortValue
    if (!sortValue) return rows
    const factor = sort.direction === "asc" ? 1 : -1
    return [...rows].sort((a, b) => compare(sortValue(a), sortValue(b)) * factor)
  }, [rows, sort, columnByKey, serverPagination])

  const totalItems = serverPagination?.totalItems ?? sorted.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  // Clamped on read rather than synchronised, so a shrinking result set cannot strand the view.
  const currentPage = Math.min(serverPagination?.page ?? page, totalPages)
  const visible = React.useMemo(
    () =>
      serverPagination
        ? sorted
        : sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sorted, currentPage, pageSize, serverPagination]
  )

  // Keys are resolved once against the unsliced list, so pagination cannot renumber a selection.
  const keyOf = React.useMemo(() => {
    const map = new Map<T, string>()
    rows.forEach((row, index) => map.set(row, getRowKey(row, index)))
    return (row: T) => map.get(row) ?? ""
  }, [rows, getRowKey])

  const clearSelection = React.useCallback(() => {
    setSelectedKeys(new Set())
  }, [])

  const selectedRows = React.useMemo(
    () => rows.filter((row) => selectedKeys.has(keyOf(row))),
    [rows, selectedKeys, keyOf]
  )

  const allVisibleSelected =
    visible.length > 0 && visible.every((row) => selectedKeys.has(keyOf(row)))

  const toggleAllVisible = () => {
    setSelectedKeys((current) => {
      const next = new Set(current)
      visible.forEach((row) => {
        const key = keyOf(row)
        if (allVisibleSelected) next.delete(key)
        else next.add(key)
      })
      return next
    })
  }

  const headerFor = (column: DataColumn<T>): React.ReactNode => {
    if (!column.sortValue) return column.header

    const active = sort?.key === column.key
    const Icon = !active ? ChevronsUpDown : sort.direction === "asc" ? ChevronUp : ChevronDown

    return (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "-mx-2 h-7 gap-1 text-muted-foreground shadow-none hover:text-foreground",
          active && "text-foreground"
        )}
        onClick={() => {
          setSort((current) =>
            current?.key === column.key
              ? { key: column.key, direction: current.direction === "asc" ? "desc" : "asc" }
              : { key: column.key, direction: "asc" }
          )
          if (serverPagination?.onSortChange !== undefined) {
            const nextDirection =
              sort?.key === column.key && sort.direction === "asc" ? "desc" : "asc"
            serverPagination.onSortChange(`${column.key}:${nextDirection}`)
          }
        }}
      >
        {column.header}
        <Icon className="size-3.5" aria-hidden />
      </Button>
    )
  }

  const tableColumns: MineColumn<T>[] = React.useMemo(() => {
    const mapped: MineColumn<T>[] = columns.map((column) => ({
      ...column,
      header: headerFor(column),
      cell: onRowClick
        ? (row: T) => (
            <span
              className="block cursor-pointer"
              onClick={() => {
                onRowClick(row)
              }}
            >
              {column.cell(row)}
            </span>
          )
        : column.cell,
    }))

    if (!selectable) return mapped

    return [
      {
        key: "__select",
        headClassName: "w-10",
        cellClassName: "w-10",
        header: (
          <Checkbox
            checked={allVisibleSelected}
            onCheckedChange={toggleAllVisible}
            aria-label={t("table.selectAll")}
          />
        ),
        cell: (row: T) => {
          const key = keyOf(row)
          return (
            <Checkbox
              checked={selectedKeys.has(key)}
              onCheckedChange={() => {
                setSelectedKeys((current) => {
                  const next = new Set(current)
                  if (next.has(key)) next.delete(key)
                  else next.add(key)
                  return next
                })
              }}
              aria-label={t("table.selectRow")}
            />
          )
        },
      },
      ...mapped,
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, sort, selectable, selectedKeys, allVisibleSelected, onRowClick, keyOf, t])

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {selectable && selectedRows.length > 0 && bulkActions ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-signal/25 bg-signal/5 px-3 py-2">
          <span className="text-xs font-semibold">
            {t("table.selectedCount", { count: selectedRows.length })}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {bulkActions(selectedRows, clearSelection)}
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              {t("table.clearSelection")}
            </Button>
          </div>
        </div>
      ) : null}

      <MineTable
        columns={tableColumns}
        rows={visible}
        getRowKey={getRowKey}
        empty={empty}
        maxHeight={maxHeight}
      />

      {totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-2xs text-muted-foreground">
            {t("table.rangeLabel", {
              from: formatNumber((currentPage - 1) * pageSize + 1),
              to: formatNumber(Math.min(currentPage * pageSize, totalItems)),
              total: formatNumber(totalItems),
            })}
          </span>
          <Pagination className="mx-0 w-auto justify-end">
            <PaginationContent>
              <PaginationItem>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => {
                    if (serverPagination) serverPagination.onPageChange(currentPage - 1)
                    else setPage(currentPage - 1)
                  }}
                >
                  {t("table.previous")}
                </Button>
              </PaginationItem>
              {Array.from({ length: totalPages })
                .map((_, index) => index + 1)
                .filter(
                  (number) =>
                    number === 1 || number === totalPages || Math.abs(number - currentPage) <= 1
                )
                .map((number, index, all) => (
                  <React.Fragment key={number}>
                    {index > 0 && number - all[index - 1] > 1 ? (
                      <PaginationItem>
                        <span className="px-1 text-muted-foreground">...</span>
                      </PaginationItem>
                    ) : null}
                    <PaginationItem>
                      <PaginationLink
                        isActive={number === currentPage}
                        onClick={() => {
                          if (serverPagination) serverPagination.onPageChange(number)
                          else setPage(number)
                        }}
                      >
                        {number}
                      </PaginationLink>
                    </PaginationItem>
                  </React.Fragment>
                ))}
              <PaginationItem>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => {
                    if (serverPagination) serverPagination.onPageChange(currentPage + 1)
                    else setPage(currentPage + 1)
                  }}
                >
                  {t("table.next")}
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}
    </div>
  )
}
