#!/usr/bin/env python3
import asyncio, json, math, subprocess, sys
from pathlib import Path
import edge_tts
from make_bgm import synth_bgm

ROOT = Path(__file__).resolve().parent.parent
SCENES_PATH = ROOT / 'src/data/scenes.json'
TIMELINE_PATH = ROOT / 'src/data/timeline.json'
WORK = ROOT / '.build-audio'
PUBLIC = ROOT / 'public'
WORK.mkdir(parents=True, exist_ok=True)
PUBLIC.mkdir(parents=True, exist_ok=True)

def probe_duration(path: Path) -> float:
    out = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1', str(path)
    ], text=True).strip()
    return float(out)

async def synth_scene(sid: str, text: str, voice: str, rate: str) -> Path:
    mp3_path = WORK / f'{sid}.mp3'
    if not (mp3_path.exists() and mp3_path.stat().st_size > 1000):
        comm = edge_tts.Communicate(text, voice=voice, rate=rate)
        await comm.save(str(mp3_path))
    wav_path = WORK / f'{sid}.wav'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-i', str(mp3_path),
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', str(wav_path)
    ], check=True)
    return wav_path

def make_silence(dur: float, out_path: Path) -> Path:
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-f', 'lavfi',
        '-i', 'anullsrc=r=44100:cl=stereo', '-t', f'{dur:.4f}',
        '-c:a', 'pcm_s16le', str(out_path)
    ], check=True)
    return out_path

async def main() -> None:
    data = json.loads(SCENES_PATH.read_text(encoding='utf-8'))
    meta = data['meta']
    fps = int(meta['fps'])
    voice = meta['voice']
    rate = meta.get('rate', '+0%')
    default_gap = float(meta.get('gapAfterSeconds', 0.6))

    segments = []
    timeline_scenes = []
    cursor_sec = 0.35
    lead_sil = make_silence(cursor_sec, WORK / 'lead_silence.wav')
    segments.append(lead_sil)

    for sc in data['scenes']:
        sid = sc['id']
        wav = await synth_scene(sid, sc['narration'], voice, rate)
        speech_dur = probe_duration(wav)
        gap = float(sc.get('gapAfter', default_gap))
        gap_wav = make_silence(gap, WORK / f'{sid}_gap.wav')
        segments.append(wav)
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
        print(f'{sid}: speech={speech_dur:.2f}s gap={gap:.2f}s frames={dur_frames}')

    # Concat all wav segments cleanly via concat filter
    voice_wav = WORK / 'voice_master.wav'
    cmd = ['ffmpeg', '-y', '-v', 'error']
    for seg in segments:
        cmd += ['-i', str(seg)]
    inputs_spec = ''.join(f'[{i}:a]' for i in range(len(segments)))
    cmd += ['-filter_complex', f'{inputs_spec}concat=n={len(segments)}:v=0:a=1[a]', '-map', '[a]', '-ar', '44100', '-ac', '2', str(voice_wav)]
    subprocess.run(cmd, check=True)

    total_sec = probe_duration(voice_wav)
    total_frames = int(math.ceil(total_sec * fps))

    bgm_wav = WORK / 'bgm.wav'
    synth_bgm(total_sec + 0.5, bgm_wav)

    master_mp3 = PUBLIC / 'master.mp3'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error',
        '-i', str(voice_wav), '-i', str(bgm_wav),
        '-filter_complex', '[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[v];[1:a]volume=0.09[b];[v][b]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[m]',
        '-map', '[m]', '-ar', '44100', '-ac', '2', '-b:a', '192k', str(master_mp3)
    ], check=True)

    timeline = {
        'fps': fps,
        'totalFrames': total_frames,
        'totalSeconds': round(total_sec, 3),
        'scenes': timeline_scenes,
    }
    TIMELINE_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'MASTER READY: {master_mp3} ({total_sec:.2f}s / {total_frames} frames)')

if __name__ == '__main__':
    asyncio.run(main())
