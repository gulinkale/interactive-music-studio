import librosa
import numpy as np
import soundfile as sf
from pathlib import Path
from time import perf_counter

from pitch_math import frequency_to_note, calculate_cents

AUDIO_DIR = Path("data/audio")

files = {
    "tone_440hz.wav": [440],
    "melody.wav": [261.63, 293.66, 329.63, 349.23, 392]
}

FRAME_LENGTH = 2048
HOP_LENGTH = 256

for filename, expected_frequencies in files.items():

    audio, sr = sf.read(AUDIO_DIR / filename)

    print(f"\nFile: {filename}")

    for method in ["YIN", "pYIN"]:

        start = perf_counter()

        if method == "YIN":
            f0 = librosa.yin(
                audio,
                fmin=80,
                fmax=1000,
                sr=sr,
                frame_length=FRAME_LENGTH,
                hop_length=HOP_LENGTH
            )
        else:
            f0, voiced_flag, voiced_prob = librosa.pyin(
                audio,
                fmin=80,
                fmax=1000,
                sr=sr,
                frame_length=FRAME_LENGTH,
                hop_length=HOP_LENGTH
            )

        elapsed = perf_counter() - start

        times = librosa.frames_to_time(
            np.arange(len(f0)),
            sr=sr,
            hop_length=HOP_LENGTH
        )

        print(f"\nMethod: {method}")
        print(f"Processing time: {elapsed:.3f} s")

        for i, expected in enumerate(expected_frequencies):

            mask = (
                (times >= i + 0.1)
                & (times < i + 0.9)
                & np.isfinite(f0)
            )

            if not np.any(mask):
                print(f"Segment {i + 1}: No pitch detected")
                continue

            detected = np.median(f0[mask])

            print(
                f"Expected: {expected:.2f} Hz | "
                f"Detected: {detected:.2f} Hz | "
                f"Note: {frequency_to_note(detected)} | "
                f"Error: {calculate_cents(detected, expected):.2f} cent"
            )