// In cents. Keep 0 < tolerance < mildLimit < limit.
export const gaugeScale = { limit: 100, tolerance: 25, mildLimit: 50 } as const

export function needleAngle(cents: number) {
  const fraction = cents / gaugeScale.limit
  return 90 * Math.max(-1, Math.min(1, fraction))
}

export function gaugeReading(cents: number | null) {
  if (cents === null || !Number.isFinite(cents)) return null

  const distance = Math.abs(cents)
  const angle = needleAngle(cents)
  if (distance <= gaugeScale.tolerance) {
    return { cents, angle, band: 'good', label: 'Doğruya yakın' }
  }
  const direction = cents < 0 ? 'pes' : 'tiz'
  return distance <= gaugeScale.mildLimit
    ? { cents, angle, band: 'mild', label: 'Hafif ' + direction }
    : { cents, angle, band: 'far', label: 'Belirgin ' + direction }
}
