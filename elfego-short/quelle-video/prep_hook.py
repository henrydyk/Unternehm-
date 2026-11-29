import json, re, sys, os, shutil, math, difflib, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
T = "/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/tts"
OLD, NEW = sys.argv[1], sys.argv[2]; voice = "am_michael"; speed = 1.25
SR = 24000; LEAD, GAP, F = 0.08, 0.10, 24
os.makedirs(NEW, exist_ok=True); rng = np.random.default_rng(23)
HOOK = "A mob of cowboys opened fire on one nineteen-year-old. For more than a day. Nothing should have saved him. Except a tiny mud hut."
old = json.load(open(f"{OLD}/timeline.json")); fire = json.load(open(f"{OLD}/fire.json"))
starts_o, durs_o, words = old["starts"], old["durs"], old["words"]
for i in range(2, 7): shutil.copy(f"{OLD}/n{i}.wav", f"{NEW}/n{i}.wav")
# ---- TTS hook ----
k = Kokoro(f"{T}/kokoro-v1.0.onnx", f"{T}/voices-v1.0.bin")
s, sr = k.create(HOOK, voice=voice, speed=speed, lang="en-us")
nz = np.where(np.abs(s) > 0.012)[0]; s = s[max(0, nz[0] - int(0.04 * sr)):nz[-1] + int(0.10 * sr)]
sf.write(f"{NEW}/n1.wav", s, sr)
def nrm(w): w = re.sub(r"[^a-z0-9]", "", w.lower()); return {"19": "nineteen"}.get(w, w)
def align(text, ws, speech_end):
    disp = text.split(); sub, owner = [], []
    for di, d in enumerate(disp):
        for p in d.split("-"):
            if nrm(p): sub.append(nrm(p)); owner.append(di)
    wt = [(nrm(w[0]), w[1], w[2]) for w in ws if nrm(w[0])]
    sm = difflib.SequenceMatcher(None, sub, [x[0] for x in wt], autojunk=False)
    st = [None] * len(sub); en = [None] * len(sub)
    for a, b, n in sm.get_matching_blocks():
        for q in range(n): st[a + q] = wt[b + q][1]; en[a + q] = wt[b + q][2]
    i = 0
    while i < len(sub):
        if st[i] is None:
            j = i
            while j < len(sub) and st[j] is None: j += 1
            t0 = en[i - 1] if i > 0 else 0.0; t1 = st[j] if j < len(sub) else speech_end
            for q in range(i, j): st[q] = t0 + (t1 - t0) * (q - i) / (j - i); en[q] = t0 + (t1 - t0) * (q - i + 1) / (j - i)
            i = j
        else: i += 1
    return [(d, min(st[q] for q in [x for x, o in enumerate(owner) if o == di]), max(en[q] for q in [x for x, o in enumerate(owner) if o == di])) for di, d in enumerate(disp)]
wm = WhisperModel("base.en", device="cpu", compute_type="int8")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{NEW}/n1.wav", "-ar", "16000", "-ac", "1", f"{NEW}/n1_16k.wav"], check=True)
a16, _ = sf.read(f"{NEW}/n1_16k.wav", dtype="float32")
segs, _ = wm.transcribe(a16, word_timestamps=True, language="en", beam_size=5)
ws = [(w.word.strip(), w.start, w.end) for sg in segs for w in sg.words]
w1 = align(HOOK, ws, len(s) / sr); words[0] = w1
print("hook words:", [(w[0], round(w[1], 2), round(w[2], 2)) for w in w1])
# ---- timeline shift (whole frames, so old frames can be reused) ----
d1raw = LEAD + len(s) / sr + 0.25
n = max(0, math.ceil((d1raw - durs_o[0]) * F)); shift = n / F
starts = [0.0] + [x + shift for x in starts_o[1:]]; durs = [durs_o[0] + shift] + durs_o[1:]; total = old["total"] + shift
json.dump({"starts": starts, "durs": durs, "total": total, "words": words, "shift_frames": n}, open(f"{NEW}/timeline.json", "w"))
# ---- hook shots ----
def gstart(word): return next(LEAD + w[1] for w in w1 if w[0].lower().startswith(word))
tB, tC, tD, E = gstart("for"), gstart("nothing"), gstart("except"), durs[0]
tB = max(tB, 2.4)
hook_shots = [{"scene": 3, "t0": 0, "t1": tB / 3, "cam": 1, "fire": "hook"}, {"scene": 3, "t0": tB / 3, "t1": 2 * tB / 3, "cam": 2, "fire": "hook"}, {"scene": 3, "t0": 2 * tB / 3, "t1": tB, "cam": 0, "fire": "hook"},
              {"scene": 1, "t0": tB, "t1": tC, "cam": 1}, {"scene": 1, "t0": tC, "t1": tD, "cam": 2}, {"scene": 1, "t0": tD, "t1": E, "cam": 0}]
json.dump(hook_shots, open(f"{NEW}/shots_hook.json", "w"), indent=1)
old_shots = json.load(open(f"{OLD}/shots.json")); all_shots = hook_shots + [{**x, "t0": x["t0"] + shift, "t1": x["t1"] + shift} for x in old_shots if x["scene"] != 1]
json.dump(all_shots, open(f"{NEW}/shots.json", "w"), indent=1)
hf = {"shooters": []}
for _ in range(10):
    tt = 0.03 + rng.uniform(0, .25); L = []
    while tt < tB + 0.2: L.append(round(tt, 3)); tt += rng.uniform(.28, .65)
    hf["shooters"].append(L)
json.dump({"hook": hf, "main": fire}, open(f"{NEW}/fire_all.json", "w"))
# ---- audio ----
wavs = [sf.read(f"{NEW}/n{i}.wav")[0] for i in range(1, 7)]
N = int(total * SR) + SR; nar = np.zeros(N)
for i, w in enumerate(wavs): o = int((starts[i] + LEAD) * SR); nar[o:o + len(w)] += w
nar *= 0.9 / np.abs(nar).max()
def env(n_, tau): return np.exp(-np.arange(n_) / (tau * SR))
def gunshot(g=1.0):
    m = int(0.9 * SR); x = rng.standard_normal(m) * env(m, 0.05); lp = np.convolve(x, np.ones(6) / 6, mode="same")
    th = np.sin(2 * np.pi * (70 * np.exp(-np.arange(m) / (0.06 * SR))) * np.arange(m) / SR) * env(m, 0.09)
    tail = np.convolve(rng.standard_normal(m), np.ones(60) / 60, mode="same") * env(m, 0.3) * 0.5
    y = 0.7 * x + 0.5 * lp + 0.9 * th + tail; return g * y / np.abs(y).max()
def boom():
    m = int(1.6 * SR); th = np.sin(2 * np.pi * (48 * np.exp(-np.arange(m) / (0.35 * SR)) + 30) * np.arange(m) / SR) * env(m, 0.55)
    y = th + rng.standard_normal(m) * env(m, 0.04) * 0.6; return y / np.abs(y).max()
def thud():
    m = int(0.7 * SR); th = np.sin(2 * np.pi * (55 * np.exp(-np.arange(m) / (0.12 * SR))) * np.arange(m) / SR) * env(m, 0.15)
    y = th + rng.standard_normal(m) * env(m, 0.02) * 0.4; return y / np.abs(y).max()
def whoosh(dur=0.7):
    m = int(dur * SR); x = np.convolve(rng.standard_normal(m), np.ones(40) / 40, mode="same"); e = np.sin(np.linspace(0, np.pi, m)) ** 2; return x * e / np.abs(x * e).max()
sfx = np.zeros(N)
def put(sig, at, gain):
    o = int(at * SR)
    if 0 <= o < N: sfx[o:o + len(sig)] += sig[:N - o] * gain
for sh in all_shots[1:]: put(whoosh(0.3), sh["t0"] - 0.1, 0.12)
put(boom(), 0.0, 1.0)
for L in hf["shooters"]:
    for x in L: put(gunshot(rng.uniform(.5, 1)), x, 0.22)
for L in fire["3"]["shooters"]:
    for x in L: put(gunshot(rng.uniform(.5, 1)), starts[2] + x, 0.2)
for L in fire["4"]["shooters"]:
    for x in L: put(gunshot(.7), starts[3] + x, 0.3); put(thud(), starts[3] + x + 0.38, 0.35)
for x in fire["5"]["shooters"][0]: put(gunshot(.9), starts[4] + x, 0.5)
put(whoosh(0.9), starts[5] - 0.1, 0.2)
def pluck(freq, dur=1.4, amp=1.0):
    m = int(dur * SR); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(m)
    for i in range(m): out[i] = buf[i % p]; buf[i % p] = 0.4975 * (buf[i % p] + buf[(i + 1) % p])
    return out * amp
mus = np.zeros(N); tt_ = np.arange(N) / SR
for f, a in ((82.41, .5), (123.47, .35), (164.81, .25), (196.0, .15)): mus += a * np.sin(2 * np.pi * f * tt_) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * tt_ + f))
mus *= 0.5
notes = [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 196.0, 164.81]; kk = 0; at = 0.5
while at < total:
    if rng.random() < 0.75:
        pl = pluck(notes[kk % len(notes)], 1.4, 0.6); o = int(at * SR); mus[o:o + len(pl)] += pl[:N - o] * 0.5
    kk += 1; at += 0.42 * (1 if rng.random() > .25 else 2)
fade = np.minimum(1, np.minimum(tt_ / 0.4, (total + 0.5 - tt_) / 2.0)).clip(0, 1); mus *= fade; mus *= 0.5 / np.abs(mus).max()
nenv = np.convolve(np.abs(nar), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same"); duck = 1 - 0.55 * np.clip(nenv / 0.12, 0, 1)
mix = nar + mus * 0.22 * duck + sfx * 0.55; mix *= 0.93 / np.abs(mix).max()
sf.write(f"{NEW}/mix.wav", mix[:int((total + 0.3) * SR)], SR)
# ---- subtitles with pop animation ----
KEY = {"mob", "fire", "nineteen-year-old", "mud", "hut", "dozens", "nineteen", "flat", "floor", "guilty", "four", "eight", "legend", "1884", "dead", "nothing"}
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s_ = x % 60; return f"{h}:{m:02d}:{s_:05.2f}"
ev = []
for i in range(6):
    wl = [(w[0], starts[i] + LEAD + w[1], starts[i] + LEAD + w[2]) for w in words[i]]; j = 0
    while j < len(wl):
        ch = [wl[j]]
        if not wl[j][0].endswith((".", ",", "?", "!")) and j + 1 < len(wl) and len(wl[j][0]) + len(wl[j + 1][0]) <= 13: ch.append(wl[j + 1])
        ev.append(ch); j += len(ch)
lines = []
for n_, ch in enumerate(ev):
    a = ch[0][1]; nxt = ev[n_ + 1][0][1] if n_ + 1 < len(ev) else ch[-1][2] + 0.4
    b = max(a + 0.15, min(nxt, a + 1.5)); b = min(b, nxt) if nxt > a + 0.15 else a + 0.15
    txt = " ".join(("{\\c&H00E5FF&}" + w[0].upper() + "{\\c&HFFFFFF&}") if re.sub(r"[^\w-]", "", w[0]).lower() in KEY else w[0].upper() for w in ch)
    plain = " ".join(w[0] for w in ch); fs = "\\fs80" if len(plain) > 15 else ""
    pop = f"{{\\pos(540,1400){fs}\\fscx55\\fscy55\\t(0,90,\\fscx115\\fscy115)\\t(90,170,\\fscx100\\fscy100)}}"
    lines.append(f"Dialogue: 0,{ts(a)},{ts(b)},W,,,{pop}{txt}")
hdr = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "", "[V4+ Styles]",
 "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
 "Style: W,Inter,100,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,10,4,5,40,40,0,1", "", "[Events]", "Format: Layer,Start,End,Style,Name,Effect,Text"]
open(f"{NEW}/subs.ass", "w").write("\n".join(hdr + lines))
print("shift frames", n, "new total", round(total, 2), "hook cuts", [round(x["t1"], 2) for x in hook_shots])
