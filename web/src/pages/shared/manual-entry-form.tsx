import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as React from "react"

import { MineCardHeader } from "@/components/mine/mine-card-header"
import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { useToast } from "@/components/mine/toast"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/i18n"
import { ApiError, ingestApi, useContractors } from "@/lib/api"
import type { ManualRow } from "@/lib/api/endpoints/ingest"
import { Plus, Send, Trash2 } from "@/lib/icons"
import { toBusinessDate } from "@/lib/period"

interface DraftRow {
  key: string
  hour: string
  unitType: string
  qtyUnits: string
  operatingHours: string
  fuelLiters: string
  productionBcm: string
  ritCount: string
  shortfallReason: string
}

function emptyRow(): DraftRow {
  return {
    key: `row-${String(Date.now())}-${String(Math.random()).slice(2, 7)}`,
    hour: "",
    unitType: "",
    qtyUnits: "",
    operatingHours: "",
    fuelLiters: "",
    productionBcm: "",
    ritCount: "",
    shortfallReason: "",
  }
}

/** Required columns per the Excel template contract: hour, unit type, qty, hours, fuel. */
function toManualRow(row: DraftRow): ManualRow | null {
  const hour = Number(row.hour)
  const qtyUnits = Number(row.qtyUnits)
  const operatingHours = Number(row.operatingHours)
  const fuelLiters = Number(row.fuelLiters)

  if (
    row.unitType.trim() === "" ||
    !Number.isFinite(hour) ||
    !Number.isFinite(qtyUnits) ||
    !Number.isFinite(operatingHours) ||
    !Number.isFinite(fuelLiters)
  ) {
    return null
  }

  return {
    hour,
    unitType: row.unitType.trim(),
    qtyUnits,
    operatingHours,
    fuelLiters,
    productionBcm: row.productionBcm.trim() === "" ? null : Number(row.productionBcm),
    ritCount: row.ritCount.trim() === "" ? null : Number(row.ritCount),
    shortfallReason: row.shortfallReason.trim() === "" ? null : row.shortfallReason.trim(),
  }
}

/**
 * Door B: the fallback for correcting a rejected row, a contractor without FMS, or a missed
 * hour. It passes through the identical pipeline as the Excel door - no bypass of alias
 * resolution or validation.
 */
export function ManualEntryCard() {
  const { t } = useI18n()
  const { push } = useToast()
  const queryClient = useQueryClient()
  const contractors = useContractors()

  const [contractorCode, setContractorCode] = React.useState("")
  const [businessDate, setBusinessDate] = React.useState(() => toBusinessDate(new Date()))
  const [shift, setShift] = React.useState<"1" | "2">("1")
  const [rows, setRows] = React.useState<DraftRow[]>([emptyRow()])

  const submit = useMutation({
    mutationFn: () => {
      const parsed = rows.map(toManualRow).filter((row): row is ManualRow => row !== null)
      return ingestApi.submitManual({ contractorCode, businessDate, shift, rows: parsed })
    },
    onSuccess: () => {
      push({
        tone: "success",
        title: t("ingest.manualSubmitted"),
        body: t("ingest.manualSubmittedBody"),
      })
      setRows([emptyRow()])
      void queryClient.invalidateQueries({ queryKey: ["batches"] })
    },
    onError: (error: unknown) => {
      push({
        tone: "danger",
        title: t("ingest.manualFailed"),
        body: error instanceof ApiError ? error.message : undefined,
        requestId: error instanceof ApiError ? error.requestId : undefined,
      })
    },
  })

  const contractorItems = (contractors.data?.data ?? []).map((c) => ({
    value: c.code,
    label: `${c.name} (${c.code})`,
  }))

  const validRowCount = rows.filter((row) => toManualRow(row) !== null).length
  const ready = contractorCode !== "" && validRowCount > 0

  const updateRow = (key: string, patch: Partial<DraftRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  return (
    <Card className="gap-0 p-0">
      <MineCardHeader title={t("ingest.manualEntry")} description={t("ingest.manualEntryDesc")} />
      <div className="flex flex-col gap-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label>{t("fr.contractor")}</Label>
            <Select
              items={contractorItems}
              value={contractorCode}
              onValueChange={(value) => {
                setContractorCode(value ?? "")
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("ingest.selectContractor")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {contractorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="manual-date">{t("ingest.businessDate")}</Label>
            <Input
              id="manual-date"
              type="date"
              value={businessDate}
              onChange={(event) => {
                setBusinessDate(event.target.value)
              }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("ingest.shift")}</Label>
            <MineSegmentedControl
              value={shift}
              onValueChange={setShift}
              ariaLabel={t("ingest.shift")}
              className="w-full"
              options={[
                { value: "1", label: "Shift 1" },
                { value: "2", label: "Shift 2" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[920px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <Th className="w-16">{t("ingest.hour")}</Th>
                <Th className="w-40">{t("unit.type")}</Th>
                <Th className="w-20 text-right">{t("unit.qty")}</Th>
                <Th className="w-24 text-right">{t("unit.hours")}</Th>
                <Th className="w-24 text-right">{t("ingest.fuelLiters")}</Th>
                <Th className="w-24 text-right">{t("ingest.productionBcm")}</Th>
                <Th className="w-20 text-right">{t("ingest.ritCount")}</Th>
                <Th>{t("ingest.shortfallReason")}</Th>
                <Th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border/60 last:border-0">
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      max={23}
                      value={row.hour}
                      onChange={(e) => {
                        updateRow(row.key, { hour: e.target.value })
                      }}
                      className="h-8 text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      value={row.unitType}
                      onChange={(e) => {
                        updateRow(row.key, { unitType: e.target.value })
                      }}
                      placeholder={t("ingest.unitTypePlaceholder")}
                      className="h-8 font-mono text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      value={row.qtyUnits}
                      onChange={(e) => {
                        updateRow(row.key, { qtyUnits: e.target.value })
                      }}
                      className="h-8 text-right text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      step={0.1}
                      value={row.operatingHours}
                      onChange={(e) => {
                        updateRow(row.key, { operatingHours: e.target.value })
                      }}
                      className="h-8 text-right text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      step={0.1}
                      value={row.fuelLiters}
                      onChange={(e) => {
                        updateRow(row.key, { fuelLiters: e.target.value })
                      }}
                      className="h-8 text-right text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      step={0.1}
                      value={row.productionBcm}
                      onChange={(e) => {
                        updateRow(row.key, { productionBcm: e.target.value })
                      }}
                      className="h-8 text-right text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      type="number"
                      min={0}
                      value={row.ritCount}
                      onChange={(e) => {
                        updateRow(row.key, { ritCount: e.target.value })
                      }}
                      className="h-8 text-right text-xs"
                    />
                  </Td>
                  <Td>
                    <Input
                      value={row.shortfallReason}
                      onChange={(e) => {
                        updateRow(row.key, { shortfallReason: e.target.value })
                      }}
                      className="h-8 text-xs"
                    />
                  </Td>
                  <Td>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("ingest.removeRow")}
                      disabled={rows.length === 1}
                      onClick={() => {
                        setRows((current) => current.filter((r) => r.key !== row.key))
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setRows((current) => [...current, emptyRow()])
            }}
          >
            <Plus className="size-3.5" />
            {t("ingest.addRow")}
          </Button>

          <Button
            disabled={!ready || submit.isPending}
            onClick={() => {
              submit.mutate()
            }}
            className="ml-auto bg-signal text-signal-foreground hover:bg-signal/90"
          >
            {submit.isPending ? <Spinner data-icon="inline-start" /> : <Send className="size-4" />}
            {submit.isPending ? t("ingest.uploading") : t("ingest.submitManual")}
          </Button>
        </div>

        <p className="text-2xs text-muted-foreground">{t("ingest.manualHint")}</p>
      </div>
    </Card>
  )
}

function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th
      className={`px-2 py-2 text-2xs font-bold tracking-wide text-muted-foreground uppercase ${className ?? ""}`}
    >
      {children}
    </th>
  )
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="p-1.5 align-top">{children}</td>
}
