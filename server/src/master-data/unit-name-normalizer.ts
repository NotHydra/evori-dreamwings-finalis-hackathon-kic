const EQUIPMENT_PREFIXES = new Set([
  "CAT",
  "DOZER",
  "DUMPTRUCK",
  "EXCAVATOR",
  "GENSET",
  "GRADER",
  "KOMATSU",
  "MULTIFLO",
  "PUMP",
  "TRUCK",
  "WATERPUMP",
])

function stripClassPrefix(value: string): string {
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length < 2) {
    return value
  }
  const candidate = parts.find((part) => {
    const normalized = part.replace(/[\s\-_./]/g, "")
    return /[A-Z]/.test(normalized) && /\d/.test(normalized) && !EQUIPMENT_PREFIXES.has(normalized)
  })
  return candidate ?? value
}

export function normalizeUnitName(input: string): string {
  const unicode = input.normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase()
  const withoutPrefix = stripClassPrefix(unicode)
  return withoutPrefix.replace(/[\s\-_./]/g, "")
}
