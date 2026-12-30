import { minClarity, minHz, maxHz, vocalHz } from '../src/audio/pitchDetection.ts'
import { calculateCents } from '../src/audio/pitchMath.ts'

// Each interval is half-open. Mixed frames are excluded from steady-state
// scores but can still detect the new note for the causal latency metric.
export function controlled(notes) {
  let index = 0
  return (start, end) => {
    while (index < notes.length && notes[index].end_seconds <= start) index++
    const note = notes[index]
    if (!note || note.start_seconds >= end) return { hz: 0 }
    const mixed = start < note.start_seconds || end > note.end_seconds
    const previous = notes[index - 1]
    const transition = previous && previous.frequency_hz !== note.frequency_hz &&
      note.start_seconds - previous.end_seconds <= 0.060001 &&
      (start + end) / 2 >= note.start_seconds && end <= note.end_seconds
    return {
      hz: note.frequency_hz, mixed, segment: index,
      delay: transition ? (end - note.start_seconds) * 1000 : undefined,
    }
  }
}

export function vocadito(csv) {
  const rows = csv.trim().split(/\r?\n/).map(line => line.split(',').map(Number))
  // Use the actual annotation timestamps, never the WAV sample index as a CSV index.
  const halfStep = (rows[1][0] - rows[0][0]) / 2
  let first = 0
  return (start, end) => {
    if (start < rows[0][0] - halfStep || end > rows.at(-1)[0] + halfStep) {
      return { unknown: true }
    }
    while (first + 1 < rows.length && (rows[first][0] + rows[first + 1][0]) / 2 <= start) first++
    const mid = (start + end) / 2
    let hz = rows[first][1]
    for (let j = first + 1; j < rows.length; j++) {
      const boundary = (rows[j - 1][0] + rows[j][0]) / 2
      if (boundary >= end) break
      if ((rows[j][1] > 0) !== (hz > 0)) return { mixed: true }
      if (boundary <= mid) hz = rows[j][1]
    }
    return { hz: hz > 0 ? hz : 0 }
  }
}

export function percentile(values, p) {
  if (!values.length) return null
  return values.toSorted((a, b) => a - b)[Math.ceil(p * values.length) - 1]
}

const tolerances = [10, 25, 50]
const ratio = (count, total) => total ? count / total : null
const percent = (count, total) => total ? 100 * count / total : null

export class Scores {
  voiced = 0
  unvoiced = 0
  detected = 0
  falsePositives = 0
  absoluteError = 0
  hits = [0, 0, 0]
  octaves = 0
  transitions = new Map()
  segments = new Map()

  add(ref, pitch) {
    if (ref.unknown) return
    const valid = Number.isFinite(pitch) && pitch > 0
    if (ref.delay !== undefined) {
      if (!this.transitions.has(ref.segment)) this.transitions.set(ref.segment, null)
      if (valid && this.transitions.get(ref.segment) === null &&
          Math.abs(calculateCents(pitch, ref.hz)) <= 50) {
        this.transitions.set(ref.segment, ref.delay)
      }
    }
    if (ref.mixed) return
    if (!ref.hz) {
      this.unvoiced++
      if (valid) this.falsePositives++
      return
    }
    this.voiced++
    if (!valid) return
    this.detected++
    const error = calculateCents(pitch, ref.hz)
    const distance = Math.abs(error)
    this.absoluteError += distance
    tolerances.forEach((limit, i) => {
      if (distance <= limit + 1e-9) this.hits[i]++
    })
    if (Math.abs(distance - 1200) <= 50) this.octaves++
    if (ref.segment !== undefined) {
      const s = this.segments.get(ref.segment) ?? { n: 0, mean: 0, m2: 0 }
      const delta = error - s.mean
      s.mean += delta / ++s.n
      s.m2 += delta * (error - s.mean)
      this.segments.set(ref.segment, s)
    }
  }

  summary() {
    const delays = [...this.transitions.values()].filter(Number.isFinite)
    const segments = [...this.segments.values()]
    const df = segments.reduce((n, s) => n + Math.max(0, s.n - 1), 0)
    return {
      MAE: ratio(this.absoluteError, this.detected),
      ...Object.fromEntries(tolerances.map((t, i) => ['±' + t, percent(this.hits[i], this.voiced)])),
      VDR: percent(this.detected, this.voiced),
      FPR: percent(this.falsePositives, this.unvoiced),
      'Oktav': percent(this.octaves, this.detected),
      'SD': df ? Math.sqrt(segments.reduce((sum, s) => sum + s.m2, 0) / df) : null,
      'Geçiş': this.transitions.size ? delays.length + '/' + this.transitions.size : null,
      'G50': percentile(delays, 0.5),
      'G95': percentile(delays, 0.95),
    }
  }
}

export function mpmSweep(compareRanges = false) {
  const variants = compareRanges
    ? [[80, 1000], [minHz, maxHz]].map(([low, high]) => ({ low, high, threshold: minClarity }))
    : [0.70, 0.75, 0.80, 0.85, 0.90, 0.95].map(threshold => ({ low: minHz, high: maxHz, threshold }))
  const cases = variants.map(v => ({ ...v, score: new Scores() }))
  return {
    totals: cases[0].score,
    add(ref, rawHz, clarity, appHz) {
      for (const { low, high, threshold, score } of cases) {
        const pitch = clarity >= threshold ? vocalHz(rawHz, low, high) : null
        if (threshold === minClarity && low === minHz && high === maxHz && pitch !== appHz) {
          throw new Error('MPM baseline differs from application output')
        }
        score.add(ref, pitch)
      }
    },
    rows() {
      return cases.map(({ low, high, threshold, score }) => {
        const s = score.summary()
        return {
          ...(compareRanges ? { Hz: low + '–' + high } : {}),
          Clarity: threshold.toFixed(2), MAE: s.MAE,
          '±10': s['±10'], '±25': s['±25'], '±50': s['±50'],
          VDR: s.VDR, FPR: s.FPR, Oktav: s.Oktav,
        }
      })
    },
  }
}
