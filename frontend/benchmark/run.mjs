import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import { YIN } from 'pitchfinder'
import { createPitchAnalyzer, hopMs, vocalHz } from '../src/audio/pitchDetection.ts'
import { controlled, vocadito, Scores, percentile, mpmSweep } from './metrics.mjs'

const { values: { smoke, clarity, range } } = parseArgs({
  options: { smoke: { type: 'boolean' }, clarity: { type: 'boolean' }, range: { type: 'boolean' } },
})
const root = join(import.meta.dirname, '../../data/audio')
const algorithms = ['YIN', 'MPM']
if (clarity && range) throw new Error('Choose either --range or --clarity')
const hop = hopMs / 1000
const text = path => readFileSync(path, 'utf8')

function* recordings() {
  const notes = JSON.parse(text(join(root, 'jingle_bells_reference.json'))).notes
  yield { wav: join(root, 'jingle_bells_controlled.wav'), reference: controlled(notes) }
}

function* vocals() {
  const dir = join(root, 'vocadito')
  const files = readdirSync(dir, { recursive: true })
  const csv = new Map(files.filter(f => /_f0\.csv$/i.test(f))
    .map(f => [basename(f).replace(/_f0\.csv$/i, ''), join(dir, f)]))
  for (const file of files.filter(f => /\.wav$/i.test(f)).sort()) {
    const id = basename(file).replace(/\.wav$/i, '')
    yield { wav: join(dir, file), reference: vocadito(text(csv.get(id))) }
    if (smoke) return
  }
}

function decode(wav, seconds) {
  const rate = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
    '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', wav], { encoding: 'utf8' }))
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', wav,
    ...(smoke ? ['-t', String(seconds)] : []), '-map', '0:a:0', '-ac', '1',
    '-f', 'f32le', 'pipe:1'], { maxBuffer: 128 * 1024 * 1024 })
  return { rate, samples: new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4) }
}

function table(rows) {
  const format = v => typeof v === 'number' ? v.toFixed(3) : v ?? '—'
  const line = cells => console.log('| ' + cells.map(format).join(' | ') + ' |')
  line(Object.keys(rows[0]))
  line(Object.keys(rows[0]).map(() => '---'))
  for (const row of rows) line(Object.values(row))
}

function run(name, files, seconds) {
  const sweep = clarity || range ? mpmSweep(range) : null
  const scores = { YIN: new Scores(), MPM: new Scores() }
  const rawScores = { YIN: new Scores(), MPM: new Scores() }
  const times = { YIN: [], MPM: [] }
  const settings = new Set()
  let count = 0, mixed = 0, unknown = 0, frames = 0
  for (const { wav, reference } of files) {
    count++
    const { rate, samples } = decode(wav, seconds)
    let warming = true
    const raw = {}
    const yin = sweep ? null : YIN({ sampleRate: rate, probabilityThreshold: 0.9 })
    // Pitchfinder 2.3.4 uses the power of two strictly below its input length.
    let yinInput
    const { frame, analyze } = createPitchAnalyzer(rate, (hz, ms, normalized) => {
      raw.MPM = hz
      if (!yin) return
      yinInput ??= new Float32Array(normalized.length + 1)
      yinInput.set(normalized)
      const start = performance.now()
      raw.YIN = yin(yinInput)
      const elapsed = performance.now() - start
      if (!warming) {
        times.YIN.push(elapsed)
        times.MPM.push(ms)
      }
    })
    settings.add(rate + ' Hz / ' + frame.length + ' örnek')
    if (!sweep) {
      for (let i = 0; i < frame.length; i++) frame[i] = 0.2 * Math.sin(2 * Math.PI * 440 * i / rate)
      for (let i = 0; i < 10; i++) analyze()
    }
    warming = false

    // Model the first poll at 60 ms. Round absolute sample positions to avoid drift.
    for (let k = 1; ; k++) {
      const end = Math.round(k * hop * rate)
      if (end > samples.length) break
      const start = end - frame.length
      if (start < 0) continue
      frame.set(samples.subarray(start, end))
      const ref = reference(start / rate, end / rate)
      frames++
      if (ref.mixed) mixed++
      if (ref.unknown) unknown++
      raw.YIN = raw.MPM = null
      const filtered = analyze()
      if (sweep) {
        sweep.add(ref, raw.MPM, filtered.clarity, filtered.MPM)
        continue
      }
      for (const method of algorithms) {
        rawScores[method].add(ref, raw[method])
        scores[method].add(ref, method === 'YIN' ? vocalHz(raw.YIN) : filtered.MPM)
      }
    }
  }
  console.log('\n## ' + name + ' · ' + count + ' kayıt · ' + [...settings].join(', '))
  const totals = sweep?.totals ?? scores.YIN
  console.log(`\nPencere ${frames} · voiced ${totals.voiced} · unvoiced ${totals.unvoiced} · karma ${mixed} · referans dışı ${unknown}\n`)
  if (sweep) return table(sweep.rows())
  table(algorithms.flatMap(method => [
    { Yöntem: method, Çıktı: 'Ham', ...rawScores[method].summary() },
    { Yöntem: method, Çıktı: 'Filtreli', ...scores[method].summary() },
  ]))
  console.log()
  table(algorithms.map(method => ({
    Yöntem: method, Çağrı: String(times[method].length),
    'p50 ms': percentile(times[method], 0.5), 'p95 ms': percentile(times[method], 0.95),
  })))
}

if (clarity || range) {
  console.log('# V05 · MPM ' + (range ? 'frekans aralığı' : 'clarity') + ' · ' + (smoke ? 'Kısa kontrol (3 s)' : 'Tam ölçüm') + ' · Node ' + process.version)
  console.log('60 ms hop. MAE cent, diğer metrikler %. Accuracy ve VDR tüm voiced, FPR tüm unvoiced pencerelerde. MAE ve oktav yalnız algılanan voiced pencerelerde. Karma pencereler hariç.')
} else {
  console.log('# V05 · ' + (smoke ? 'Kısa kontrol (6 s + 3 s)' : 'Tam ölçüm') + ' · Node ' + process.version)
  console.log(`
60 ms hop. Ham = ortak RMS ve normalizasyon sonrası dedektör çıktısı. Filtreli = uygulama çıktısı.
±10/25/50 ve VDR tüm voiced pencerelerin yüzdesi. FPR unvoiced pencerelerin yüzdesi.
MAE (cent) ve oktav hatası (±1200 çevresinde 50 cent, %) yalnız algılanan voiced pencerelerde.
SD = sabit notalar içinde birleştirilmiş standart sapma (cent). Karma pencereler bu skorlara girmez.
Geçiş = yakalanan / farklı notaya geçiş (ara ≤60 ms). G50/G95 = yeni notanın başlangıcından
merkezi yeni notada olan ilk ±50 cent pencerenin sonuna kadar geçen ms. Kaçırılanlar süreye girmez.
Süreler yalnız dedektör çağrılarıdır. RMS ile elenen kareler, ısınma, ortak hazırlık ve I/O hariç.
— = uygulanamaz veya yeterli veri yok. Skorlar pencere bazında birleştirilir.`)
  run('Kontrollü', recordings(), 6)
}
run('Vocadito', vocals(), 3)
