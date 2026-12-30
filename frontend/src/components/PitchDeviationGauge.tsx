import { gaugeReading, gaugeScale, needleAngle } from './gaugeScale'

const { limit, tolerance, mildLimit } = gaugeScale
const marks = [-limit, -mildLimit, -tolerance, 0, tolerance, mildLimit, limit]
const bands = ['far', 'mild', 'good', 'good', 'mild', 'far']
const formatter = new Intl.NumberFormat('tr-TR', {
  signDisplay: 'exceptZero', maximumFractionDigits: 1, useGrouping: false,
})

function point(cents: number, radius: number) {
  const radians = needleAngle(cents) * Math.PI / 180
  return [radius * Math.sin(radians), -radius * Math.cos(radians)]
}

const dial = (
  <svg viewBox="-190 -177 380 209" aria-hidden="true" className="dial">
    {bands.map((band, i) => (
      <path key={i} className={band} fill="none" stroke="currentColor" strokeWidth="12"
        d={`M ${point(marks[i], 130)} A 130 130 0 0 1 ${point(marks[i + 1], 130)}`} />
    ))}
    {Array.from({ length: 41 }, (_, i) => (
      <line key={i} transform={`rotate(${i * 4.5 - 90})`} y1="-118" y2={i % 5 ? -113 : -107}
        stroke="currentColor" strokeWidth={i % 5 ? 1 : 2} opacity={i % 5 ? 0.5 : 1} />
    ))}
    {marks.map(mark => {
      const [x, y] = point(mark, 157)
      return <text key={mark} x={x} y={y + 5}>{formatter.format(mark)}</text>
    })}
    <text x="-130" y="25">Pes</text>
    <text x="130" y="25">Tiz</text>
  </svg>
)

export default function PitchDeviationGauge({ cents }: { cents: number | null }) {
  const reading = gaugeReading(cents)
  return (
    <div className={`gauge ${reading?.band ?? 'neutral'}`}>
      <div className="instrument">
        {dial}
        {reading && (
          <svg viewBox="-190 -177 380 209" aria-hidden="true" className="needle">
            <g transform={`rotate(${reading.angle})`}>
              <path d="M -4 0 L 0 -134 L 4 0 Z" fill="white" stroke="#211d3a" />
              <circle cy="-130" r="6" fill="currentColor" stroke="white" strokeWidth="3" />
            </g>
            <circle r="8" fill="white" />
            <circle r="4" fill="#413372" />
          </svg>
        )}
      </div>
      <div className="deviation">{reading ? formatter.format(reading.cents) : '—'} <span>cent</span></div>
      <div className="feedback">{reading?.label ?? 'Nota bekleniyor'}</div>
    </div>
  )
}
