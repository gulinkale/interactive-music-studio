import { frequencyToNote, noteToFrequency } from '../audio/pitchMath'
import { pitchDeviation } from '../audio/pitchDeviation'
import PitchDeviationGauge from './PitchDeviationGauge'
import { useMicrophone } from '../hooks/useMicrophone'

const targetNote = 'C4'
const targetHz = noteToFrequency(targetNote)

export default function VocalAnalyzer() {
  const { state, start, stop } = useMicrophone()
  const live = state.status === 'listening'
  const pending = state.status === 'requesting'
  const reading = live ? state.reading : null
  const hz = reading?.MPM
  const clarity = reading?.clarity == null ? '—' : Math.round(reading.clarity * 100) + '%'
  const status = live ? 'Dinleniyor' : pending ? 'İzin bekleniyor' : 'Mikrofon kapalı'

  return (
    <section aria-labelledby="title">
      <h1 id="title">Vokal analizi</h1>
      <p>Mikrofonu açın ve {targetNote} notasını söyleyin.</p>
      <div className="panel">
        <div className="display">
          <div className="row">
            <span role="status" className={live ? 'live' : ''}>{status}</span>
            <span>{live ? state.sampleRate + ' Hz' : '— Hz'}</span>
          </div>
          <PitchDeviationGauge cents={pitchDeviation(hz, targetHz)} />
          <div className="comparison">
            <div>
              <span className="label">Hedef</span>
              <b>{targetNote} · {targetHz.toFixed(1)} Hz</b>
            </div>
            <div>
              <span className="label">Algılanan</span>
              <b>{hz ? frequencyToNote(hz) + ' · ' + hz.toFixed(1) + ' Hz' : '—'}</b>
            </div>
          </div>
        </div>
        <div className="detail">
          <span>Pitchy · MPM</span>
          <span>Netlik {clarity}</span>
        </div>
        {state.status === 'error' && <p role="alert">{state.message}</p>}
        <button onClick={live || pending ? stop : start}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            {live || pending ? <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" /> :
              <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="9" y="2" width="6" height="13" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3" />
              </g>}
          </svg>
          {pending ? 'İptal et' : live ? 'Mikrofonu durdur' : 'Mikrofonu başlat'}
        </button>
      </div>
      <footer>Ses tarayıcınızda işlenir ve kaydedilmez.</footer>
    </section>
  )
}
