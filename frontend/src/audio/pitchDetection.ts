import { PitchDetector } from 'pitchy'

export type Reading = { MPM: number | null; clarity: number | null }
export const minClarity = 0.80
export const hopMs = 60
export const minHz = 60
export const maxHz = 1500
const minRms = 0.01

export function vocalHz(hz: number | null, low = minHz, high = maxHz) {
  return hz !== null && hz >= low && hz <= high ? hz : null
}

type Probe = (rawHz: number, elapsedMs: number, normalized: Float32Array) => void

export function createPitchAnalyzer(sampleRate: number, probe?: Probe) {
  const size = sampleRate <= 48000 ? 2048 : sampleRate <= 96000 ? 4096 : 8192
  const mpm = PitchDetector.forFloat32Array(size)
  const normalized = new Float32Array(size)
  const frame = new Float32Array(size)

  function analyze(): Reading {
    let energy = 0
    let peak = 0
    for (const value of frame) {
      energy += value * value
      peak = Math.max(peak, Math.abs(value))
    }
    if (!Number.isFinite(energy) || energy < size * minRms ** 2) {
      return { MPM: null, clarity: null }
    }
    // Gate the original signal before applying gain.
    for (let i = 0; i < size; i++) normalized[i] = frame[i] / peak
    const start = probe ? performance.now() : 0
    const [hz, clarity] = mpm.findPitch(normalized, sampleRate)
    probe?.(hz, performance.now() - start, normalized)
    return {
      MPM: clarity >= minClarity ? vocalHz(hz) : null,
      clarity: Number.isFinite(clarity) ? clarity : null,
    }
  }
  return { frame, analyze }
}
