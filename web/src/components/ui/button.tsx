import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--btn-bd,transparent)] bg-clip-padding text-sm font-medium whitespace-nowrap shadow-[var(--btn-sh,none)] transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Polished fills: inner top highlight + state-tinted drop shadow + a
        // border one shade darker than the fill. `--btn-sh` swaps to an inset on
        // press for a pushed-in feel (pairs with the base `active:translate-y-px`).
        default:
          "bg-signal text-signal-foreground hover:bg-signal/90 [--btn-bd:color-mix(in_oklch,var(--signal),black_18%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_65%),0_1px_2px_0_color-mix(in_oklch,var(--signal),transparent_60%),0_2px_5px_-2px_color-mix(in_oklch,var(--signal),transparent_55%)] active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,black,transparent_72%)] dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_80%),0_1px_2px_0_color-mix(in_oklch,var(--signal),transparent_55%),0_2px_5px_-2px_color-mix(in_oklch,var(--signal),transparent_50%)]",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_45%),0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_92%)] active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_90%)] dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_88%),0_1px_2px_0_color-mix(in_oklch,black,transparent_70%)]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground [--btn-bd:color-mix(in_oklch,var(--secondary),var(--foreground)_14%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_40%),0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_88%)] active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--foreground),transparent_85%)] dark:[--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_85%),0_1px_2px_0_color-mix(in_oklch,black,transparent_65%)]",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40 [--btn-bd:color-mix(in_oklch,var(--destructive),transparent_55%)] [--btn-sh:inset_0_1px_0_0_color-mix(in_oklch,white,transparent_60%),0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_80%)] active:[--btn-sh:inset_0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_82%)] dark:[--btn-sh:0_1px_2px_0_color-mix(in_oklch,var(--destructive),transparent_70%)]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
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
