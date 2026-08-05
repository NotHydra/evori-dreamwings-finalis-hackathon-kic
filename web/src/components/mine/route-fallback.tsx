/** Minimal route-transition placeholder shown while a code-split view loads. */
export function RouteFallback() {
  return (
    <div className="grid h-full min-h-[40vh] w-full place-items-center p-8">
      <span
        className="size-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground"
        aria-label="Loading"
      />
    </div>
  )
}
