#!/usr/bin/env python3
import json, math, subprocess, sys
from pathlib import Path
from make_bgm import synth_bgm

ROOT = Path(__file__).resolve().parent.parent
SCENES_PATH = ROOT / 'src/data/scenes.json'
TIMELINE_PATH = ROOT / 'src/data/timeline.json'
WORK = ROOT / '.build-audio-v2'
PUBLIC = ROOT / 'public'
WORK.mkdir(parents=True, exist_ok=True)
PUBLIC.mkdir(parents=True, exist_ok=True)

PROFILE = 'd9afa8eb'
SPEED = '1.25'
PRESET = 'bright'
API = 'http://127.0.0.1:3900/generate'

def dur(path: Path) -> float:
    out = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1', str(path)
    ], text=True).strip()
    return float(out)

def synth(text: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 20000 and dest.read_bytes()[:4] == b'RIFF':
        return
    subprocess.check_call([
        'curl', '-sS', '--max-time', '600', '-X', 'POST', API,
        '-F', f'text={text}',
        '-F', f'profile_id={PROFILE}',
        '-F', 'language=Chinese',
        '-F', 'num_step=16',
        '-F', 'guidance_scale=2.0',
        '-F', f'speed={SPEED}',
        '-F', f'effect_preset={PRESET}',
        '-o', str(dest)
    ])
    if dest.read_bytes()[:4] != b'RIFF' or dest.stat().st_size < 20000:
        raise RuntimeError(f'bad VoiceStudio generation: {dest}')

def polish(src: Path, dst: Path) -> None:
    subprocess.check_call([
        'ffmpeg', '-y', '-loglevel', 'error', '-i', str(src), '-af',
        'highshelf=f=3000:g=4,acompressor=threshold=-18dB:ratio=3.5:attack=5:release=80:makeup=2',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', str(dst)
    ])

def make_silence(d: float, out_path: Path) -> Path:
    subprocess.check_call([
        'ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi',
        '-i', 'anullsrc=r=44100:cl=stereo', '-t', f'{d:.4f}',
        '-c:a', 'pcm_s16le', str(out_path)
    ])
    return out_path

def main() -> None:
    data = json.loads(SCENES_PATH.read_text(encoding='utf-8'))
    fps = int(data['meta']['fps'])
    default_gap = float(data['meta'].get('gapAfterSeconds', 0.6))

    segments = []
    timeline_scenes = []
    cursor_sec = 0.35
    segments.append(make_silence(cursor_sec, WORK / 'lead.wav'))

    for i, sc in enumerate(data['scenes']):
        sid = sc['id']
        raw = WORK / f'{sid}-raw.wav'
        pol = WORK / f'{sid}-pol.wav'
        print(f'[voice] {i+1}/{len(data["scenes"])} {sid} ...', flush=True)
        synth(sc['narration'], raw)
        polish(raw, pol)
        speech_dur = dur(pol)
        gap = float(sc.get('gapAfter', default_gap))
        gap_wav = make_silence(gap, WORK / f'{sid}-gap.wav')
        segments.append(pol)
        segments.append(gap_wav)
        start_frame = int(round(cursor_sec * fps))
        dur_frames = int(round((speech_dur + gap) * fps))
        timeline_scenes.append({
            'id': sid,
            'startFrame': start_frame,
            'durationFrames': dur_frames,
            'speechSeconds': round(speech_dur, 3),
            'gapSeconds': round(gap, 3),
        })
        cursor_sec += speech_dur + gap
        print(f'  -> speech={speech_dur:.2f}s gap={gap:.2f}s frames={dur_frames}', flush=True)

    voice_wav = WORK / 'voice_master.wav'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error']
    for seg in segments:
        cmd += ['-i', str(seg)]
    inputs_spec = ''.join(f'[{i}:a]' for i in range(len(segments)))
    cmd += ['-filter_complex', f'{inputs_spec}concat=n={len(segments)}:v=0:a=1[a]', '-map', '[a]', '-ar', '44100', '-ac', '2', str(voice_wav)]
    subprocess.run(cmd, check=True)

    total_sec = dur(voice_wav)
    total_frames = int(math.ceil(total_sec * fps))

    bgm_wav = WORK / 'bgm.wav'
    synth_bgm(total_sec + 0.5, bgm_wav)

    master_mp3 = PUBLIC / 'master.mp3'
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error',
        '-i', str(voice_wav), '-i', str(bgm_wav),
        '-filter_complex', '[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[v];[1:a]volume=0.075[b];[v][b]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[m]',
        '-map', '[m]', '-ar', '44100', '-ac', '2', '-b:a', '192k', str(master_mp3)
    ], check=True)

    TIMELINE_PATH.write_text(json.dumps({
        'fps': fps,
        'voice': 'voicestudio:' + PROFILE,
        'totalFrames': total_frames,
        'totalSeconds': round(total_sec, 3),
        'scenes': timeline_scenes,
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'[ok] VOICE MASTER READY: {master_mp3} ({total_sec:.2f}s / {total_frames} frames)', flush=True)

if __name__ == '__main__':
    main()
