# Interactive Music Studio

**Project status:** Work in progress — M1: Proof of Concept

## Overview

Interactive Music Studio is a web application under development that combines gesture-controlled music creation with real-time vocal pitch feedback.

The goal is to enable users to accompany songs using hand gestures while singing, without requiring a physical instrument or prior musical knowledge.

## Current Features

- Real-time microphone input and audio analysis
- Monophonic pitch detection using the McLeod Pitch Method (MPM)
- Frequency-to-note conversion
- Pitch deviation measurement in cents
- Interactive pitch deviation gauge with visual feedback
- Microphone permission and lifecycle management
- Silence and pitch clarity filtering

## Planned Features

| Mode | Intended Experience |
| --- | --- |
| Music Mode | Gesture-controlled music creation with free play and guided chord accompaniment. |
| Vocal Mode | Real-time vocal pitch feedback against a song's reference melody, with original and instrumental playback options. |
| Performance Mode | Simultaneous gesture-controlled accompaniment and singing with synchronized feedback. |

Additional planned capabilities include audio source separation, automatic vocal melody and chord extraction, tempo analysis, and synchronized lyrics where authorized data is available.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React | User interface |
| TypeScript | Frontend development |
| Vite | Development and build tooling |
| Web Audio API | Real-time microphone and audio processing |
| Pitchy | MPM-based pitch detection |
| Python | Audio processing and technical experiments |
| NumPy | Numerical and signal processing |
| Librosa | Audio analysis and pitch detection experiments |
| SoundFile | Audio file processing |
| Jamendo API | Music catalog access experiments |

Additional technologies will be evaluated through feasibility experiments.

## Technical Evaluation

YIN and MPM pitch detection algorithms were evaluated using controlled synthetic audio and 40 recordings from the Vocadito dataset.

MPM was selected for real-time pitch detection based on its accuracy, detection coverage, and computational performance.

The selected configuration achieved the following results on the Vocadito benchmark:

| Metric | Result |
| --- | ---: |
| Pitch accuracy within ±25 cents | 92.27% |
| Pitch accuracy within ±50 cents | 93.77% |
| Voiced detection rate | 95.19% |
| False positive rate | 3.27% |

These results describe the evaluated dataset and configuration, not guaranteed performance across all recording conditions.

Further experimental results:

- [Pitch detection benchmark](frontend/benchmark_results.md)
- [MPM clarity threshold evaluation](mpm_clarity_results.md)

## Getting Started

### Requirements

- Node.js 24
- npm
- A modern browser with microphone access

### Run the Application

From the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL displayed in the terminal and allow microphone access when prompted.

### Build and Code Quality

```bash
npm run build
npm run lint
```

## Development Roadmap

| Milestone | Status |
| --- | --- |
| Project definition and preparation | Initial setup completed |
| Real-time vocal pitch analysis | Implemented |
| Audio source separation | Planned |
| Automatic vocal melody extraction | Planned |
| Song-specific vocal feedback | Planned |
| Hand gesture recognition | Planned |
| Gesture-controlled sound synthesis | Planned |
| Integrated music and performance modes | Planned |
| Testing and quality improvements | Ongoing |

## Media and Licensing

Third-party audio recordings, datasets, model weights, and API credentials are not included in this repository.

External media and technologies are evaluated for their intended use and licensing requirements.

A repository license has not yet been selected.