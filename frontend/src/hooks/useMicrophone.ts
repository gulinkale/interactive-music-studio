import { useEffect, useRef, useState } from 'react'
import { createPitchAnalyzer, hopMs, type Reading } from '../audio/pitchDetection'

type MicState =
  | { status: 'idle' | 'requesting' }
  | { status: 'error'; message: string }
  | { status: 'listening'; sampleRate: number; reading: Reading | null }

function describeError(error: unknown) {
  switch (error instanceof Error && error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Mikrofon izni verilmedi. Tarayıcı ve sistem izinlerini kontrol edin.'
    case 'NotFoundError':
      return 'Mikrofon bulunamadı. Bir mikrofon bağlayıp tekrar deneyin.'
    case 'NotReadableError':
      return 'Mikrofon açılamadı. Başka bir uygulamanın kullanıp kullanmadığını kontrol edin.'
    default:
      return 'Ses analizi başlatılamadı veya kesildi. Tekrar deneyin.'
  }
}

export function useMicrophone() {
  const [state, setState] = useState<MicState>({ status: 'idle' })
  const cleanup = useRef<(() => void) | null>(null)

  useEffect(() => {
    const release = () => {
      cleanup.current?.()
      setState({ status: 'idle' })
    }
    window.addEventListener('pagehide', release)
    return () => {
      window.removeEventListener('pagehide', release)
      cleanup.current?.()
    }
  }, [])

  function stop() {
    cleanup.current?.()
    setState({ status: 'idle' })
  }

  async function start() {
    if (cleanup.current) return
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setState({ status: 'error', message: 'Web Audio ve mikrofon destekli bir tarayıcıda HTTPS veya localhost kullanın.' })
      return
    }
    setState({ status: 'requesting' })
    let context: AudioContext | undefined
    let stream: MediaStream | undefined
    let source: MediaStreamAudioSourceNode | undefined
    let analyser: AnalyserNode | undefined
    let timer: number | undefined

    function release() {
      window.clearInterval(timer)
      stream?.getTracks().forEach(track => {
        track.onended = null
        track.stop()
      })
      source?.disconnect()
      analyser?.disconnect()
      if (context && context.state !== 'closed') void context.close().catch(() => {})
      cleanup.current = null
    }
    cleanup.current = release

    function fail(message: string) {
      if (cleanup.current !== release) return
      release()
      setState({ status: 'error', message })
    }

    try {
      context = new AudioContext()
      await context.resume()
      if (cleanup.current !== release) return
      const input = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      // A permission prompt may resolve after stop, restart or unmount.
      if (cleanup.current !== release) {
        input.getTracks().forEach(track => track.stop())
        return
      }
      stream = input
      const [track] = input.getAudioTracks()
      if (!track || track.readyState === 'ended') throw new Error('Missing audio track')
      track.onended = () => fail('Mikrofon bağlantısı kesildi. Tekrar bağlayıp başlatın.')
      const { sampleRate } = context
      const { frame, analyze } = createPitchAnalyzer(sampleRate)
      const node = context.createAnalyser()
      analyser = node
      node.fftSize = frame.length
      source = context.createMediaStreamSource(input)
      source.connect(node)

      setState({ status: 'listening', sampleRate, reading: null })
      timer = window.setInterval(() => {
        try {
          if (track.muted || context?.state !== 'running') {
            setState({ status: 'listening', sampleRate, reading: null })
            return
          }
          node.getFloatTimeDomainData(frame)
          setState({ status: 'listening', sampleRate, reading: analyze() })
        } catch (error) {
          fail(describeError(error))
        }
      }, hopMs)
    } catch (error) {
      fail(describeError(error))
    }
  }

  return { state, start, stop }
}
