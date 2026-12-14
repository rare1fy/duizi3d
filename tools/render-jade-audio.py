"""Render the local one-shots with the Stable Audio 3 Medium LiteRT distribution.

Run with the distribution's Python interpreter. Arguments: LiteRT folder, raw WAV folder.
The intermediate WAVs can be auditioned and reused for a new edit without rerendering.
"""
import argparse
import os
from pathlib import Path
import subprocess
import sys

import numpy as np
import soundfile as sf


# filename, seed, generation length, maximum edited length, prompt
TAKES = [
    ("lift", 8174, .72, .125, "Foley one shot. A hand gently lifts one thick ivory mahjong tile off wool felt. Tiny dry scuff and muted fingertip tap. Close microphone in a silent room."),
    ("rack-a", 2317, .72, .18, "Studio foley. One heavy mahjong tile placed down flat on a felt lined wooden tray. A short low, padded tok. Single close dry impact, silence after."),
    ("rack-b", 6153, .72, .19, "One solid mahjong tile landing in a lined walnut tray. Rounded woody ceramic knock, soft felt underneath. Single short, close-miked dry sound."),
    ("pair-a", 4729, .72, .26, "A single crisp clack of two weighty polished mahjong tiles tapping edges together. Close ASMR foley, solid hollow body and a tiny bright click on top, short decay, silent room."),
    ("pair-b", 9237, .72, .23, "Two dense ivory game tiles meet edge to edge, one clean tactile clack. Dry, rounded resonant knock, close field recording with silence after the strike."),
    ("ring", 3619, 1.6, .73, "One porcelain singing bowl tapped very softly with a wooden stick. A single clear high pitched bell note, delicate warm ringing decay into silence. Isolated studio sample."),
    ("shuffle", 7132, 1.8, .73, "Foley of a small handful of heavy mahjong tiles shuffled by hand over wool felt. A short rolling cascade of soft ceramic clicks and brushing felt, slowing to a stop. Close and dry."),
    ("win", 1409, 2.5, 1.65, "Short gentle ascending three note ending played on a soft felt mallet marimba with one porcelain bell overtone. Warm quiet resolving major chord, peaceful, sparse notes, natural decay."),
]


def edit(source, target, duration, transient):
    audio, rate = sf.read(source, always_2d=True)
    if not np.all(np.isfinite(audio)) or np.max(np.abs(audio)) < 1e-5:
        raise ValueError(f"Empty or invalid model output: {source}")
    audio -= audio.mean(axis=0)
    # Remove subsonics and soften the brightest close-mic transients.
    fft_length = len(audio) + rate // 5
    hz = np.fft.rfftfreq(fft_length, 1 / rate)
    response = (1 - np.exp(-(hz / 75) ** 2)) / np.sqrt(1 + (hz / 7500) ** 6)
    audio = np.fft.irfft(np.fft.rfft(audio, n=fft_length, axis=0) * response[:, None],
                         n=fft_length, axis=0)[:len(audio)]
    hop = max(1, int(rate * .004))
    blocks = audio[:len(audio) // hop * hop].reshape(-1, hop, audio.shape[1])
    rms = np.sqrt(np.mean(blocks ** 2, axis=(1, 2)))
    if transient:
        attack = np.maximum(0, rms - np.r_[0, rms[:-1]])
        peak = int(np.argmax(attack + rms * .18))
        while peak and rms[peak-1] > rms.max() * .06 and rms[peak-1] <= rms[peak] * 1.15:
            peak -= 1
    else:
        peak = int(np.flatnonzero(rms >= rms.max() * .055)[0])
    start = max(0, (peak - 1) * hop)
    cut = audio[start:start + int(rate * duration)].copy()
    # Fast fade-in keeps the attack while eliminating a cut-point click.
    fade_in = min(len(cut), int(rate * .002))
    fade_out = min(len(cut) // 2, int(rate * min(.19, duration * .32)))
    cut[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    cut[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None] ** 2
    cut *= .78 / max(np.max(np.abs(cut)), 1e-6)
    sf.write(target, cut, rate, format="MP3", subtype="MPEG_LAYER_III")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", type=Path)
    parser.add_argument("raw_folder", type=Path)
    args = parser.parse_args()
    runtime, raw = args.runtime.resolve(), args.raw_folder.resolve()
    target = Path(__file__).resolve().parents[1] / "data" / "jade-audio"
    raw.mkdir(parents=True, exist_ok=True)
    target.mkdir(parents=True, exist_ok=True)
    for name, seed, seconds, length, prompt in TAKES:
        source = raw / f"{name}-{seed}.wav"
        if not source.exists():
            subprocess.run([sys.executable, "scripts/sa3_tflite.py", "--dit", "medium",
                            "--decoder", "same-s", "--precision", "w8a8", "--threads", "6",
                            "--steps", "8", "--seconds", str(seconds), "--seed", str(seed),
                            "--prompt", prompt, "--out", str(source)],
                           cwd=runtime, check=True, env={**os.environ, "PYTHONUTF8": "1"})
        edit(source, target / f"{name}.mp3", length, name.startswith(("pair", "rack", "lift")))
        print(f"Edited {name}", flush=True)


if __name__ == "__main__":
    main()
