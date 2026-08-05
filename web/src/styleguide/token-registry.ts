// Names only. Values are read from CSS at render time so this file can never drift.

export const SURFACE_TOKENS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--accent-foreground",
  "--border",
  "--input",
] as const

export const BRAND_TOKENS = [
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--signal",
  "--signal-foreground",
  "--ring",
] as const

export const STATE_TOKENS = [
  "--success",
  "--success-subtle",
  "--success-border",
  "--success-foreground",
  "--warning",
  "--warning-subtle",
  "--warning-border",
  "--warning-foreground",
  "--info",
  "--info-subtle",
  "--info-border",
  "--info-foreground",
  "--destructive",
  "--destructive-subtle",
  "--destructive-border",
  "--destructive-text",
] as const

export const CHART_TOKENS = [
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
] as const

export const SIDEBAR_TOKENS = [
  "--sidebar",
  "--sidebar-foreground",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
  "--sidebar-accent",
  "--sidebar-accent-foreground",
  "--sidebar-border",
  "--sidebar-ring",
] as const

const RAMP_STEPS = [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

export const RED_RAMP = RAMP_STEPS.map((step) => `--color-red-${step}`)
export const COAL_RAMP = RAMP_STEPS.map((step) => `--color-coal-${step}`)

export const SEMANTIC_BG_TOKENS = [
  "--color-bg-default",
  "--color-bg-subtle",
  "--color-bg-sidebar",
  "--color-surface-default",
  "--color-surface-overlay",
] as const

export const SEMANTIC_TEXT_TOKENS = [
  "--color-text-default",
  "--color-text-subtle",
  "--color-text-muted",
  "--color-text-inverse",
] as const

export const SEMANTIC_BRAND_TOKENS = [
  "--color-brand-primary",
  "--color-brand-primary-hover",
  "--color-brand-primary-subtle",
  "--color-border-default",
  "--color-border-strong",
  "--color-border-focus",
] as const

export const SEMANTIC_STATE_TOKENS = [
  "--color-state-danger",
  "--color-state-danger-subtle",
  "--color-state-danger-border",
  "--color-state-danger-text",
  "--color-state-success",
  "--color-state-success-subtle",
  "--color-state-success-border",
  "--color-state-success-text",
  "--color-state-warning",
  "--color-state-warning-subtle",
  "--color-state-warning-border",
  "--color-state-warning-text",
  "--color-state-info",
  "--color-state-info-subtle",
  "--color-state-info-border",
  "--color-state-info-text",
] as const

export const COMPONENT_BUTTON_TOKENS = [
  "--component-button-primary-bg",
  "--component-button-primary-bg-hover",
  "--component-button-primary-text",
  "--component-button-secondary-bg",
  "--component-button-secondary-text",
  "--component-button-outline-bg",
  "--component-button-outline-border",
  "--component-button-outline-text",
] as const

export const COMPONENT_SURFACE_TOKENS = [
  "--component-card-bg",
  "--component-card-text",
  "--component-card-border",
  "--component-card-shadow",
  "--component-input-bg",
  "--component-input-border",
  "--component-input-text",
  "--component-input-placeholder",
  "--component-sidebar-bg",
  "--component-sidebar-text",
  "--component-sidebar-active-bg",
  "--component-sidebar-active-text",
  "--component-sidebar-border",
] as const

export const FONT_FAMILY_TOKENS = ["--font-sans", "--font-mono", "--font-serif"] as const

export const FONT_SIZE_TOKENS = [11, 12, 14, 16, 18, 20, 24, 30, 36, 48].map(
  (px) => `--font-size-${px}`
)

export const FONT_WEIGHT_TOKENS = [
  "--font-weight-regular",
  "--font-weight-medium",
  "--font-weight-semibold",
  "--font-weight-bold",
] as const

export const TYPE_RHYTHM_TOKENS = [
  "--line-height-tight",
  "--line-height-normal",
  "--line-height-relaxed",
  "--letter-spacing",
  "--letter-spacing-wide",
] as const

export const SPACING_TOKENS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((step) => `--space-${step}`)

export const RADIUS_TOKENS = [
  "--radius-sm",
  "--radius-md",
  "--radius-lg",
  "--radius-xl",
  "--radius-2xl",
  "--radius-3xl",
  "--radius-4xl",
  "--radius-full",
] as const

export const SHADOW_RECIPE_TOKENS = [
  "--shadow-color",
  "--shadow-opacity",
  "--shadow-blur",
  "--shadow-spread",
  "--shadow-offset-x",
  "--shadow-offset-y",
] as const

export const SHADOW_TOKENS = ["--shadow-xs", "--shadow-sm", "--shadow-md", "--shadow-lg"] as const
