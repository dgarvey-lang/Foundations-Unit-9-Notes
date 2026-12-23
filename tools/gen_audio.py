import json, re, subprocess, sys, os, soundfile as sf
from kokoro_onnx import Kokoro
narr, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
k = Kokoro('kmodel/kokoro-v1.0.onnx', 'kmodel/voices-v1.0.bin')
def fix(t):  # say the variable "a" as the letter, and 9.10 as "nine point ten"
    t = re.sub(r"\b9\.(10|12)\b", lambda m: "9 point " + {"10": "ten", "12": "twelve"}[m[1]], t)
    return re.sub(r"(?<![A-Za-z'])a(?= squared| is \d| and b\b| x squared| c\b|, b\b|, all\b|\.)", "ay", t, flags=re.I)
tmp = f'tmp{os.getpid()}.wav'
for sl in json.load(open(narr)):
    clips = list(enumerate(sl['beats'])) + ([('section', sl['section'])] if sl.get('section') else [])  # end-of-section message
    for i, t in clips:
        out = f"{outdir}/{sl['id']}-{i}.mp3"
        s, sr = k.create(fix(t), voice='af_heart', speed=float(os.environ.get('TTS_SPEED','0.88')), lang='en-us')
        sf.write(tmp, s, sr)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ac', '1', '-b:a', '48k', out], check=True)
    print(sl['id'], len(sl['beats']), flush=True)
