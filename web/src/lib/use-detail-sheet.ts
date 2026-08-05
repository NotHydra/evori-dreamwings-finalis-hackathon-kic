import * as React from "react"

/** The common "click a row, open its detail" pattern, shared by every list screen. */
export function useDetailSheet<T>() {
  const [selected, setSelected] = React.useState<T | null>(null)

  const close = React.useCallback(() => {
    setSelected(null)
  }, [])

  const onOpenChange = React.useCallback((open: boolean) => {
    if (!open) setSelected(null)
  }, [])

  return { selected, open: selected !== null, show: setSelected, close, onOpenChange }
}
