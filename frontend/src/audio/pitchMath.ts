const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function positive(hz: number) {
  if (!Number.isFinite(hz) || hz <= 0) throw new RangeError('Expected positive Hz')
  return hz
}

export function frequencyToNote(hz: number): string {
  const midi = Math.round(69 + 12 * Math.log2(positive(hz) / 440))
  return notes[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1)
}

export function noteToFrequency(note: string): number {
  const match = /^([A-G]#?)(-?\d+)$/.exec(note)
  if (!match || !notes.includes(match[1])) throw new RangeError('Invalid note')
  const midi = (Number(match[2]) + 1) * 12 + notes.indexOf(match[1])
  return positive(440 * 2 ** ((midi - 69) / 12))
}

export function calculateCents(actual: number, target: number): number {
  return 1200 * Math.log2(positive(actual) / positive(target))
}
