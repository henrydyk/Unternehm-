import json, re, sys, numpy as np, soundfile as sf
D = sys.argv[1]
meta = json.load(open(f"{D}/meta.json"))
SR = 24000
GAP, LEAD, TAIL = 0.30, 0.10, 0.9
rng = np.random.default_rng(7)

# ---- timeline
t = 0.0; starts = []; durs = []
for i, m in enumerate(meta):
    starts.append(t)
    d = LEAD + m["dur"] + (TAIL if i == len(meta) - 1 else GAP)
    durs.append(d); t += d
total = t
json.dump({"starts": starts, "durs": durs, "total": total}, open(f"{D}/timeline.json", "w"))
N = int(total * SR) + SR
nar = np.zeros(N); 
for i, m in enumerate(meta):
    s, sr = sf.read(f"{D}/n{i+1}.wav"); assert sr == SR
    o = int((starts[i] + LEAD) * SR); nar[o:o + len(s)] += s
nar *= 0.9 / np.abs(nar).max()

# ---- sfx
def env(n, tau): return np.exp(-np.arange(n) / (tau * SR))
def gunshot(gain=1.0):
    n = int(0.9 * SR); x = rng.standard_normal(n) * env(n, 0.05)
    lp = np.convolve(x, np.ones(6) / 6, mode="same")
    th = np.sin(2 * np.pi * (70 * np.exp(-np.arange(n) / (0.06 * SR))) * np.arange(n) / SR) * env(n, 0.09)
    tail = np.convolve(rng.standard_normal(n), np.ones(60) / 60, mode="same") * env(n, 0.3) * 0.5
    y = 0.7 * x + 0.5 * lp + 0.9 * th + tail; return gain * y / np.abs(y).max()
def thud():
    n = int(0.7 * SR); th = np.sin(2 * np.pi * (55 * np.exp(-np.arange(n) / (0.12 * SR))) * np.arange(n) / SR) * env(n, 0.15)
    nz = rng.standard_normal(n) * env(n, 0.02) * 0.4; y = th + nz; return y / np.abs(y).max()
def whoosh(dur=0.7):
    n = int(dur * SR); x = rng.standard_normal(n); x = np.convolve(x, np.ones(40) / 40, mode="same")
    e = np.sin(np.linspace(0, np.pi, n)) ** 2; return x * e / np.abs(x * e).max()
sfx = np.zeros(N)
def put(sig, at, gain):
    o = int(at * SR); sfx[o:o + len(sig)] += sig[:max(0, N - o)] * gain
# clip 3: dense gunfire during narration
s3, d3 = starts[2], durs[2]
for at in np.sort(s3 + 0.4 + rng.random(26) * (d3 - 1.0)): put(gunshot(rng.uniform(.5, 1)), at, 0.5)
# clip 1: opening hit, clip 2: a couple of distant shots
put(thud(), starts[0] + 0.05, 0.9); put(whoosh(), starts[1] - 0.15, 0.25)
for at in (starts[1] + 9.5, starts[1] + 11.2): put(gunshot(.6), at, 0.3)
# clip 4: bullet stops dead
put(thud(), starts[3] + 0.5 * meta[3]["dur"] - 0.4, 0.9)
# clip 5: return fire x4, clip 6: soft thud at end
for at in (starts[4] + 0.9, starts[4] + 2.2, starts[4] + 3.1, starts[4] + 3.8): put(gunshot(.8), at, 0.45)
put(whoosh(0.9), starts[5] - 0.1, 0.2)

# ---- music: Em drone + sparse plucked guitar
def pluck(freq, dur=1.6, amp=1.0):
    n = int(dur * SR); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = 0.4975 * (buf[i % p] + buf[(i + 1) % p])
    return out * amp
mus = np.zeros(N); tt = np.arange(N) / SR
for f, a in ((82.41, .5), (123.47, .35), (164.81, .25), (196.0, .15)):
    mus += a * np.sin(2 * np.pi * f * tt) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * tt + f))
mus *= 0.5
notes = [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 196.0, 164.81]
beat = 0.5; k = 0; at = 0.5
while at < total:
    if rng.random() < 0.7:
        pl = pluck(notes[k % len(notes)], 1.4, 0.6); o = int(at * SR); mus[o:o + len(pl)] += pl[:N - o] * 0.5
    k += 1; at += beat * (1 if rng.random() > .25 else 2)
fade = np.minimum(1, np.minimum(tt / 1.5, (total + 0.5 - tt) / 2.0)).clip(0, 1); mus *= fade
mus *= 0.5 / np.abs(mus).max()

# duck music under narration
nenv = np.convolve(np.abs(nar), np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same"); duck = 1 - 0.55 * np.clip(nenv / 0.12, 0, 1)
mix = nar * 1.0 + mus * 0.22 * duck + sfx * 0.55
mix *= 0.93 / np.abs(mix).max()
sf.write(f"{D}/mix.wav", mix[:int((total + 0.3) * SR)], SR)
print("audio total", round(total, 2))

# ---- subtitles (word-by-word, timing estimated from character weights)
KEY = {"dozens", "nineteen", "mud", "flat", "floor", "guilty", "four", "eight", "legend"}
ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "",
       "[V4+ Styles]", "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
       "Style: W,Inter,104,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,11,4,5,40,40,0,1", "",
       "[Events]", "Format: Layer,Start,End,Style,Name,Effect,Text"]
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h}:{m:02d}:{s:05.2f}"
for i, m in enumerate(meta):
    words = m["text"].split()
    # merge spoken year back to numerals
    merged = []; j = 0
    while j < len(words):
        if words[j].lower() == "eighteen" and j + 1 < len(words) and words[j + 1].lower().startswith("eighty-four"):
            merged.append("1884" + re.sub(r"^eighty-four", "", words[j + 1])); j += 2
        else: merged.append(words[j]); j += 1
    w = [len(x) + 2 + (4 if x.endswith(",") else 0) + (8 if x.endswith((".", "?", "!")) else 0) for x in merged]
    tot = sum(w); t0 = starts[i] + LEAD; acc = 0
    chunks = []; cur = []
    for x, wt in zip(merged, w):
        cur.append((x, wt))
        if len(cur) == 2 or len(x) > 7 or x.endswith((".", ",", "?", "!")): chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    for ch in chunks:
        cw = sum(wt for _, wt in ch); a = t0 + m["dur"] * acc / tot; b = t0 + m["dur"] * (acc + cw) / tot; acc += cw
        txt = " ".join(("{\\c&H00E5FF&}" + x.upper() + "{\\c&HFFFFFF&}") if re.sub(r"\W", "", x).lower() in KEY else x.upper() for x, _ in ch)
        plain = " ".join(x for x, _ in ch)
        if len(plain) > 15: txt = "{\\fs80}" + txt
        ass.append(f"Dialogue: 0,{ts(a)},{ts(min(b + 0.04, starts[i] + durs[i]))},W,,,{{\\pos(540,1290)}}{txt}")
open(f"{D}/subs.ass", "w").write("\n".join(ass))
print("subs ok")
