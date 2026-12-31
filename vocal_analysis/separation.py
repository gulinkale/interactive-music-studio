"""Synchronous vocal separation for sequential, local analysis."""

import logging
from collections.abc import Callable
from concurrent.futures import CancelledError
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from time import perf_counter
from traceback import clear_frames

import numpy as np
import soundfile as sf
import torch
from demucs.api import Separator
from demucs.audio import convert_audio

logger = logging.getLogger(__name__)

# Bound Julius kernel sizes for conversion to htdemucs's 44.1 kHz rate.
SUPPORTED_SAMPLE_RATES = (
    8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000,
    88200, 96000, 176400, 192000,
)


@dataclass(frozen=True)
class SeparationResult:
    vocals: Path
    no_vocals: Path
    device: str
    elapsed_seconds: float
    sample_rate: int
    frames: int


def _read_audio(path: Path) -> tuple[torch.Tensor, int]:
    if not path.is_file():
        raise FileNotFoundError(path)
    try:
        with sf.SoundFile(path) as audio:
            mp3 = audio.format == "MP3" and audio.subtype == "MPEG_LAYER_III"
            wav = audio.format in ("WAV", "WAVEX") and audio.subtype in (
                "PCM_U8", "PCM_16", "PCM_24", "PCM_32", "FLOAT", "DOUBLE"
            )
            if not (mp3 or wav):
                raise ValueError("Expected MP3 or PCM/float WAV")
            if audio.channels not in (1, 2):
                raise ValueError("Expected mono or stereo audio")
            if audio.samplerate not in SUPPORTED_SAMPLE_RATES:
                supported = ", ".join(map(str, SUPPORTED_SAMPLE_RATES))
                raise ValueError(
                    f"Unsupported sample rate: {audio.samplerate} Hz. "
                    f"Supported input rates (Hz): {supported}"
                )

            # SoundFile.read() without an output buffer caps reads at metadata.frames.
            expected = audio.frames
            chunks = []
            while True:
                buffer = np.empty((65536, audio.channels), dtype=np.float32)
                chunk = audio.read(out=buffer)
                chunks.append(chunk)
                if len(chunk) < len(buffer):
                    break
            data = np.concatenate(chunks)
            if len(data) < 2 or not np.isfinite(data).all():
                raise ValueError("Expected at least two finite audio frames")
            if len(data) != expected:
                if wav:
                    raise ValueError(f"WAV frame mismatch: metadata={expected}, decoded={len(data)}")
                logger.warning("MP3 frame mismatch for %s: metadata=%d, decoded=%d",
                               path, expected, len(data))
            return torch.from_numpy(data.T), audio.samplerate
    except sf.LibsndfileError as exc:
        raise ValueError(f"Cannot decode audio: {path}") from exc


def _write_stem(path: Path, stem: torch.Tensor, rate: int, frames: int) -> None:
    samples = stem.detach().cpu().numpy().T
    if samples.shape != (frames, 2) or not np.isfinite(samples).all():
        raise ValueError(f"Invalid stem: {path.name}")
    # Preserve relative levels, including peaks above 1.0.
    sf.write(path, samples, rate, format="WAV", subtype="FLOAT")
    with sf.SoundFile(path) as saved:
        if (saved.format, saved.subtype, saved.samplerate, saved.channels, saved.frames) != (
            "WAV", "FLOAT", rate, 2, frames
        ):
            raise ValueError(f"Invalid WAV metadata: {path.name}")
        offset = 0
        for block in saved.blocks(blocksize=65536, dtype="float32"):
            if not np.array_equal(block, samples[offset:offset + len(block)]):
                raise ValueError(f"Invalid WAV samples: {path.name}")
            offset += len(block)
        if offset != frames:
            raise ValueError(f"Incomplete WAV: {path.name}")


def _mps_failure(error: RuntimeError) -> bool:
    message = str(error).lower()
    return "mps" in message and any(reason in message for reason in (
        "out of memory", "not implemented", "not currently implemented",
        "not supported", "does not support", "not available", "not built with mps",
    ))


class VocalSeparator:
    """Reuse one htdemucs model across sequential calls. Close after the last call."""

    def __init__(self):
        self._separator: Separator | None = None
        self._closed = False

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        loaded = self._separator is not None
        self._separator = None
        if loaded and torch.backends.mps.is_available():
            torch.mps.empty_cache()

    def separate(
        self,
        source: str | Path,
        output_dir: str | Path,
        *,
        progress: Callable[[float], None] | None = None,
        cancel: Event | None = None,
    ) -> SeparationResult:
        """Write a new directory. Progress is fractional, cancellation is cooperative."""
        if self._closed:
            raise RuntimeError("Separator is closed")
        started = perf_counter()
        destination = Path(output_dir)
        if destination.exists() or destination.is_symlink():
            raise FileExistsError(destination)

        def check_cancel() -> None:
            if cancel is not None and cancel.is_set():
                raise CancelledError("Separation cancelled")

        last = -1.0
        callback_failed = False

        def report(value: float) -> None:
            nonlocal last, callback_failed
            check_cancel()
            if progress is not None and value > last:
                last = value
                callback_failed = True
                progress(value)
                callback_failed = False
                check_cancel()

        def on_chunk(info: dict) -> None:
            # Segment offsets can exceed audio_length due to Demucs time shifts.
            report(min(0.94, 0.05 + 0.89 * info["segment_offset"] / info["audio_length"]))

        report(0.0)
        audio, rate = _read_audio(Path(source))
        check_cancel()
        if self._separator is None:
            self._separator = Separator(model="htdemucs", device="cpu", jobs=0)
        separator = self._separator
        check_cancel()
        audio = convert_audio(audio, rate, separator.samplerate, separator.audio_channels)
        if audio.shape[1] < 2 or not torch.isfinite(audio).all():
            raise ValueError("Invalid resampled audio")
        frames = audio.shape[1]
        devices = ("mps", "cpu") if torch.backends.mps.is_available() else ("cpu",)
        for device in devices:
            check_cancel()
            separator.update_parameter(device=device, callback=on_chunk)
            try:
                _, stems = separator.separate_tensor(audio)
                break
            except BaseException as exc:
                if device != "mps":
                    raise
                # An interrupted Demucs bag can leave submodels and frames on MPS.
                clear_frames(exc.__traceback__)
                separator.model.cpu()
                torch.mps.empty_cache()
                if callback_failed or not isinstance(exc, RuntimeError) or not _mps_failure(exc):
                    raise
            finally:
                separator.update_parameter(callback=None)

        report(0.95)
        for name in ("vocals", "drums", "bass", "other"):
            if name not in stems or stems[name].shape != audio.shape:
                raise ValueError(f"Missing or malformed stem: {name}")

        destination.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=destination.parent, prefix=".separation-") as tmp:
            staging = Path(tmp)
            _write_stem(staging / "vocals.wav", stems["vocals"], separator.samplerate, frames)
            report(0.97)
            backing = stems["drums"] + stems["bass"] + stems["other"]
            _write_stem(staging / "no_vocals.wav", backing, separator.samplerate, frames)
            report(1.0)
            staging.rename(destination)

        return SeparationResult(
            destination / "vocals.wav", destination / "no_vocals.wav",
            device, perf_counter() - started, separator.samplerate, frames,
        )
