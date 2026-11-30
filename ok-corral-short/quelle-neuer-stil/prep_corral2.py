import json, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
T = "/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/tts"
D = sys.argv[1]; voice = sys.argv[2]; speed = float(sys.argv[3])
SR = 24000; LEAD, GAP, TAIL = 0.08, 0.10, 0.9
rng = np.random.default_rng(11)
clips = [
 "The most famous gunfight in the Wild West lasted about thirty seconds. And it didn't even happen at the O.K. Corral.",
 "Tombstone, Arizona. October twenty-sixth, eighteen eighty-one. The Earp brothers and Doc Holliday walk down Fremont Street to disarm a gang called the Cowboys.",
 "They meet in a narrow lot beside a photography studio, six doors from the corral. Accounts disagree on who fired first.",
 "About thirty shots ring out in about thirty seconds. When the smoke clears, three Cowboys are dead: Billy Clanton, and brothers Tom and Frank McLaury. Three lawmen are wounded.",
 "A judge cleared the lawmen. But the Cowboys wanted revenge. In March eighteen eighty-two, Morgan Earp was shot dead through a saloon door.",
 "Wyatt Earp then led a revenge ride across Arizona. Thirty seconds of gunfire became a legend. And the name stuck, even though it was never at the corral.",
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
    for a_, b_ in (("eighteen eighty-one", "1881"), ("eighteen eighty-two", "1882")): text = text.replace(a_, b_)
    disp = text.split()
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
    starts.append(t); d = LEAD + len(s) / SR + (TAIL if i == 5 else (1.0 if i == 0 else GAP)); durs.append(d); t += d
total = t
json.dump({"starts": starts, "durs": durs, "total": total, "words": words}, open(f"{D}/timeline.json", "w"))
# ---- 4. storyboard shots (anchored on spoken words) ----
def g(clip, pre, occ=1, k=1):
    n = 0
    for w in words[clip]:
        nw = re.sub(r"[^a-z']", "", w[0].lower())
        if (nw == pre[1:]) if pre.startswith("=") else nw.startswith(pre):
            n += 1
            if n == occ: return starts[clip] + LEAD + w[k]
    raise KeyError((clip, pre, occ))
STORY = [
 ("h1", 1, 0, None, 1), ("h2", 1, 0, "=in", 1), ("h3", 1, 0, "lasted", 1), ("h4", 1, 0, "=and", 1), ("h5", 1, 0, "=at", 1), ("h6", 1, 0, "corral", 1),
 ("t1", 1, 1, None, 1), ("t2", 1, 1, "october", 1), ("t3", 1, 1, "=the", 1), ("t4", 1, 1, "walk", 1), ("t5", 1, 1, "=to", 1), ("t6", 1, 1, "cowboys", 1),
 ("l1", 2, 2, None, 1), ("l2", 2, 2, "beside", 1), ("l3", 2, 2, "six", 1), ("l4", 2, 2, "accounts", 1),
 ("f1", 2, 3, None, 1), ("f2", 2, 3, "when", 1), ("f3", 2, 3, "billy", 1), ("f4", 2, 3, "three", 2),
 ("c1", 3, 4, None, 1), ("c2", 3, 4, "but", 1), ("c3", 3, 4, "=in", 1), ("c4", 3, 4, "morgan", 1), ("c5", 3, 4, "shot", 1),
 ("r1", 4, 5, None, 1), ("r2", 4, 5, "thirty", 1), ("r3", 4, 5, "=and", 1),
]
t0s = []
for (sid, wld, clip, anc, occ) in STORY:
    t0s.append(starts[clip] if anc is None else g(clip, anc, occ) - 0.05)
shots = []
for idx, (sid, wld, clip, anc, occ) in enumerate(STORY):
    nxt_clip_end = starts[clip] + durs[clip]
    t1 = t0s[idx + 1] if idx + 1 < len(STORY) and STORY[idx + 1][2] == clip else nxt_clip_end
    shots.append({"id": sid, "world": wld, "clip": clip, "t0": t0s[idx], "t1": t1, "hook": clip == 0})
json.dump(shots, open(f"{D}/shots.json", "w"), indent=1)
T0 = {s["id"]: s["t0"] for s in shots}
tAnd = T0["h4"]
# ---- 5. global schedules ----
f_start = starts[3] + 0.3
tBilly, tTom, tFrank = g(3, "billy") - 0.1, g(3, "tom") - 0.1, g(3, "frank") - 0.1
tMcl = g(3, "mclaury", 1, 2) + 0.3
stops = [tMcl] * 4 + [starts[3] + 2.6, tBilly, tTom, tFrank]
f4 = []
for sidx in range(8):
    tt = f_start + rng.uniform(0, .4); Ls = []
    while tt < stops[sidx]: Ls.append(round(tt, 3)); tt += rng.uniform(.4, .9)
    f4.append(Ls)
tShot = g(4, "shot")
fire = {"walkEnd": round(T0["h2"] - 0.1, 3), "pin": round(T0["h2"] + 0.1, 3), "watch": [round(T0["h3"], 3), round(T0["h4"] - 0.1, 3)], "xAt": round(T0["h4"] + 0.8, 3),
        "calOct": round(T0["t2"] + 0.4, 3), "fWalk": [round(T0["t3"], 3), round(T0["t5"], 3)], "qm": [round(T0["l4"], 3), round(starts[3], 3)],
        "diagT": round(T0["l1"], 3), "camFlash": [round(T0["l2"] + 0.3, 3), round(T0["l2"] + 0.9, 3), round(T0["l2"] + 1.5, 3)],
        "doors": [round(T0["l3"], 3), round(T0["l4"] - 0.2, 3)], "shooters": f4, "falls": [round(tBilly, 3), round(tTom, 3), round(tFrank, 3)],
        "names": [round(g(3, "billy"), 3), round(g(3, "tom"), 3), round(g(3, "frank"), 3)], "shotCounter": [round(starts[3] + 0.1, 3), round(T0["f2"], 3)],
        "wounded": [round(T0["f4"], 3), round(starts[4] - 0.1, 3)], "ikeRun": round(starts[3] + 0.6, 3),
        "gavel": [round(T0["c1"] + 0.9, 3), round(T0["c1"] + 1.9, 3)], "calMar": round(T0["c3"] + 0.4, 3), "morgan": round(tShot, 3),
        "news": round(T0["r2"] + 0.1, 3), "xFinal": round(T0["r3"] + 1.0, 3), "ride": [round(starts[5], 3), round(starts[5] + durs[5] - 0.5, 3)]}
json.dump(fire, open(f"{D}/fire2.json", "w"))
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
def boom():
    m = int(1.6 * SR); th = np.sin(2 * np.pi * (48 * np.exp(-np.arange(m) / (0.35 * SR)) + 30) * np.arange(m) / SR) * env(m, 0.55)
    y = th + rng.standard_normal(m) * env(m, 0.04) * 0.6; return y / np.abs(y).max()
def tick():
    m = int(0.04 * SR); x = np.diff(rng.standard_normal(m + 1)) * env(m, 0.008); return x / np.abs(x).max()
def whoosh(dur=0.7):
    n = int(dur * SR); x = np.convolve(rng.standard_normal(n), np.ones(40) / 40, mode="same"); e = np.sin(np.linspace(0, np.pi, n)) ** 2; return x * e / np.abs(x * e).max()
sfx = np.zeros(N)
def put(sig, at, gain):
    o = int(at * SR)
    if o < N: sfx[o:o + len(sig)] += sig[:N - o] * gain
# camera-cut whooshes
for sh in shots[1:]: put(whoosh(0.3), sh["t0"] - 0.1, 0.1)
put(boom(), 0.0, 1.0)
tk_ = fire["watch"][0]
while tk_ < fire["watch"][1]: put(tick(), tk_, 0.6); tk_ += 0.14
put(thud(), fire["pin"], 0.6)
for Ls in fire["shooters"]:
    for x in Ls: put(gunshot(.8), x, 0.2)
for tt in fire["camFlash"]: put(whoosh(0.15), tt, 0.35)
d0, d1 = fire["doors"]
for kk in range(6): put(tick(), d0 + (d1 - d0) * kk / 6, 0.7)
for tt in fire["gavel"]: put(thud(), tt, 0.9)
put(gunshot(1.0), fire["morgan"], 0.7)
put(whoosh(0.9), starts[5] - 0.1, 0.2)
# hook music: riff + drums + riser (first seconds)
def pluck(freq, dur=1.4, amp=1.0):
    m = int(dur * SR); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(m)
    for i in range(m): out[i] = buf[i % p]; buf[i % p] = 0.4975 * (buf[i % p] + buf[(i + 1) % p])
    return out * amp
def snare():
    m = int(0.25 * SR); x = rng.standard_normal(m) * env(m, 0.06); x += np.sin(2 * np.pi * 190 * np.arange(m) / SR) * env(m, 0.05) * 0.5; return x / np.abs(x).max()
def hat():
    m = int(0.05 * SR); x = np.diff(rng.standard_normal(m + 1)) * env(m, 0.012); return x / np.abs(x).max()
def riser(dur):
    m = int(dur * SR); x = rng.standard_normal(m); e = np.linspace(0, 1, m) ** 2.2
    sw = np.sin(2 * np.pi * np.cumsum(np.linspace(200, 1400, m)) / SR) * 0.5
    y = (x * 0.6 + sw) * e; return y / np.abs(y).max()
hookm = np.zeros(N); HK = durs[0]; BRK = (tAnd - 0.35, tAnd + 0.15)
riff = [164.81, 164.81, 196.0, 220.0, 246.94, 220.0, 196.0, 164.81]
tkk = 0.0; k2 = 0
while tkk < HK - 0.05:
    if not (BRK[0] <= tkk < BRK[1]):
        f = riff[k2 % len(riff)]; pl = pluck(f, 0.9, 1.0)
        o = int(tkk * SR); hookm[o:o + len(pl)] += pl[:N - o] * 0.9
    tkk += 0.25; k2 += 1
bt = 0.0
while bt < HK:
    if not (BRK[0] <= bt < BRK[1]):
        kk_ = thud(); o = int(bt * SR); hookm[o:o + len(kk_)] += kk_[:N - o] * 0.9
        if int(round(bt / 0.5)) % 2 == 1: sn = snare(); o = int(bt * SR); hookm[o:o + len(sn)] += sn[:N - o] * 0.5
    for hh_ in (bt, bt + 0.25):
        if hh_ < HK and not (BRK[0] <= hh_ < BRK[1]): hs = hat(); o = int(hh_ * SR); hookm[o:o + len(hs)] += hs[:N - o] * 0.25
    bt += 0.5
rs = riser(0.9); o = int(max(0.0, BRK[0] - 0.55) * SR); hookm[o:o + len(rs)] += rs[:N - o] * 0.7
put(boom(), BRK[1], 0.7)
for sh in shots:
    if sh.get("hook"): put(boom(), sh["t0"], 0.35)
hookm *= 1.0 / max(1e-6, np.abs(hookm).max())
hookm[int((HK + 0.2) * SR):] *= 0   # hook music ends at the end of clip 1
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
fade = np.minimum(1, np.minimum(tt_ / 0.5, (total + 0.5 - tt_) / 2.0)).clip(0, 1); mus *= fade; mus *= 0.5 / np.abs(mus).max()
nenv = np.convolve(np.abs(nar), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same"); duck = 1 - 0.55 * np.clip(nenv / 0.12, 0, 1)
duckh = 1 - 0.4 * np.clip(nenv / 0.12, 0, 1); mix = nar + mus * 0.22 * duck + hookm * 0.34 * duckh + sfx * 0.55; mix *= 0.93 / np.abs(mix).max()
sf.write(f"{D}/mix.wav", mix[:int((total + 0.3) * SR)], SR)
# ---- 7. subtitles from real word timings ----
KEY = {"thirty", "seconds", "corral", "three", "dead", "revenge", "legend", "1881", "didn't", "wounded", "shot"}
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
    pop = "{\\pos(540,1400)" + ("\\fs80" if len(" ".join(w[0] for w in ch)) > 15 else "") + "\\fscx55\\fscy55\\t(0,90,\\fscx115\\fscy115)\\t(90,170,\\fscx100\\fscy100)}"
    lines.append(f"Dialogue: 0,{ts(a)},{ts(b)},W,,,{pop}{txt}")
hdr = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "", "[V4+ Styles]",
 "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
 "Style: W,Inter,100,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,10,4,5,40,40,0,1", "", "[Events]", "Format: Layer,Start,End,Style,Name,Effect,Text"]
hdr.insert(hdr.index("[Events]") - 1, "Style: H,Inter,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,12,4,5,40,40,0,1")
lines.append("Dialogue: 1,0:00:00.00,0:00:02.40,H,,,{\\pos(540,560)\\fscx55\\fscy55\\t(0,120,\\fscx112\\fscy112)\\t(120,220,\\fscx100\\fscy100)\\fad(0,300)}NOT AT THE\\N{\\c&H00E5FF&}O.K. CORRAL?")
open(f"{D}/subs.ass", "w").write("\n".join(hdr + lines))
print("total", round(total, 2), "shots", len(shots)); print([round(d, 1) for d in durs])
print("whisper sample:", [w[0] for w in words[1][:12]])
