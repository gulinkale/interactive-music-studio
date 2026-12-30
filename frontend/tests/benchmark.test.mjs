import test from 'node:test'
import assert from 'node:assert/strict'
import { Scores, controlled, vocadito, mpmSweep } from '../benchmark/metrics.mjs'

test('voicing, missed pitches, octave errors and silence use distinct denominators', () => {
  const scores = new Scores()
  for (const pitch of [440, 880, null, 440 * 2 ** (25 / 1200)]) scores.add({ hz: 440 }, pitch)
  scores.add({ hz: 0 }, 200)
  scores.add({ hz: 0 }, null)
  scores.add({ mixed: true }, 300)
  const s = scores.summary()
  assert.equal(s.VDR, 75)
  assert.equal(s.FPR, 50)
  assert.equal(s['±10'], 25)
  assert.equal(s['±25'], 50)
  assert.equal(s['±50'], 50)
  assert.ok(Math.abs(s.MAE - 1225 / 3) < 1e-8)
  assert.ok(Math.abs(s.Oktav - 100 / 3) < 1e-8)
})

test('CSV alignment uses nearest center without bridging silence', () => {
  const ref = vocadito('0,0\n0.01,220\n0.02,240\n0.03,0')
  assert.equal(ref(0, 0.004).hz, 0)
  assert.ok(ref(0.003, 0.012).mixed)
  assert.equal(ref(0.010, 0.024).hz, 240)
  assert.ok(ref(0.020, 0.030).mixed)
  assert.ok(ref(0.030, 0.050).unknown)
})

test('controlled note boundaries, pooled stability and missed transitions', () => {
  const ref = controlled([220, 220, 440, 330].map((frequency_hz, i) => ({
    frequency_hz, start_seconds: i, end_seconds: i + 0.97,
  })))
  const scores = new Scores()
  scores.add(ref(0, 0.04), 220)
  scores.add(ref(0.06, 0.10), 220)
  assert.equal(ref(0.97, 1).hz, 0)
  scores.add(ref(1, 1.04), 220)
  scores.add(ref(1.99, 2.03), 440)
  scores.add(ref(2.05, 2.09), 440)
  scores.add(ref(3, 3.04), null)
  const s = scores.summary()
  assert.equal(s.SD, 0)
  assert.equal(s.Geçiş, '1/2')
  assert.ok(Math.abs(s.G50 - 30) < 1e-8)
  assert.equal(scores.voiced, 5)
})

test('MPM sweep uses inclusive thresholds, retains misses and applies the same vocal range', () => {
  const sweep = mpmSweep()
  for (const c of [0.70, 0.75, 0.80, 0.85, 0.90, 0.95]) {
    sweep.add({ hz: 440 }, 440, c, c >= 0.80 ? 440 : null)
  }
  sweep.add({ hz: 440 }, null, null, null)
  sweep.add({ hz: 0 }, 59, 1, null)
  sweep.add({ hz: 0 }, 1501, 1, null)
  sweep.add({ hz: 0 }, 440, 0.85, 440)
  const rows = sweep.rows()
  assert.deepEqual(rows.map(r => r.Clarity), ['0.70', '0.75', '0.80', '0.85', '0.90', '0.95'])
  rows.forEach((row, i) => {
    assert.equal(row.VDR, 100 * (6 - i) / 7)
    assert.equal(row['±10'], row.VDR)
    assert.equal(row.FPR, i < 4 ? 100 / 3 : 0)
  })
})

test('range sweep changes only frequency limits', () => {
  const sweep = mpmSweep(true)
  for (const hz of [59, 60, 80, 1000, 1500, 1501]) {
    sweep.add({ hz }, hz, 0.8, hz >= 60 && hz <= 1500 ? hz : null)
  }
  sweep.add({ hz: 70 }, 70, 0.79, null)
  assert.deepEqual(sweep.rows().map(row => row.VDR), [200 / 7, 400 / 7])
})
