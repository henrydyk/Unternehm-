import json, re, sys, os, subprocess, difflib, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
T = "/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/tts"
D = sys.argv[1]; voice = sys.argv[2]; speed = float(sys.argv[3])
SR = 24000; LEAD, GAP, TAIL = 0.08, 0.10, 0.9
rng = np.random.default_rng(5)
clips = [
 "A man sold the Eiffel Tower. And the victim was too embarrassed to call the police.",
 "Paris, nineteen twenty-five. A con man named Victor Lustig reads that the Eiffel Tower is costing a fortune to maintain.",
 "So he poses as a government official, and invites six scrap metal dealers to a fancy hotel. The tower, he says, will be scrapped. Top secret.",
 "One dealer, Andre Poisson, believes him. He pays, and even adds a bribe.",
 "Poisson was too embarrassed to go to the police. Lustig left for Vienna. Reportedly, he later tried it again.",
]
n = len(clips); wavs = []
if os.path.exists(f"{D}/n5.wav"):
    for i in range(1, n + 1): wavs.append(sf.read(f"{D}/n{i}.wav")[0])
else:
    k = Kokoro(f"{T}/kokoro-v1.0.onnx", f"{T}/voices-v1.0.bin")
    for i, t in enumerate(clips, 1):
        s, sr = k.create(t, voice=voice, speed=speed, lang="en-us")
        nz = np.where(np.abs(s) > 0.012)[0]; s = s[max(0, nz[0] - int(0.04 * sr)):nz[-1] + int(0.10 * sr)]
        sf.write(f"{D}/n{i}.wav", s, sr); wavs.append(s)
def nrm(w):
    w = re.sub(r"[^a-z0-9]", "", w.lower()); return {"19": "nineteen"}.get(w, w)
def align(text, ws, speech_end):
    text = text.replace("nineteen twenty-five", "1925")
    disp = text.split(); sub, owner = [], []
    for di, d in enumerate(disp):
        for p in d.split("-"):
            if nrm(p): sub.append(nrm(p)); owner.append(di)
    wt = [(nrm(w[0]), w[1], w[2]) for w in ws if nrm(w[0])]
    sm = difflib.SequenceMatcher(None, sub, [x[0] for x in wt], autojunk=False)
    st = [None] * len(sub); en = [None] * len(sub)
    for a, b, nn in sm.get_matching_blocks():
        for q in range(nn): st[a + q] = wt[b + q][1]; en[a + q] = wt[b + q][2]
    i = 0
    while i < len(sub):
        if st[i] is None:
            j = i
            while j < len(sub) and st[j] is None: j += 1
            a0 = en[i - 1] if i > 0 else 0.0; a1 = st[j] if j < len(sub) else speech_end
            for q in range(i, j): st[q] = a0 + (a1 - a0) * (q - i) / (j - i); en[q] = a0 + (a1 - a0) * (q - i + 1) / (j - i)
            i = j
        else: i += 1
    out = []
    for di, d in enumerate(disp):
        idx = [q for q, o in enumerate(owner) if o == di]; out.append((d, min(st[q] for q in idx), max(en[q] for q in idx)))
    return out
wm = WhisperModel("base.en", device="cpu", compute_type="int8"); words = []
for i in range(1, n + 1):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{D}/n{i}.wav", "-ar", "16000", "-ac", "1", f"{D}/n{i}_16k.wav"], check=True)
    a16, _ = sf.read(f"{D}/n{i}_16k.wav", dtype="float32")
    segs, _ = wm.transcribe(a16, word_timestamps=True, language="en", beam_size=5)
    words.append(align(clips[i - 1], [(w.word.strip(), w.start, w.end) for sg in segs for w in sg.words], len(wavs[i - 1]) / SR))
starts, durs, t = [], [], 0.0
for i, s in enumerate(wavs):
    starts.append(t); d = LEAD + len(s) / SR + (TAIL if i == n - 1 else GAP); durs.append(d); t += d
total = t
# ---- anchors -> shot starts (global time) ----
def anchor(ci, pre, occ=1):
    c = 0
    for w in words[ci]:
        if re.sub(r"[^a-z0-9']", "", w[0].lower()).startswith(pre):
            c += 1
            if c == occ: return starts[ci] + LEAD + w[1]
    raise SystemExit(f"anchor not found {ci} {pre}")
plan = [("e1", starts[0]), ("e2", anchor(0, "victim") - 0.1), ("e3", anchor(0, "police") - 0.2),
        ("p1", starts[1]), ("p2", anchor(1, "victor") - 0.15), ("p3", anchor(1, "costing") - 0.3),
        ("c1", starts[2]), ("c2", anchor(2, "six") - 0.15), ("c3", anchor(2, "fancy") - 0.2), ("c4", anchor(2, "tower") - 0.1), ("c5", anchor(2, "top") - 0.05),
        ("d1", starts[3]), ("d2", anchor(3, "pays") - 0.1), ("d3", anchor(3, "bribe") - 0.35),
        ("f1", starts[4]), ("f2", anchor(4, "lustig") - 0.1), ("f3", anchor(4, "tried") - 0.6)]
shots = []
for j, (sid, a) in enumerate(plan):
    b = plan[j + 1][1] if j + 1 < len(plan) else total
    shots.append({"id": sid, "t0": round(a, 3), "t1": round(b, 3)})
json.dump(shots, open(f"{D}/shots.json", "w"), indent=1)
json.dump({"t0": {s["id"]: s["t0"] for s in shots}, "t1": {s["id"]: s["t1"] for s in shots}}, open(f"{D}/fire3.json", "w"))
json.dump({"starts": starts, "durs": durs, "total": total, "words": words}, open(f"{D}/timeline.json", "w"))
# ---- audio ----
N = int(total * SR) + SR; nar = np.zeros(N)
for i, s in enumerate(wavs): o = int((starts[i] + LEAD) * SR); nar[o:o + len(s)] += s
nar *= 0.9 / np.abs(nar).max()
def env(m, tau): return np.exp(-np.arange(m) / (tau * SR))
def kick():
    m = int(0.35 * SR); y = np.sin(2 * np.pi * (50 + 110 * np.exp(-np.arange(m) / (0.03 * SR))) * np.arange(m) / SR) * env(m, 0.12); return y
def hat():
    m = int(0.05 * SR); x = np.diff(rng.standard_normal(m + 1)) * env(m, 0.012); return x / np.abs(x).max()
def clap():
    m = int(0.2 * SR); x = rng.standard_normal(m) * env(m, 0.05); x = np.convolve(x, np.ones(3) / 3, mode="same"); return x / np.abs(x).max()
def whoosh(dur=0.35):
    m = int(dur * SR); x = np.convolve(rng.standard_normal(m), np.ones(40) / 40, mode="same"); e = np.sin(np.linspace(0, np.pi, m)) ** 2; return x * e / np.abs(x * e).max()
def boom():
    m = int(1.4 * SR); th = np.sin(2 * np.pi * (48 * np.exp(-np.arange(m) / (0.35 * SR)) + 30) * np.arange(m) / SR) * env(m, 0.5); y = th + rng.standard_normal(m) * env(m, 0.04) * 0.5; return y / np.abs(y).max()
def pluck(freq, dur=0.5, amp=1.0):
    m = int(dur * SR); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(m)
    for i in range(m): out[i] = buf[i % p]; buf[i % p] = 0.498 * (buf[i % p] + buf[(i + 1) % p])
    return out * amp
def coin():
    m = int(0.35 * SR); tt = np.arange(m) / SR; y = (np.sin(2 * np.pi * 1318 * tt) * (tt < 0.08) + np.sin(2 * np.pi * 1760 * tt) * (tt >= 0.08)) * env(m, 0.12); return y
def stamp():
    m = int(0.5 * SR); y = np.sin(2 * np.pi * (70 * np.exp(-np.arange(m) / (0.05 * SR)) + 40) * np.arange(m) / SR) * env(m, 0.12) + rng.standard_normal(m) * env(m, 0.015) * 0.6; return y / np.abs(y).max()
def pop():
    m = int(0.12 * SR); y = np.sin(2 * np.pi * (500 + 900 * np.arange(m) / m) * np.arange(m) / SR) * env(m, 0.04); return y
sfx = np.zeros(N)
def put(sig, a, g, arr=None):
    arr = sfx if arr is None else arr; o = int(a * SR)
    if 0 <= o < N: arr[o:o + len(sig)] += sig[:N - o] * g
for sh in shots[1:]: put(whoosh(0.35), sh["t0"] - 0.12, 0.14)
put(boom(), 0.0, 0.9); put(stamp(), shots[[s["id"] for s in shots].index("c5")]["t0"] + 0.15, 0.9)
put(pop(), shots[[s["id"] for s in shots].index("e2")]["t0"] + 0.1, 0.5)
d2 = shots[[s["id"] for s in shots].index("d2")]["t0"]
for q in range(7): put(coin(), d2 + 0.1 + q * 0.12, 0.28)
put(coin(), shots[[s["id"] for s in shots].index("d3")]["t0"] + 0.1, 0.35)
# upbeat track: 126 bpm, bass arp + beat
BPM = 126; beat = 60 / BPM; mus = np.zeros(N)
bass = [110.0, 110.0, 130.81, 146.83]; arp = [440.0, 523.25, 659.25, 523.25]
b = 0; tm = 0.0
while tm < total + 0.3:
    ph = (b // 8) % 4; root = bass[ph]
    put(kick(), tm, 0.9, mus)
    if b % 2 == 1: put(clap(), tm, 0.35, mus)
    put(hat(), tm + beat / 2, 0.22, mus)
    put(pluck(root, 0.4, 1.0), tm, 0.5, mus)
    for q in range(2):
        f = arp[(b * 2 + q) % 4] * (root / 110.0) ** 0.5; put(pluck(f, 0.3, 1.0), tm + q * beat / 2, 0.18, mus)
    tm += beat; b += 1
tt_ = np.arange(N) / SR; fade = np.minimum(1, np.minimum(tt_ / 0.4, (total + 0.4 - tt_) / 1.8)).clip(0, 1); mus *= fade; mus *= 0.6 / np.abs(mus).max()
nenv = np.convolve(np.abs(nar), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same"); duck = 1 - 0.6 * np.clip(nenv / 0.12, 0, 1)
mix = nar + mus * 0.17 * duck + sfx * 0.42; mix *= 0.93 / np.abs(mix).max()
sf.write(f"{D}/mix.wav", mix[:int((total + 0.3) * SR)], SR)
# ---- subs ----
KEY = {"eiffel", "tower", "tower.", "lustig", "scrapped.", "secret.", "bribe.", "police.", "vienna.", "1925", "again."}
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h}:{m:02d}:{s:05.2f}"
ev = []
for i in range(n):
    ws = [(w[0], starts[i] + LEAD + w[1], starts[i] + LEAD + w[2]) for w in words[i]]
    for w in ws: ev.append(w)
lines = []
for k, w in enumerate(ev):
    a = w[1]; nxt = ev[k + 1][1] if k + 1 < len(ev) else w[2] + 0.5; b2 = max(a + 0.08, min(nxt, a + 1.4))
    txt = re.sub(r"[.,]", "", w[0]).upper()
    pop_ = "{\\pos(540,1420)" + ("\\fs84" if len(txt) > 10 else "") + "\\fscx60\\fscy60\\t(0,80,\\fscx118\\fscy118)\\t(80,160,\\fscx100\\fscy100)}"
    lines.append(f"Dialogue: 0,{ts(a)},{ts(b2)},W,,,{pop_}{txt}")
hook = "{\\pos(540,330)\\fscx70\\fscy70\\t(0,120,\\fscx110\\fscy110)\\t(120,220,\\fscx100\\fscy100)}HE SOLD THE\\NEIFFEL TOWER"
lines.append(f"Dialogue: 1,{ts(0.1)},{ts(2.6)},H,,,{hook}")
hdr = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "", "[V4+ Styles]",
 "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
 "Style: W,Inter,100,&H0000E5FF,&H0000E5FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,12,4,5,40,40,0,1",
 "Style: H,Inter,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,12,5,5,40,40,0,1", "", "[Events]", "Format: Layer,Start,End,Style,Name,Effect,Text"]
open(f"{D}/subs.ass", "w").write("\n".join(hdr + lines))
print("total", round(total, 2)); print([(s["id"], s["t0"]) for s in shots])
