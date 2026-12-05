"""
Free, offline voiceover for DI films with Kokoro TTS (82M, Apache 2.0).

  pip install kokoro-onnx soundfile
  python3 voiceover.py script.json out_dir [--voice am_michael] [--speed 1.0]

script.json: {"voice": "am_michael", "speed": 1.0, "lines": [{"id": "hook", "text": "Every brief deserves a designer."}, ...]}

Writes out_dir/<id>.wav for every line plus out_dir/voiceover.json with each clip's duration in seconds, so the
Remotion composition can time the picture to the voice. The model (~310 MB) and voices are downloaded once into
~/.cache/kokoro from Hugging Face (onnx-community/Kokoro-82M-v1.0-ONNX).

Voices: af_heart, af_bella (warm female, US), am_michael, am_fenrir, am_puck (male, US), bm_george (male, UK).
"""
import argparse, json, os, sys, urllib.request
import numpy as np
import soundfile as sf

REPO = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'kokoro')
VOICES = ['af_heart', 'af_bella', 'am_michael', 'am_fenrir', 'am_puck', 'bm_george']


def fetch(rel):
    path = os.path.join(CACHE, rel.replace('/', '_'))
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        print('downloading', rel, file=sys.stderr)
        urllib.request.urlretrieve(REPO + rel, path + '.part'); os.replace(path + '.part', path)
    return path


def load(voice):
    from kokoro_onnx import Kokoro
    model = fetch('onnx/model.onnx')
    npz = os.path.join(CACHE, 'voices.npz')
    names = sorted(set(VOICES + [voice]))
    have = set(np.load(npz).files) if os.path.exists(npz) else set()
    if not set(names) <= have:
        # Each voice file is raw float32 of shape (510, 1, 256): one style vector per token count.
        np.savez(npz, **{n: np.fromfile(fetch(f'voices/{n}.bin'), dtype=np.float32).reshape(-1, 1, 256) for n in names})
    return Kokoro(model, npz)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('script'); ap.add_argument('out')
    ap.add_argument('--voice'); ap.add_argument('--speed', type=float)
    a = ap.parse_args()
    spec = json.load(open(a.script))
    voice = a.voice or spec.get('voice', 'am_michael')
    speed = a.speed or spec.get('speed', 1.0)
    os.makedirs(a.out, exist_ok=True)
    tts = load(voice)
    report = []
    for line in spec['lines']:
        audio, sr = tts.create(line['text'], voice=line.get('voice', voice), speed=line.get('speed', speed), lang='en-us')
        audio = np.asarray(audio, dtype=np.float32)
        peak = float(np.abs(audio).max() or 1)
        audio = audio / peak * 0.89  # about -1 dBFS; final loudness is set in the mix
        sf.write(os.path.join(a.out, f"{line['id']}.wav"), audio, sr)
        report.append({'id': line['id'], 'text': line['text'], 'seconds': round(len(audio) / sr, 3)})
        print(f"{line['id']:>10}  {report[-1]['seconds']:5.2f}s  {line['text']}")
    json.dump({'voice': voice, 'speed': speed, 'sampleRate': sr, 'lines': report}, open(os.path.join(a.out, 'voiceover.json'), 'w'), indent=2)


if __name__ == '__main__':
    main()
