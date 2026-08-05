import type { IconTone } from "@/components/mine/mine-metric-card"

export type { IconTone }

export function scoreTone(score: number): IconTone {
  if (score < 60) return "danger"
  if (score < 80) return "warning"
  return "success"
}

export function rainfallTone(mm: number): IconTone {
  if (mm >= 20) return "danger"
  if (mm > 0) return "warning"
  return "success"
}

export function utilizationTone(value: number): IconTone {
  if (value > 100 || value < 75) return "danger"
  if (value < 90) return "warning"
  return "success"
}

export function attainmentTone(value: number): IconTone {
  if (value < 80) return "danger"
  if (value < 95) return "warning"
  return "success"
}

export function eventTone(count: number, activeTone: IconTone = "danger"): IconTone {
  return count > 0 ? activeTone : "success"
}
