import type { InsightContent, InsightFlag } from "./insight.types"

const leverForFlag: Record<InsightFlag["code"], InsightContent["primary_lever"]> = {
  FC_ABOVE_HIGH: "fuel_rate",
  FC_BELOW_LOW: "fuel_rate",
  PRODUCTIVITY_BELOW_BASELINE: "productivity",
  QTY_SPIKE: "population",
  UNRESOLVED_UNIT: "data_quality",
  SHORTFALL_UNEXPLAINED: "data_quality",
  COVERAGE_GAP: "data_quality",
}

export function deterministicFallback(flags: InsightFlag[] = []): InsightContent {
  const primary = flags[0] === undefined ? "data_quality" : leverForFlag[flags[0].code]
  const findings = flags.slice(0, 10).map((item) => ({
    observation: item.message,
    lever: leverForFlag[item.code],
    severity: item.severity,
    cites: item.path === undefined ? ["context.top_flags"] : [item.path],
  }))
  const headline =
    flags.length === 0
      ? "Insight deterministic siap ditinjau"
      : "Anomali operasional perlu ditinjau"
  const diagnosis =
    flags.length === 0
      ? "Tidak ada flag deterministik yang perlu dijelaskan pada scope ini. Tinjau cakupan data dan baseline sebelum mengambil tindakan."
      : "Sistem menemukan flag deterministik pada scope ini. Gunakan temuan sebagai prioritas investigasi, bukan sebagai kesimpulan penyebab."
  return {
    headline,
    diagnosis,
    primary_lever: primary,
    findings,
    recommended_checks: [
      "Verifikasi data sumber dan exception yang masih terbuka",
      "Tinjau record terkait bersama supervisor operasi",
    ],
    confidence: flags.some((item) => item.severity === "critical") ? "medium" : "low",
    caveats: [
      "Narasi deterministic digunakan karena provider LLM tidak tersedia atau output tidak lolos validasi.",
    ],
  }
}
