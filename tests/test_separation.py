import os
import unittest
from concurrent.futures import CancelledError
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from unittest.mock import PropertyMock, patch

import numpy as np
import soundfile as sf
import torch

from vocal_analysis.separation import VocalSeparator, _read_audio


class AudioInputTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "input.mp3"

    def test_pcm_and_float_wav_by_content(self):
        for subtype in ("PCM_U8", "PCM_16", "PCM_24", "PCM_32", "FLOAT", "DOUBLE"):
            with self.subTest(subtype=subtype):
                sf.write(self.path, np.zeros((2, 2)), 44100, format="WAV", subtype=subtype)
                audio, rate = _read_audio(self.path)
                self.assertEqual((audio.shape, rate, audio.dtype), ((2, 2), 44100, torch.float32))

    def test_unsupported_container_and_compressed_wav(self):
        for container, subtype in [("FLAC", "PCM_16"), ("WAV", "ULAW")]:
            with self.subTest(container=container):
                sf.write(self.path, np.zeros(100), 44100, format=container, subtype=subtype)
                with self.assertRaisesRegex(ValueError, "Expected MP3"):
                    _read_audio(self.path)

    def test_mp3_metadata_does_not_limit_decoding(self):
        sf.write(self.path, np.zeros(70000), 44100, format="MP3")
        with self.assertNoLogs("vocal_analysis.separation", level="WARNING"):
            reference, _ = _read_audio(self.path)
        self.assertEqual(reference.shape, (1, 70000))
        for expected in (1, 80000):
            with self.subTest(expected=expected), patch.object(
                sf.SoundFile, "frames", new_callable=PropertyMock, return_value=expected
            ), self.assertLogs("vocal_analysis.separation", level="WARNING") as logs:
                audio, _ = _read_audio(self.path)
                self.assertIn(f"metadata={expected}, decoded=70000", logs.output[0])
                torch.testing.assert_close(audio, reference)

    def test_wav_frame_mismatch_is_fatal(self):
        sf.write(self.path, np.zeros(32), 44100, format="WAV")
        with patch.object(sf.SoundFile, "frames", new_callable=PropertyMock, return_value=50):
            with self.assertRaisesRegex(ValueError, "WAV frame mismatch"):
                _read_audio(self.path)

    def test_minimum_uses_decoded_frames_even_for_mp3(self):
        self.path.touch()
        with patch("soundfile.SoundFile") as factory:
            audio = factory.return_value.__enter__.return_value
            audio.format, audio.subtype = "MP3", "MPEG_LAYER_III"
            audio.channels, audio.samplerate, audio.frames = 1, 44100, 500
            for count in (0, 1):
                audio.read.return_value = np.zeros((count, 1), dtype=np.float32)
                with self.assertRaisesRegex(ValueError, "at least two"):
                    _read_audio(self.path)


class SeparationTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.source = self.root / "in.wav"
        self.out = self.root / "out"
        sf.write(self.source, np.ones(4800), 48000, subtype="FLOAT")
        self.available = self.enterContext(patch("torch.backends.mps.is_available", return_value=True))
        self.empty = self.enterContext(patch("torch.mps.empty_cache"))
        self.factory = self.enterContext(patch("vocal_analysis.separation.Separator"))
        self.api = self.factory.return_value
        self.api.samplerate = 44100
        self.api.audio_channels = 2
        self.api.separate_tensor.side_effect = self.infer
        self.worker = self.enterContext(VocalSeparator())

    def infer(self, audio):
        callback = self.api.update_parameter.call_args.kwargs["callback"]
        callback({"segment_offset": 0, "audio_length": audio.shape[1]})
        unit = torch.ones_like(audio)
        return audio, dict(vocals=-unit, drums=unit, bass=unit * .25, other=unit * .5)

    def test_cpu_resampling_and_unclipped_mix(self):
        self.available.return_value = False
        values = []
        result = self.worker.separate(self.source, self.out, progress=values.append)
        self.assertEqual((result.device, result.frames, result.sample_rate), ("cpu", 4410, 44100))
        self.assertGreater(result.elapsed_seconds, 0)
        self.assertEqual(values, sorted(set(values)))
        self.assertEqual((values[0], values[-1]), (0, 1))
        for path, expected in [(result.vocals, -1), (result.no_vocals, 1.75)]:
            self.assertEqual(sf.info(path).subtype, "FLOAT")
            samples, rate = sf.read(path)
            self.assertEqual(samples.shape, (4410, 2))
            self.assertEqual(rate, 44100)
            np.testing.assert_array_equal(samples, expected)
        with self.assertRaises(FileExistsError):
            self.worker.separate(self.source, self.out)
        self.api.separate_tensor.assert_called_once()

    def test_standard_rates_reach_model_at_44100_hz(self):
        self.available.return_value = False
        for rate in (8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100,
                     48000, 88200, 96000, 176400, 192000):
            with self.subTest(rate=rate):
                sf.write(self.source, np.zeros(rate // 5), rate, subtype="PCM_16")
                result = self.worker.separate(self.source, self.root / str(rate))
                self.assertEqual((result.sample_rate, result.frames), (44100, 8820))
                self.assertEqual(self.api.separate_tensor.call_args.args[0].shape, (2, 8820))

    @patch("vocal_analysis.separation.convert_audio")
    def test_unsupported_rates_rejected_before_decode_and_resampling(self, convert):
        for rate in (7999, 44099, 44101, 48001, 384000):
            with self.subTest(rate=rate):
                sf.write(self.source, np.zeros(100), rate, subtype="FLOAT")
                with patch.object(sf.SoundFile, "read") as read:
                    with self.assertRaisesRegex(ValueError, f"{rate} Hz.*Supported.*44100"):
                        self.worker.separate(self.source, self.out)
                    read.assert_not_called()
        self.factory.assert_not_called()
        convert.assert_not_called()
        self.assertFalse(self.out.exists())

    def test_invalid_inputs_before_loading(self):
        with self.assertRaises(FileNotFoundError):
            self.worker.separate(self.root / "missing", self.out)
        self.source.write_bytes(b"bad")
        with self.assertRaises(ValueError):
            self.worker.separate(self.source, self.out)
        for data in [np.zeros(0), np.zeros((10, 3)), np.array([1., np.nan])]:
            sf.write(self.source, data, 44100, subtype="FLOAT")
            with self.assertRaises(ValueError):
                self.worker.separate(self.source, self.out)
        self.factory.assert_not_called()

    def test_retry_once_then_prefer_mps_again(self):
        def fail_first(audio):
            if self.api.separate_tensor.call_count == 1:
                raise RuntimeError("MPS backend out of memory")
            return self.infer(audio)

        self.api.separate_tensor.side_effect = fail_first
        self.assertEqual(self.worker.separate(self.source, self.out).device, "cpu")
        self.api.model.cpu.assert_called_once()
        self.empty.assert_called_once()
        self.assertEqual(self.worker.separate(self.source, self.root / "next").device, "mps")
        self.factory.assert_called_once()
        self.assertEqual([c.kwargs["device"] for c in self.api.update_parameter.call_args_list
                          if "device" in c.kwargs], ["mps", "cpu", "mps"])

    def test_no_retry_for_unrelated_or_callback_errors(self):
        def broken(value):
            if value:
                raise RuntimeError("MPS backend out of memory")

        with self.assertRaises(RuntimeError):
            self.worker.separate(self.source, self.out, progress=broken)
        self.api.separate_tensor.assert_called_once()
        self.api.separate_tensor.side_effect = RuntimeError("shape mismatch")
        with self.assertRaisesRegex(RuntimeError, "shape mismatch"):
            self.worker.separate(self.source, self.out)
        self.assertEqual(self.api.separate_tensor.call_count, 2)
        self.assertFalse(self.out.exists())

    def test_cpu_failure_after_mps_is_propagated(self):
        self.api.separate_tensor.side_effect = [
            RuntimeError("MPS backend out of memory"), RuntimeError("CPU failure")
        ]
        with self.assertRaisesRegex(RuntimeError, "CPU failure"):
            self.worker.separate(self.source, self.out)
        self.assertEqual(self.api.separate_tensor.call_count, 2)
        self.assertFalse(self.out.exists())

    def test_chunk_cancel_releases_device_without_retry(self):
        stop = Event()
        with self.assertRaises(CancelledError):
            self.worker.separate(self.source, self.out, cancel=stop,
                                 progress=lambda p: stop.set() if p > 0 else None)
        self.api.separate_tensor.assert_called_once()
        self.api.model.cpu.assert_called_once()
        self.empty.assert_called_once()
        self.api.update_parameter.assert_called_with(callback=None)
        self.assertFalse(self.out.exists())

    def test_cancel_and_close(self):
        stop = Event()
        stop.set()
        with self.assertRaises(CancelledError):
            self.worker.separate(self.source, self.out, cancel=stop)
        self.factory.assert_not_called()
        stop.clear()
        with self.assertRaises(CancelledError):
            self.worker.separate(self.source, self.out, cancel=stop,
                                 progress=lambda p: stop.set() if p >= .97 else None)
        self.assertEqual(list(self.root.iterdir()), [self.source])
        self.worker.close()
        with self.assertRaisesRegex(RuntimeError, "closed"):
            self.worker.separate(self.source, self.out)

    def test_bad_backing_discards_both_outputs(self):
        def bad(audio):
            _, stems = self.infer(audio)
            stems["bass"][0, 0] = torch.nan
            return audio, stems

        self.api.separate_tensor.side_effect = bad
        with self.assertRaisesRegex(ValueError, "no_vocals"):
            self.worker.separate(self.source, self.out)
        self.api.separate_tensor.assert_called_once()
        self.assertEqual(list(self.root.iterdir()), [self.source])


@unittest.skipUnless(os.environ.get("HF_HUB_OFFLINE") == "1", "requires cached htdemucs")
class ModelIntegrationTests(unittest.TestCase):
    @patch("torch.hub.load_state_dict_from_url", side_effect=AssertionError("offline only"))
    def test_cancel_recover_and_fallback(self, _download):
        root = Path(self.enterContext(TemporaryDirectory()))
        source = root / "clip.wav"
        samples, rate = sf.read("data/audio/1045016.mp3", frames=88200, dtype="float32")
        sf.write(source, samples, rate, subtype="FLOAT")
        worker = self.enterContext(VocalSeparator())
        stop = Event()
        with self.assertRaises(CancelledError):
            worker.separate(source, root / "out", cancel=stop,
                            progress=lambda p: stop.set() if p > 0 else None)
        self.assertFalse((root / "out").exists())
        model = worker._separator.model
        result = worker.separate(source, root / "out")
        self.assertIs(worker._separator.model, model)
        self.assertEqual(result.device, "mps" if torch.backends.mps.is_available() else "cpu")
        for path in [result.vocals, result.no_vocals]:
            data, sr = sf.read(path)
            self.assertEqual(sr, 44100)
            self.assertEqual(data.shape, (len(samples) * sr // rate, 2))
            self.assertTrue(np.isfinite(data).all() and np.any(data))
            self.assertEqual(sf.info(path).subtype, "FLOAT")

        if result.device == "mps":
            infer = worker._separator.separate_tensor

            def simulate(audio):
                if attempt.call_count == 1:
                    raise NotImplementedError("operator not implemented for MPS")
                return infer(audio)

            with patch.object(worker._separator, "separate_tensor", side_effect=simulate) as attempt:
                fallback = worker.separate(source, root / "retry")
                self.assertEqual(attempt.call_count, 2)
                self.assertEqual(fallback.device, "cpu")
                self.assertEqual(fallback.frames, result.frames)


if __name__ == "__main__":
    unittest.main()
