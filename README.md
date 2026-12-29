# Interactive Music Studio

> **Project status:** M0 — Definition and preparation. The application is not implemented yet.

## Overview

Interactive Music Studio is a planned web application that combines gesture-controlled music creation with real-time vocal pitch feedback. It aims to let users accompany songs using hand gestures while singing, without requiring a physical instrument or prior musical knowledge.

This is a personal software engineering learning and portfolio project, not a commercial product.

## Planned Features

| Mode | Intended experience |
| --- | --- |
| Music Mode | Create music freely using hand gestures or follow visual chord cues for a selected song. Practice mode waits for the correct gesture; real-time mode follows the song timeline. |
| Vocal Mode | Sing along with the original song or an instrumental backing track and receive live pitch deviation feedback against the song's reference melody. |
| Performance Mode | Play chords with hand gestures and sing simultaneously, with synchronized visual cues and vocal feedback. The accompaniment consists of user-triggered synthesizer sounds. |

Additional MVP goals include automatic chord, tempo and vocal melody extraction from supported, authorized songs; a pitch deviation gauge; and line-synchronized lyrics where suitable licensed data is available.

## Technical Focus

- Computer vision and gesture recognition
- Digital sound synthesis and audio signal processing
- Automatic music transcription and source separation
- Real-time feedback and synchronization
- Web development, API integration and data management
- Modular design, testing and performance measurement

The technology stack will be selected through feasibility experiments. No candidate library or model is considered a confirmed dependency yet.

## Development Roadmap

| Milestone | Goal | Status |
| --- | --- | --- |
| M0 | Definition and preparation | Planning |
| M1 | Proof of concept: validate critical technical capabilities | Planned |
| M2 | Functional prototype: integrate core components | Planned |
| M3 | Minimum viable product: usable local application | Planned |
| M4 | Enhanced application | Optional |
| M5 | Quality and reliability improvements | Optional |
| M6 | Continuous improvement | Optional |

The primary target is a locally runnable M3 MVP. Development and testing are planned on a MacBook Pro M3 with 16 GB RAM, without paid services. Public deployment is not required.

## Getting Started

Installation and usage instructions will be added once a reproducible implementation is available. There is currently no runnable application or demo to install.

## Project Documentation

The development documentation is maintained in Turkish, with standard English technical terminology.

- [Project Definition](docs/PROJECT_DEFINITION.md) — scope, requirements, constraints and success criteria.
- [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md) — engineering and learning practices.
- [Roadmap](docs/ROADMAP.md) — milestones, dependencies and acceptance criteria.
- [Learning Tracker](docs/LEARNING_TRACKER.md) — competency goals and demonstrated learning outcomes.
- [Agent Instructions](AGENTS.md) — repository-specific AI collaboration rules.

## Media and Licensing

Only songs and media authorized for the intended access, processing and playback will be used. Third-party libraries, models and data sources will be evaluated for license compatibility before adoption. A repository license has not yet been selected.
