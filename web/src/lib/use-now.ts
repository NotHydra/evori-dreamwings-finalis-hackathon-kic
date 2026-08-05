import * as React from "react";

/** A `Date` that ticks every `intervalMs`. Shared by the topbar clock and the
 *  sidebar-footer status line so we don't run two intervals. Lives in its own
 *  file so component files keep a clean Fast-Refresh boundary
 *  (react-refresh/only-export-components). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
