import { useCodeLabels, useCopy } from "../../copy"
import { Block, CodeBlock } from "../../primitives"
import { DocSection } from "../doc-section"

const ORDER = `@import url("...Fragment+Mono...Plus+Jakarta+Sans...");
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "../../design-system/styles/tokens.css";`

const BRIDGE = `@theme inline {
  --color-background: var(--background);
  --color-signal: var(--signal);
  --radius-lg: var(--radius-lg);
  --font-sans: var(--font-sans);
}`

const EXCEPTIONS = `@theme {
  --spacing: 0.28rem;
  --text-2xs: 0.6875rem;
}`

const VITE = `server: {
  fs: { allow: [path.resolve(root, "..")] },
}`

export function SetupSection() {
  const { entries } = useCopy().sections.setup
  const labels = useCodeLabels()

  return (
    <DocSection id="setup" group="start">
      <div className="flex flex-col gap-8">
        <Block title="1. index.css" description={entries.order}>
          <CodeBlock code={ORDER} lang="css" labels={labels} />
        </Block>
        <Block title="2. @theme inline" description={entries.bridge}>
          <CodeBlock code={BRIDGE} lang="css" labels={labels} />
        </Block>
        <Block title="3. @theme" description={entries.exceptions}>
          <CodeBlock code={EXCEPTIONS} lang="css" labels={labels} />
        </Block>
        <Block title="4. vite.config.ts" description={entries.vite}>
          <CodeBlock code={VITE} lang="ts" labels={labels} />
        </Block>
      </div>
    </DocSection>
  )
}
