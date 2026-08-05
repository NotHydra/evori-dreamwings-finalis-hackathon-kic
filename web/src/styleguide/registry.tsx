import type { GroupId, SectionId } from "./copy"
import { ArchitectureSection } from "./sections/foundation/ArchitectureSection"
import { ColorsSection } from "./sections/foundation/ColorsSection"
import { IconsSection } from "./sections/foundation/IconsSection"
import { OverviewSection } from "./sections/foundation/OverviewSection"
import { RulesSection } from "./sections/foundation/RulesSection"
import { SetupSection } from "./sections/foundation/SetupSection"
import { ShapeSection } from "./sections/foundation/ShapeSection"
import { SpacingSection } from "./sections/foundation/SpacingSection"
import { TypographySection } from "./sections/foundation/TypographySection"
import { ButtonsSection } from "./sections/library/ButtonsSection"
import { ChartsSection } from "./sections/library/ChartsSection"
import { CommandPaletteSection } from "./sections/library/CommandPaletteSection"
import { ControlsSection } from "./sections/library/ControlsSection"
import { DialogsSection } from "./sections/library/DialogsSection"
import { DisclosureSection } from "./sections/library/DisclosureSection"
import { FeedbackSection } from "./sections/library/FeedbackSection"
import { FiltersSection } from "./sections/library/FiltersSection"
import { FormsSection } from "./sections/library/FormsSection"
import { HeadersSection } from "./sections/library/HeadersSection"
import { MenusSection } from "./sections/library/MenusSection"
import { MetricsSection } from "./sections/library/MetricsSection"
import { NavControlsSection } from "./sections/library/NavControlsSection"
import { NotificationsSection } from "./sections/library/NotificationsSection"
import { ProgressSection } from "./sections/library/ProgressSection"
import { QuickActionsSection } from "./sections/library/QuickActionsSection"
import { ShellSection } from "./sections/library/ShellSection"
import { StatusSection } from "./sections/library/StatusSection"
import { SurfacesSection } from "./sections/library/SurfacesSection"
import { TableSection } from "./sections/library/TableSection"
import { TabsSection } from "./sections/library/TabsSection"

export type TabKey = "foundation" | "components"

interface SectionEntry {
  id: SectionId
  render: () => React.ReactNode
}

interface SectionGroup {
  group: GroupId
  entries: SectionEntry[]
}

const FOUNDATION: SectionGroup[] = [
  {
    group: "start",
    entries: [
      { id: "overview", render: () => <OverviewSection /> },
      { id: "setup", render: () => <SetupSection /> },
    ],
  },
  {
    group: "foundations",
    entries: [
      { id: "architecture", render: () => <ArchitectureSection /> },
      { id: "colors", render: () => <ColorsSection /> },
      { id: "type", render: () => <TypographySection /> },
      { id: "spacing", render: () => <SpacingSection /> },
      { id: "shape", render: () => <ShapeSection /> },
      { id: "icons", render: () => <IconsSection /> },
      { id: "rules", render: () => <RulesSection /> },
    ],
  },
]

const COMPONENTS: SectionGroup[] = [
  {
    group: "action",
    entries: [
      { id: "action-buttons", render: () => <ButtonsSection /> },
      { id: "action-quick", render: () => <QuickActionsSection /> },
    ],
  },
  {
    group: "input",
    entries: [
      { id: "input-forms", render: () => <FormsSection /> },
      { id: "input-controls", render: () => <ControlsSection /> },
    ],
  },
  {
    group: "status",
    entries: [
      { id: "status-badges", render: () => <StatusSection /> },
      { id: "status-feedback", render: () => <FeedbackSection /> },
      { id: "status-notifications", render: () => <NotificationsSection /> },
    ],
  },
  {
    group: "container",
    entries: [
      { id: "container-surfaces", render: () => <SurfacesSection /> },
      { id: "container-disclosure", render: () => <DisclosureSection /> },
    ],
  },
  {
    group: "navigation",
    entries: [
      { id: "nav-controls", render: () => <NavControlsSection /> },
      { id: "nav-shell", render: () => <ShellSection /> },
      { id: "nav-command", render: () => <CommandPaletteSection /> },
    ],
  },
  {
    group: "overlay",
    entries: [
      { id: "overlay-dialogs", render: () => <DialogsSection /> },
      { id: "overlay-menus", render: () => <MenusSection /> },
    ],
  },
  {
    group: "data",
    entries: [
      { id: "data-table", render: () => <TableSection /> },
      { id: "data-tabs", render: () => <TabsSection /> },
      { id: "data-metrics", render: () => <MetricsSection /> },
      { id: "data-progress", render: () => <ProgressSection /> },
      { id: "data-charts", render: () => <ChartsSection /> },
    ],
  },
  {
    group: "content",
    entries: [
      { id: "content-headers", render: () => <HeadersSection /> },
      { id: "content-filters", render: () => <FiltersSection /> },
    ],
  },
]

export const TABS: Record<TabKey, SectionGroup[]> = {
  foundation: FOUNDATION,
  components: COMPONENTS,
}

export function tabSectionIds(tab: TabKey): SectionId[] {
  return TABS[tab].flatMap((group) => group.entries.map((entry) => entry.id))
}
