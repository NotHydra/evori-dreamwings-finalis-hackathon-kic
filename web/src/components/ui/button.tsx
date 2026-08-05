import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--btn-bd,transparent)] bg-clip-padding text-sm font-medium whitespace-nowrap shadow-[var(--btn-sh,none)] transition-[background-color,border-color,color,box-shadow,transform] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-signal text-signal-foreground [--btn-bd:color-mix(in_oklch,var(--signal),black_18%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_65%),0_1px_2px_0_color-mix(in_oklch,var(--signal),transparent_60%),0_2px_5px_-2px_color-mix(in_oklch,var(--signal),transparent_55%)] hover:bg-signal/90 active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,black,transparent_72%)] dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_80%),0_1px_2px_0_color-mix(in_oklch,var(--signal),transparent_55%),0_2px_5px_-2px_color-mix(in_oklch,var(--signal),transparent_50%)]",
        outline:
          "border-border bg-card [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_35%),var(--shadow-xs)] hover:border-[var(--color-border-strong)] hover:bg-muted hover:text-foreground active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_90%)] aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/65 dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_88%),0_1px_2px_0_color-mix(in_oklch,black,transparent_70%)] dark:hover:bg-input",
        secondary:
          "bg-secondary text-secondary-foreground [--btn-bd:color-mix(in_oklch,var(--secondary),var(--foreground)_14%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_40%),0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_88%)] hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_85%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_85%),0_1px_2px_0_color-mix(in_oklch,black,transparent_65%)]",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive [--btn-bd:color-mix(in_oklch,var(--destructive),transparent_55%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_60%),0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_80%)] hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_82%)] dark:bg-destructive/20 dark:[--btn-sh:0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_70%)] dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-7 gap-1 rounded-md px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 rounded-lg px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-9",
        "icon-xs":
          "size-7 rounded-md in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 rounded-lg in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
