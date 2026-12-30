import VocalAnalyzer from './components/VocalAnalyzer'
import './App.css'

export default function App() {
  return (
    <main>
      <header>
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect width="34" height="34" rx="11" fill="#6347dc" />
          <path d="M7 15v4m5-9v14m5-18v22m5-16v10m5-7v4" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        Müzik Stüdyosu
      </header>
      <VocalAnalyzer />
    </main>
  )
}
