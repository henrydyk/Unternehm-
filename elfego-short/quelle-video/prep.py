import json, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
T = "/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/tts"
D = sys.argv[1]; voice = sys.argv[2]; speed = float(sys.argv[3])
SR = 24000; LEAD, GAP, TAIL = 0.08, 0.10, 0.9
rng = np.random.default_rng(11)
clips = [
 "Dozens of armed cowboys. One nineteen-year-old. One tiny mud hut. And more than a day of non-stop gunfire.",
 "New Mexico, eighteen eighty-four. Young Elfego Baca, a self-appointed deputy, arrests a drunk cowboy for shooting up a saloon. The cowboy's friends turn on him. Dozens chase Baca down, and he ducks into a little hut.",
 "They surround it. Then they open fire. Hour after hour, hundreds of bullets, maybe thousands, slam into that house. Outside, everyone is sure the kid is dead.",
 "But Baca knew something they didn't. Mud and packed earth soak up bullets better than you'd think. And, so the story goes, he stayed flat on the floor, while the cowboys kept aiming at standing height.",
 "Whenever a cowboy crept too close, Baca fired back. Accounts say he killed four and wounded eight. By the second day, the mob was exhausted, and out of nerve.",
 "In the end, Baca walked out and gave himself up. By legend, not one bullet had hit him. The door alone was said to have hundreds of holes. He was tried for murder, and found not guilty. Sometimes the best armor is just mud.",
]
# ---- 1. TTS (trimmed) ----
import os
wavs = []
if os.path.exists(f"{D}/n6.wav"):
    for i in range(1, 7): wavs.append(sf.read(f"{D}/n{i}.wav")[0])
else:
    k = Kokoro(f"{T}/kokoro-v1.0.onnx", f"{T}/voices-v1.0.bin")
    for i, t in enumerate(clips, 1):
        s, sr = k.create(t, voice=voice, speed=speed, lang="en-us")
        nz = np.where(np.abs(s) > 0.012)[0]; s = s[max(0, nz[0] - int(0.04 * sr)):nz[-1] + int(0.10 * sr)]
        sf.write(f"{D}/n{i}.wav", s, sr); wavs.append(s)
import difflib
def nrm(w):
    w = re.sub(r"[^a-z0-9]", "", w.lower()); return {"19": "nineteen"}.get(w, w)
def align(text, ws, speech_end):
    disp = text.replace("eighteen eighty-four", "1884").split()
    sub, owner = [], []
    for di, d in enumerate(disp):
        for p in d.split("-"):
            if nrm(p): sub.append(nrm(p)); owner.append(di)
    wt = [(nrm(w[0]), w[1], w[2]) for w in ws if nrm(w[0])]
    sm = difflib.SequenceMatcher(None, sub, [x[0] for x in wt], autojunk=False)
    st = [None] * len(sub); en = [None] * len(sub)
    for a, b, n in sm.get_matching_blocks():
        for q in range(n): st[a + q] = wt[b + q][1]; en[a + q] = wt[b + q][2]
    # interpolate missing
    i = 0
    while i < len(sub):
        if st[i] is None:
            j = i
            while j < len(sub) and st[j] is None: j += 1
            t0 = en[i - 1] if i > 0 else 0.0; t1 = st[j] if j < len(sub) else speech_end
            for q in range(i, j): st[q] = t0 + (t1 - t0) * (q - i) / (j - i); en[q] = t0 + (t1 - t0) * (q - i + 1) / (j - i)
            i = j
        else: i += 1
    out = []
    for di, d in enumerate(disp):
        idx = [q for q, o in enumerate(owner) if o == di]
        out.append((d, min(st[q] for q in idx), max(en[q] for q in idx)))
    return out
# ---- 2. word timings via whisper ----
wm = WhisperModel("base.en", device="cpu", compute_type="int8")
words = []
for i in range(1, 7):
    import subprocess
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{D}/n{i}.wav", "-ar", "16000", "-ac", "1", f"{D}/n{i}_16k.wav"], check=True)
    a16, _sr = sf.read(f"{D}/n{i}_16k.wav", dtype="float32")
    segs, _ = wm.transcribe(a16, word_timestamps=True, language="en", beam_size=5)
    ws = [(w.word.strip(), w.start, w.end) for sg in segs for w in sg.words]
    words.append(align(clips[i - 1], ws, len(wavs[i - 1]) / SR))
# ---- 3. timeline ----
starts, durs, t = [], [], 0.0
for i, s in enumerate(wavs):
    starts.append(t); d = LEAD + len(s) / SR + (TAIL if i == 5 else GAP); durs.append(d); t += d
total = t
json.dump({"starts": starts, "durs": durs, "total": total, "words": words}, open(f"{D}/timeline.json", "w"))
# ---- 4. shots (cuts at sentence/comma ends) ----
shots = []
for i in range(6):
    S0, E0 = starts[i], starts[i] + durs[i]
    n = max(1, round((E0 - S0) / 2.5))
    cand = [starts[i] + LEAD + w[2] for w in words[i] if w[0].endswith((".", ",", "?", "!")) and w[2] < durs[i] - 1.0]
    cuts = []
    for j in range(1, n):
        tgt = S0 + j * (E0 - S0) / n
        c = min(cand, key=lambda x: abs(x - tgt)) if cand else tgt
        if abs(c - tgt) > 1.0: c = tgt
        if all(abs(c - q) > 0.9 for q in cuts + [S0, E0]): cuts.append(c)
    edges = [S0] + sorted(cuts) + [E0]
    for j in range(len(edges) - 1): shots.append({"scene": i + 1, "t0": edges[j], "t1": edges[j + 1], "cam": j})
json.dump(shots, open(f"{D}/shots.json", "w"), indent=1)
# ---- 5. fire schedules (scene-local times) ----
def fire_start_local(i, word):
    for w in words[i]:
        if w[0].lower().startswith(word): return LEAD + w[2]
    return LEAD + 1.0
fire = {}
f3 = fire_start_local(2, "fire")
fire["3"] = {"shooters": []}
for _ in range(10):
    tt = f3 + rng.uniform(0, .5); L = []
    while tt < durs[2] - 0.2: L.append(round(tt, 3)); tt += rng.uniform(.45, 1.1)
    fire["3"]["shooters"].append(L)
fire["4"] = {"shooters": []}
for _ in range(4):
    tt = 0.5 + rng.uniform(0, .6); L = []
    while tt < durs[3] - 0.9: L.append(round(tt, 3)); tt += rng.uniform(.9, 1.6)
    fire["4"]["shooters"].append(L)
tt = 1.0; L = []
while tt < durs[4] - 0.3: L.append(round(tt, 3)); tt += rng.uniform(.75, 1.2)
fire["5"] = {"shooters": [L]}
json.dump(fire, open(f"{D}/fire.json", "w"))
# ---- 6. audio mix ----
N = int(total * SR) + SR
nar = np.zeros(N)
for i, s in enumerate(wavs):
    o = int((starts[i] + LEAD) * SR); nar[o:o + len(s)] += s
nar *= 0.9 / np.abs(nar).max()
def env(n, tau): return np.exp(-np.arange(n) / (tau * SR))
def gunshot(g=1.0):
    n = int(0.9 * SR); x = rng.standard_normal(n) * env(n, 0.05); lp = np.convolve(x, np.ones(6) / 6, mode="same")
    th = np.sin(2 * np.pi * (70 * np.exp(-np.arange(n) / (0.06 * SR))) * np.arange(n) / SR) * env(n, 0.09)
    tail = np.convolve(rng.standard_normal(n), np.ones(60) / 60, mode="same") * env(n, 0.3) * 0.5
    y = 0.7 * x + 0.5 * lp + 0.9 * th + tail; return g * y / np.abs(y).max()
def thud():
    n = int(0.7 * SR); th = np.sin(2 * np.pi * (55 * np.exp(-np.arange(n) / (0.12 * SR))) * np.arange(n) / SR) * env(n, 0.15)
    y = th + rng.standard_normal(n) * env(n, 0.02) * 0.4; return y / np.abs(y).max()
def whoosh(dur=0.7):
    n = int(dur * SR); x = np.convolve(rng.standard_normal(n), np.ones(40) / 40, mode="same"); e = np.sin(np.linspace(0, np.pi, n)) ** 2; return x * e / np.abs(x * e).max()
sfx = np.zeros(N)
def put(sig, at, gain):
    o = int(at * SR)
    if o < N: sfx[o:o + len(sig)] += sig[:N - o] * gain
# camera-cut whooshes
for sh in shots[1:]: put(whoosh(0.35), sh["t0"] - 0.12, 0.12)
put(thud(), starts[0] + 0.05, 0.9)
for L in fire["3"]["shooters"]:
    for x in L: put(gunshot(rng.uniform(.5, 1)), starts[2] + x, 0.2)
for L in fire["4"]["shooters"]:
    for x in L: put(gunshot(.7), starts[3] + x, 0.3); put(thud(), starts[3] + x + 0.38, 0.35)
for x in fire["5"]["shooters"][0]: put(gunshot(.9), starts[4] + x, 0.5)
put(whoosh(0.9), starts[5] - 0.1, 0.2)
# music
def pluck(freq, dur=1.4, amp=1.0):
    n = int(dur * SR); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n): out[i] = buf[i % p]; buf[i % p] = 0.4975 * (buf[i % p] + buf[(i + 1) % p])
    return out * amp
mus = np.zeros(N); tt_ = np.arange(N) / SR
for f, a in ((82.41, .5), (123.47, .35), (164.81, .25), (196.0, .15)): mus += a * np.sin(2 * np.pi * f * tt_) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * tt_ + f))
mus *= 0.5
notes = [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 196.0, 164.81]; kk = 0; at = 0.5
while at < total:
    if rng.random() < 0.75:
        pl = pluck(notes[kk % len(notes)], 1.4, 0.6); o = int(at * SR); mus[o:o + len(pl)] += pl[:N - o] * 0.5
    kk += 1; at += 0.42 * (1 if rng.random() > .25 else 2)
fade = np.minimum(1, np.minimum(tt_ / 1.5, (total + 0.5 - tt_) / 2.0)).clip(0, 1); mus *= fade; mus *= 0.5 / np.abs(mus).max()
nenv = np.convolve(np.abs(nar), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same"); duck = 1 - 0.55 * np.clip(nenv / 0.12, 0, 1)
mix = nar + mus * 0.22 * duck + sfx * 0.55; mix *= 0.93 / np.abs(mix).max()
sf.write(f"{D}/mix.wav", mix[:int((total + 0.3) * SR)], SR)
# ---- 7. subtitles from real word timings ----
KEY = {"dozens", "nineteen", "nineteen-year-old", "mud", "flat", "floor", "guilty", "four", "eight", "legend", "1884", "fire", "dead"}
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h}:{m:02d}:{s:05.2f}"
ev = []
for i in range(6):
    ws = [(w[0], starts[i] + LEAD + w[1], starts[i] + LEAD + w[2]) for w in words[i]]
    j = 0
    while j < len(ws):
        ch = [ws[j]]
        if not ws[j][0].endswith((".", ",", "?", "!")) and j + 1 < len(ws) and len(ws[j][0]) + len(ws[j + 1][0]) <= 13:
            ch.append(ws[j + 1])
        ev.append(ch); j += len(ch)
lines = []
for n_, ch in enumerate(ev):
    a = ch[0][1]
    nxt = ev[n_ + 1][0][1] if n_ + 1 < len(ev) else ch[-1][2] + 0.4
    b = max(a + 0.15, min(nxt, a + 1.5))
    b = min(b, nxt) if nxt > a + 0.15 else a + 0.15
    txt = " ".join(("{\\c&H00E5FF&}" + w[0].upper() + "{\\c&HFFFFFF&}") if re.sub(r"[^\w-]", "", w[0]).lower() in KEY else w[0].upper() for w in ch)
    plain = " ".join(w[0] for w in ch)
    if len(plain) > 15: txt = "{\\fs80}" + txt
    lines.append(f"Dialogue: 0,{ts(a)},{ts(b)},W,,,{{\\pos(540,1400)}}{txt}")
hdr = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "", "[V4+ Styles]",
 "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
 "Style: W,Inter,100,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,10,4,5,40,40,0,1", "", "[Events]", "Format: Layer,Start,End,Style,Name,Effect,Text"]
open(f"{D}/subs.ass", "w").write("\n".join(hdr + lines))
print("total", round(total, 2), "shots", len(shots)); print([round(d, 1) for d in durs])
print("whisper sample:", [w[0] for w in words[1][:12]])
