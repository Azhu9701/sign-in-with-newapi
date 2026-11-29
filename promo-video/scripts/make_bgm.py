#!/usr/bin/env python3
import math, wave, struct, sys
from pathlib import Path
import numpy as np

SR = 44100

def synth_bgm(duration_sec: float, out_path: Path) -> None:
    total = int(math.ceil(duration_sec * SR))
    t = np.arange(total, dtype=np.float64) / SR
    # Ambient modern tech chord progression (Am9 - Fmaj7 - Cmaj7 - G6)
    chords = [
        [220.00, 261.63, 329.63, 392.00, 493.88],
        [174.61, 220.00, 261.63, 329.63, 392.00],
        [130.81, 196.00, 246.94, 329.63, 392.00],
        [196.00, 246.94, 293.66, 329.63, 440.00],
    ]
    bar_sec = 4.0
    left = np.zeros(total, dtype=np.float64)
    right = np.zeros(total, dtype=np.float64)
    n_bars = int(math.ceil(duration_sec / bar_sec))
    for b in range(n_bars):
        start = int(b * bar_sec * SR)
        end = min(total, int((b + 1) * bar_sec * SR))
        if start >= end:
            break
        seg_t = t[start:end] - b * bar_sec
        env = np.sin(np.pi * np.clip(seg_t / bar_sec, 0.0, 1.0)) ** 0.55
        notes = chords[b % len(chords)]
        pad_l = np.zeros(end - start, dtype=np.float64)
        pad_r = np.zeros(end - start, dtype=np.float64)
        for idx, freq in enumerate(notes):
            detune = 1.0 + (0.0018 if idx % 2 == 0 else -0.0018)
            amp = 0.20 / len(notes)
            pad_l += amp * (np.sin(2 * np.pi * freq * seg_t) + 0.25 * np.sin(4 * np.pi * freq * seg_t))
            pad_r += amp * (np.sin(2 * np.pi * freq * detune * seg_t + 0.4) + 0.25 * np.sin(4 * np.pi * freq * detune * seg_t))
        # Subtle warm pulse (120 BPM eighth-note shimmer)
        pulse = 0.88 + 0.12 * np.sin(2 * np.pi * 1.0 * seg_t)
        left[start:end] += pad_l * env * pulse
        right[start:end] += pad_r * env * pulse

    # Gentle bass foundation
    bass_freqs = [110.0, 87.31, 65.41, 98.0]
    for b in range(n_bars):
        start = int(b * bar_sec * SR)
        end = min(total, int((b + 1) * bar_sec * SR))
        if start >= end:
            break
        seg_t = t[start:end] - b * bar_sec
        env = np.sin(np.pi * np.clip(seg_t / bar_sec, 0.0, 1.0)) ** 0.4
        bf = bass_freqs[b % len(bass_freqs)]
        sub = 0.14 * np.sin(2 * np.pi * bf * seg_t) * env
        left[start:end] += sub
        right[start:end] += sub

    # Fade in 2.5s, fade out 4.0s
    fi = min(int(2.5 * SR), total)
    fo = min(int(4.0 * SR), total)
    left[:fi] *= np.linspace(0.0, 1.0, fi)
    right[:fi] *= np.linspace(0.0, 1.0, fi)
    left[-fo:] *= np.linspace(1.0, 0.0, fo)
    right[-fo:] *= np.linspace(1.0, 0.0, fo)

    peak = max(np.max(np.abs(left)), np.max(np.abs(right)), 1e-6)
    scale = 0.85 / peak
    stereo = np.stack([left * scale, right * scale], axis=1)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(out_path), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f'BGM synthesized: {out_path} ({duration_sec:.2f}s)')

if __name__ == '__main__':
    dur = float(sys.argv[1]) if len(sys.argv) > 1 else 120.0
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path('.build-audio/bgm.wav')
    out.parent.mkdir(parents=True, exist_ok=True)
    synth_bgm(dur, out)
