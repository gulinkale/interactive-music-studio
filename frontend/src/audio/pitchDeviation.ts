import { calculateCents } from './pitchMath.ts'

export function pitchDeviation(hz: number | null | undefined, targetHz: number): number | null {
  if (hz == null || !Number.isFinite(hz) || hz <= 0) return null
  return calculateCents(hz, targetHz)
}
