import json
from pathlib import Path

import numpy as np
import soundfile as sf

SAMPLE_RATE = 48000
BPM = 120
BEAT = 60 / BPM

OUTPUT_DIR = Path("data/audio")

FREQUENCIES = {
    "C4": 261.625565,
    "D4": 293.664768,
    "E4": 329.627557,
    "F4": 349.228231,
    "G4": 391.995436,
}

# (Nota, vuruş sayısı)
MELODY = [
    ("E4", 1), ("E4", 1), ("E4", 2),
    ("E4", 1), ("E4", 1), ("E4", 2),
    ("E4", 1), ("G4", 1), ("C4", 1), ("D4", 1),
    ("E4", 4),

    ("F4", 1), ("F4", 1), ("F4", 1), ("F4", 1),
    ("F4", 1), ("E4", 1), ("E4", 0.5),
    ("E4", 0.5), ("E4", 1),
    ("E4", 1), ("D4", 1), ("D4", 1), ("E4", 1),
    ("D4", 2), ("G4", 2),

    ("E4", 1), ("E4", 1), ("E4", 2),
    ("E4", 1), ("E4", 1), ("E4", 2),
    ("E4", 1), ("G4", 1), ("C4", 1), ("D4", 1),
    ("E4", 4),

    ("F4", 1), ("F4", 1), ("F4", 1), ("F4", 1),
    ("F4", 1), ("E4", 1), ("E4", 0.5),
    ("E4", 0.5), ("E4", 1),
    ("G4", 1), ("G4", 1), ("F4", 1), ("D4", 1),
    ("C4", 4),
]


def generate_note(frequency, samples):
    t = np.arange(samples) / SAMPLE_RATE

    signal = (
        np.sin(2 * np.pi * frequency * t)
        + 0.5 * np.sin(2 * np.pi * frequency * 2 * t)
        + 0.25 * np.sin(2 * np.pi * frequency * 3 * t)
        + 0.125 * np.sin(2 * np.pi * frequency * 4 * t)
    )

    envelope = np.ones(samples)
    fade = min(int(0.01 * SAMPLE_RATE), samples // 2)

    envelope[:fade] = np.linspace(0, 1, fade)
    envelope[-fade:] = np.linspace(1, 0, fade)

    return 0.4 * signal * envelope


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    silence_samples = SAMPLE_RATE
    audio_parts = [np.zeros(silence_samples)]
    reference = []
    cursor = silence_samples

    for note, beats in MELODY:
        frequency = FREQUENCIES[note]
        total_samples = round(beats * BEAT * SAMPLE_RATE)

        gap_samples = int(0.03 * SAMPLE_RATE)
        note_samples = total_samples - gap_samples

        audio_parts.append(
            generate_note(frequency, note_samples)
        )
        audio_parts.append(np.zeros(gap_samples))

        reference.append({
            "note": note,
            "frequency_hz": frequency,
            "start_seconds": cursor / SAMPLE_RATE,
            "end_seconds": (cursor + note_samples) / SAMPLE_RATE,
        })

        cursor += total_samples

    audio_parts.append(np.zeros(silence_samples))
    audio = np.concatenate(audio_parts)

    wav_path = OUTPUT_DIR / "jingle_bells_controlled.wav"
    json_path = OUTPUT_DIR / "jingle_bells_reference.json"

    sf.write(wav_path, audio, SAMPLE_RATE)

    json_path.write_text(
        json.dumps({
            "sample_rate": SAMPLE_RATE,
            "bpm": BPM,
            "duration_seconds": len(audio) / SAMPLE_RATE,
            "notes": reference,
        }, indent=2),
        encoding="utf-8",
    )

    print(f"Audio: {wav_path}")
    print(f"Reference: {json_path}")
    print(f"Duration: {len(audio) / SAMPLE_RATE:.2f} seconds")
    print(f"Note count: {len(reference)}")


if __name__ == "__main__":
    main()