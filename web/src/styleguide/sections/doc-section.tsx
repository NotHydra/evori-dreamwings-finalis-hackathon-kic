import type * as React from "react"

import { type GroupId, type SectionId, useCopy } from "../copy"
import { Section } from "../primitives"

export function DocSection({
  id,
  group,
  children,
}: {
  id: SectionId
  group: GroupId
  children: React.ReactNode
}) {
  const copy = useCopy()
  const section = copy.sections[id]

  return (
    <Section
      id={id}
      kicker={copy.groups[group]}
      title={section.title}
      lead={section.lead}
      copyLabel={copy.ui.copyLink}
    >
      {children}
    </Section>
  )
}
