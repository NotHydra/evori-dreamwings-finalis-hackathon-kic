import { type IconProps, Loader2 } from "@/lib/icons"
import { cn } from "@/lib/utils"

function Spinner({ className, ...props }: IconProps) {
  return (
    <Loader2
      data-slot="spinner"
      aria-hidden="true"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
