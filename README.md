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
| Demucs 4.1.0 and PyTorch 2.16.0 | Local vocal separation experiments |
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

### Local vocal separation (Python 3.14.2)

From the repository root, install the pinned dependencies in the project environment
with `.venv/bin/python -m pip install -r requirements.txt`. The first call may download
the htdemucs weights. Use authorized local audio and a new output directory per call.

The default input is MP3 (Layer III). Mono or stereo PCM and floating-point WAV
are also supported. Accepted input rates in Hz are 8000, 11025, 12000, 16000,
22050, 24000, 32000, 44100, 48000, 88200, 96000, 176400 and 192000.
Other rates raise a ValueError before decoding to bound Julius resampling kernel size.
The decoder must return at least two frames with finite samples.
Analysis uses the decoded frame count. A metadata mismatch logs a warning for MP3
and raises an error for WAV. Download integrity checks are deferred to the download layer.

```python
from vocal_analysis.separation import VocalSeparator

with VocalSeparator() as separator:
    result = separator.separate("data/audio/1045016.mp3", "data/separated/1045016")
    print(result.vocals, result.no_vocals, result.device, result.elapsed_seconds)
```

Reuse the instance sequentially. Pass `progress=callback` for approximate progress
from 0 to 1 and `cancel=event` for a `threading.Event` checked between processing
steps and at chunk boundaries. Cancellation raises `concurrent.futures.CancelledError`.
Both files are stereo Float32 WAV at the model rate (44.1 kHz). MPS is preferred,
with one CPU retry for recognized device failures.

Run `.venv/bin/python -m unittest discover -s tests -v`. Prefix the command with
`HF_HUB_OFFLINE=1` to include the integration test using cached weights and the
local MP3 above.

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

[Demucs code](https://github.com/facebookresearch/demucs/blob/main/LICENSE) is MIT licensed.
The [htdemucs model card](https://huggingface.co/adefossez/HTDemucs) gives no separate
license grant for weight `955717e8`. The [maintainer's earlier guidance](https://github.com/facebookresearch/demucs/issues/327#issuecomment-1134828611)
limits weights to scientific purposes. Keep evaluation local and verify rights before other use.

External media and technologies are evaluated for their intended use and licensing requirements.

A repository license has not yet been selected.
