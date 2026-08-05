import {
  Database,
  Fuel,
  Gauge,
  LayoutDashboard,
  Palette,
  Scale,
  Settings,
} from "@/lib/icons"

import type { Capability } from "@/lib/roles"
import type { ViewKey } from "@/state/views"
import type { TranslationKey } from "@/i18n/i18n"

export interface NavItem {
  key: ViewKey
  labelKey: TranslationKey
  icon: typeof LayoutDashboard
  group: NavGroup
  capability?: Capability
}

export type NavGroup = "overview" | "monitoring" | "analysis" | "system"

export const NAV: NavItem[] = [
  { key: "dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard, group: "overview" },
  { key: "kontraktor", labelKey: "nav.kontraktor", icon: Scale, group: "monitoring" },
  { key: "aktivitas", labelKey: "nav.aktivitas", icon: Fuel, group: "monitoring" },
  { key: "spo", labelKey: "nav.spo", icon: Gauge, group: "analysis" },
  {
    key: "referensi",
    labelKey: "nav.referensi",
    icon: Database,
    group: "system",
    capability: "manage_reference_data",
  },
  {
    key: "pengaturan",
    labelKey: "nav.pengaturan",
    icon: Settings,
    group: "system",
    capability: "manage_system",
  },
  {
    key: "styleguide",
    labelKey: "nav.styleguide",
    icon: Palette,
    group: "system",
    capability: "manage_system",
  },
]

export const GROUPS: NavGroup[] = ["overview", "monitoring", "analysis", "system"]

export const GROUP_LABEL: Record<NavGroup, TranslationKey> = {
  overview: "nav.overview",
  monitoring: "nav.monitoring",
  analysis: "nav.analisis",
  system: "nav.sistem",
}
