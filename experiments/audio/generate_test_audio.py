import numpy as np
import soundfile as sf
from pathlib import Path

SAMPLE_RATE = 44100
OUTPUT_DIR = Path("data/audio")

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def generate_tone(frequency, duration, amplitude=0.5):
    t = np.arange(int(SAMPLE_RATE * duration)) / SAMPLE_RATE
    return amplitude * np.sin(2 * np.pi * frequency * t)


# 1. Sabit frekanslı test sesi
tone = generate_tone(440, 3)

sf.write(
    OUTPUT_DIR / "tone_440hz.wav",
    tone,
    SAMPLE_RATE
)

# 2. Do-Re-Mi-Fa-Sol melodisi
frequencies = [261.63, 293.66, 329.63, 349.23, 392.00]

melody = np.concatenate([
    generate_tone(frequency, 1)
    for frequency in frequencies
])

sf.write(
    OUTPUT_DIR / "melody.wav",
    melody,
    SAMPLE_RATE
)

# 3. Ses dosyalarını oku ve incele
files = [
    "tone_440hz.wav",
    "melody.wav",
    "1045016.mp3"
]

for filename in files:
    audio, sample_rate = sf.read(
        OUTPUT_DIR / filename
    )

    channels = 1 if audio.ndim == 1 else audio.shape[1]

    print(f"\nFile: {filename}")
    print(f"Sample rate: {sample_rate} Hz")
    print(f"Duration: {len(audio) / sample_rate:.2f} s")
    print(f"Channels: {channels}")
    print(f"Shape: {audio.shape}")
    print(f"Data type: {audio.dtype}")