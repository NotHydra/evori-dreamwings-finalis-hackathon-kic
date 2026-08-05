import { MineTable, type MineColumn } from "@/components/mine/mine-table"
import { MineStatusBadge, type MineStatus } from "@/components/mine/mine-status-badge"
import { Section, SubCard } from "../primitives"

interface UnitRow {
  unit: string
  status: MineStatus
  label: string
  qty: string
  fuel: string
}

const rows: UnitRow[] = [
  { unit: "PC2000-11R", status: "normal", label: "Normal", qty: "18", fuel: "100" },
  { unit: "PC1250-11R", status: "normal", label: "Normal", qty: "18", fuel: "59" },
  { unit: "PC3400", status: "watch", label: "Check ref", qty: "2", fuel: "195" },
  { unit: "HD785-7", status: "critical", label: "Dominant", qty: "400", fuel: "77" },
]

const columns: MineColumn<UnitRow>[] = [
  { key: "unit", header: "Unit type", cell: (r) => <span className="font-medium">{r.unit}</span> },
  {
    key: "status",
    header: "Status",
    cell: (r) => <MineStatusBadge status={r.status}>{r.label}</MineStatusBadge>,
  },
  {
    key: "qty",
    header: "Qty",
    align: "right",
    cell: (r) => <span className="font-mono tabular-nums">{r.qty}</span>,
  },
  {
    key: "fuel",
    header: "Fuel (L/hr)",
    align: "right",
    cell: (r) => <span className="font-mono tabular-nums">{r.fuel}</span>,
  },
]

/** Data-dense surfaces: the shared table primitive. */
export function DomainDataSection() {
  return (
    <Section
      id="domain-data"
      kicker="20. Patterns, tables"
      title="Data table"
      lead="MineTable is the one table convention: sticky header, typed columns, right-aligned numerics, and a built-in empty state."
    >
      <SubCard title="MineTable" description="typed columns and sticky header">
        <MineTable columns={columns} rows={rows} getRowKey={(r) => r.unit} maxHeight="max-h-72" />
      </SubCard>
    </Section>
  )
}
