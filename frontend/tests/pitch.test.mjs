import assert from 'node:assert/strict'
import test from 'node:test'
import { gaugeReading } from '../src/components/gaugeScale.ts'
import { pitchDeviation } from '../src/audio/pitchDeviation.ts'
import { createPitchAnalyzer, hopMs, minClarity, vocalHz } from '../src/audio/pitchDetection.ts'
import { frequencyToNote, noteToFrequency, calculateCents } from '../src/audio/pitchMath.ts'

test('pitch conversions and invalid input', () => {
  assert.equal(frequencyToNote(440), 'A4')
  assert.equal(frequencyToNote(261.63), 'C4')
  assert.equal(noteToFrequency('A4'), 440)
  assert.equal(calculateCents(880, 440), 1200)
  assert.equal(calculateCents(220, 440), -1200)
  assert.equal(calculateCents(440, 440), 0)
  assert.throws(() => noteToFrequency('H4'), RangeError)
  assert.throws(() => frequencyToNote(0), RangeError)
  assert.throws(() => calculateCents(NaN, 440), RangeError)
})

for (const rate of [44100, 48000, 96000]) {
  test('shared PCM window at ' + rate + ' Hz', () => {
    const { frame, analyze } = createPitchAnalyzer(rate)
    for (const hz of [90, 261.63, 440, 880]) {
      for (let i = 0; i < frame.length; i++) {
        frame[i] = 0.3 * Math.sin(2 * Math.PI * hz * i / rate)
      }
      const original = frame.slice()
      const result = analyze()
      assert.deepEqual(frame, original)
      assert.ok(Math.abs(calculateCents(result.MPM, hz)) < 5)
    }
  })
}

test('silence, quiet input, deterministic noise and invalid samples clear the note', () => {
  const { frame, analyze } = createPitchAnalyzer(48000)
  function check() {
    const result = analyze()
    assert.equal(result.MPM, null)
  }
  check()
  frame.fill(0.001)
  check()
  let seed = 7
  for (let i = 0; i < frame.length; i++) {
    seed = (seed * 16807) % 2147483647
    frame[i] = seed / 2147483647 - 0.5
  }
  check()
  frame[0] = NaN
  check()
})

for (const noise of [0.3, 0.4]) {
  test('MPM clarity gate with noise ' + noise, () => {
    const { frame, analyze } = createPitchAnalyzer(48000)
    let seed = 7
    for (let i = 0; i < frame.length; i++) {
      seed = (seed * 16807) % 2147483647
      frame[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 48000) + noise * (seed / 2147483647 - 0.5)
    }
    const result = analyze()
    if (noise === 0.3) {
      assert.ok(result.clarity > 0.8 && result.clarity < 0.9)
      assert.equal(frequencyToNote(result.MPM), 'A4')
    } else {
      assert.ok(result.clarity < 0.8)
      assert.equal(result.MPM, null)
    }
  })
}

for (const rate of [44100, 48000]) {
  test('MPM chromatic B1–F#6 at ' + rate + ' Hz', t => {
    const { frame, analyze } = createPitchAnalyzer(rate)
    assert.equal(frame.length, 2048)
    assert.equal(hopMs, 60)
    assert.equal(minClarity, 0.8)
    let maxError = 0, total = 0, count = 0
    for (let midi = 35; midi <= 90; midi++) {
      const target = 440 * 2 ** ((midi - 69) / 12)
      for (let k = 1; k <= 10; k++) {
        const start = Math.round(k * hopMs * rate / 1000) - frame.length
        for (let i = 0; i < frame.length; i++) {
          frame[i] = 0.3 * Math.sin(2 * Math.PI * target * (start + i) / rate)
        }
        const result = analyze()
        assert.ok(result.clarity >= minClarity)
        const error = Math.abs(calculateCents(result.MPM, target))
        assert.ok(error < 5, 'MIDI ' + midi + ' at frame ' + k)
        maxError = Math.max(maxError, error)
        total += error
        count++
      }
    }
    t.diagnostic(count + ' frames, MAE ' + total / count + ', max ' + maxError + ' cents')
  })
}

test('live frequency gate includes 60 and 1500 Hz', () => {
  assert.equal(vocalHz(59.99), null)
  assert.equal(vocalHz(60), 60)
  assert.equal(vocalHz(1500), 1500)
  assert.equal(vocalHz(1500.01), null)
})

test('fixed A4 target preserves signed cent differences and real octave changes', () => {
  const target = noteToFrequency('A4')
  assert.equal(pitchDeviation(440, target), 0)
  assert.ok(Math.abs(pitchDeviation(433.9, target) + 24) < 0.5)
  assert.ok(pitchDeviation(446, target) > 0)
  assert.equal(pitchDeviation(220, target), -1200)
  assert.equal(pitchDeviation(880, target), 1200)
})

test('deviation clears immediately when MPM loses the signal', () => {
  const { frame, analyze } = createPitchAnalyzer(48000)
  for (let i = 0; i < frame.length; i++) {
    frame[i] = 0.3 * Math.sin(2 * Math.PI * 433.9 * i / 48000)
  }
  const cents = pitchDeviation(analyze().MPM, 440)
  assert.ok(Math.abs(cents + 24) < 0.5)
  frame.fill(0)
  assert.equal(pitchDeviation(analyze().MPM, 440), null)
  for (const hz of [undefined, 0, -1, NaN, Infinity]) {
    assert.equal(pitchDeviation(hz, 440), null)
  }
})

test('gauge includes the exact tolerance and mild limits on both sides', () => {
  assert.equal(gaugeReading(0).angle, 0)
  for (const sign of [-1, 1]) {
    const direction = sign < 0 ? 'pes' : 'tiz'
    assert.equal(gaugeReading(sign * 25).band, 'good')
    assert.equal(gaugeReading(sign * 25.01).label, 'Hafif ' + direction)
    assert.equal(gaugeReading(sign * 50).band, 'mild')
    assert.equal(gaugeReading(sign * 50.01).label, 'Belirgin ' + direction)
    assert.equal(gaugeReading(sign * 50).angle, sign * 45)
    assert.equal(gaugeReading(sign * 100).angle, sign * 90)
    const octave = gaugeReading(sign * 1200)
    assert.equal(octave.angle, sign * 90)
    assert.equal(octave.cents, sign * 1200)
  }
})

test('gauge immediately follows jumps and clears on missing input', () => {
  assert.deepEqual([2, 1200, -1200, null, NaN, 0].map(c => gaugeReading(c)?.angle ?? null),
    [1.8, 90, -90, null, null, 0])
})
