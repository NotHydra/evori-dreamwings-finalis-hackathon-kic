export interface MatchCandidate {
  id: string
  code: string
  activity: string
  score: number
  reason: string
  inferenceStatus?: "available" | "unavailable"
  mlScore?: number
  mlRank?: number
  mlModelVersion?: string
}

export interface MatchInput {
  id: string
  code: string
  activity: string
  normalizedName: string
  isActive: boolean
}

function trigrams(value: string): Map<string, number> {
  const padded = `  ${value} `
  const grams = new Map<string, number>()
  for (let index = 0; index < padded.length - 2; index += 1) {
    const gram = padded.slice(index, index + 3)
    grams.set(gram, (grams.get(gram) ?? 0) + 1)
  }
  return grams
}

export function trigramSimilarity(left: string, right: string): number {
  if (left === right) {
    return 1
  }
  const leftGrams = trigrams(left)
  const rightGrams = trigrams(right)
  let intersection = 0
  for (const [gram, count] of leftGrams) {
    intersection += Math.min(count, rightGrams.get(gram) ?? 0)
  }
  const total = [...leftGrams.values()].reduce((sum, count) => sum + count, 0)
  const rightTotal = [...rightGrams.values()].reduce((sum, count) => sum + count, 0)
  return total + rightTotal === 0 ? 0 : (2 * intersection) / (total + rightTotal)
}

export function prefixRatio(left: string, right: string): number {
  let prefix = 0
  while (prefix < left.length && prefix < right.length && left[prefix] === right[prefix]) {
    prefix += 1
  }
  return Math.max(left.length, right.length) === 0
    ? 1
    : prefix / Math.max(left.length, right.length)
}

function digitSequence(value: string): string {
  return value.match(/\d+/g)?.join("") ?? ""
}

export function digitSequenceMatch(left: string, right: string): number {
  const leftDigits = digitSequence(left)
  const rightDigits = digitSequence(right)
  if (leftDigits === rightDigits && leftDigits !== "") {
    return 1
  }
  if (
    leftDigits !== "" &&
    rightDigits !== "" &&
    (leftDigits.startsWith(rightDigits) || rightDigits.startsWith(leftDigits))
  ) {
    return 0.5
  }
  return 0
}

export function scoreMatch(raw: string, candidate: string): number {
  return (
    0.6 * trigramSimilarity(raw, candidate) +
    0.25 * prefixRatio(raw, candidate) +
    0.15 * digitSequenceMatch(raw, candidate)
  )
}

export function rankCandidates(
  normalizedRaw: string,
  candidates: MatchInput[],
  declaredActivity?: string
): MatchCandidate[] {
  return candidates
    .filter((candidate) => candidate.isActive)
    .filter(
      (candidate) => declaredActivity === undefined || candidate.activity === declaredActivity
    )
    .map((candidate) => ({
      activity: candidate.activity,
      code: candidate.code,
      id: candidate.id,
      reason: `score=${scoreMatch(normalizedRaw, candidate.normalizedName).toFixed(4)}`,
      score: scoreMatch(normalizedRaw, candidate.normalizedName),
    }))
    .sort((left, right) => right.score - left.score || left.code.localeCompare(right.code))
}

export function isAutoMap(
  ranked: MatchCandidate[],
  autoThreshold = 0.95,
  minimumMargin = 0.1
): boolean {
  const [top, second] = ranked
  return (
    top !== undefined &&
    top.score >= autoThreshold &&
    (second === undefined || top.score - second.score >= minimumMargin)
  )
}
