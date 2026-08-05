import { type MineStatus, MineStatusBadge } from "@/components/mine/mine-status-badge"
import { type MineColumn, MineTable } from "@/components/mine/mine-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const MINE_TABLE_PROPS: PropSpec[] = [
  { name: "columns", type: "MineColumn<T>[]" },
  { name: "rows", type: "T[]" },
  { name: "getRowKey", type: "(row: T, index: number) => string" },
  { name: "empty", type: "ReactNode" },
  { name: "maxHeight", type: "string", default: '"max-h-[60vh]"' },
]

interface UnitRow {
  unit: string
  status: MineStatus
  label: string
  qty: string
  fuel: string
}

const ROWS: UnitRow[] = [
  { unit: "PC2000-11R", status: "normal", label: "Normal", qty: "18", fuel: "100" },
  { unit: "PC1250-11R", status: "normal", label: "Normal", qty: "18", fuel: "59" },
  { unit: "PC3400", status: "watch", label: "Cek referensi", qty: "2", fuel: "195" },
  { unit: "HD785-7", status: "critical", label: "Dominan", qty: "400", fuel: "77" },
]

const COLUMNS: MineColumn<UnitRow>[] = [
  {
    key: "unit",
    header: "Unit type",
    cell: (row) => <span className="font-medium">{row.unit}</span>,
  },
  {
    key: "status",
    header: "Status",
    cell: (row) => <MineStatusBadge status={row.status}>{row.label}</MineStatusBadge>,
  },
  {
    key: "qty",
    header: "Jumlah",
    align: "right",
    cell: (row) => <span className="font-mono tabular-nums">{row.qty}</span>,
  },
  {
    key: "fuel",
    header: "Fuel (L/jam)",
    align: "right",
    cell: (row) => <span className="font-mono tabular-nums">{row.fuel}</span>,
  },
]

export function TableSection() {
  const { entries } = useCopy().sections["data-table"]
  const labels = useEntryLabels()

  return (
    <DocSection id="data-table" group="data">
      <div className="flex flex-col gap-6">
        <ComponentEntry
          name="Table"
          purpose={entries.Table}
          importPath="@/components/ui/table"
          labels={labels}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aktivitas</TableHead>
                <TableHead className="text-right">Fuel ratio</TableHead>
                <TableHead className="text-right">Porsi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Loading</TableCell>
                <TableCell className="text-right font-mono tabular-nums">0.169304</TableCell>
                <TableCell className="text-right font-mono tabular-nums">10.3%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Hauling</TableCell>
                <TableCell className="text-right font-mono tabular-nums">0.702778</TableCell>
                <TableCell className="text-right font-mono tabular-nums">42.9%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Supporting</TableCell>
                <TableCell className="text-right font-mono tabular-nums">0.364238</TableCell>
                <TableCell className="text-right font-mono tabular-nums">22.2%</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </ComponentEntry>

        <ComponentEntry
          name="MineTable"
          purpose={entries.MineTable}
          importPath="@/components/mine/mine-table"
          props={MINE_TABLE_PROPS}
          labels={labels}
        >
          <MineTable
            columns={COLUMNS}
            rows={ROWS}
            getRowKey={(row) => row.unit}
            maxHeight="max-h-72"
            className="w-full"
          />
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
