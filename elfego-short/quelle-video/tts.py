import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
T = "/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/tts"
voice = sys.argv[1]; speed = float(sys.argv[2]); out = sys.argv[3]
clips = [
 "Dozens of armed cowboys. One nineteen-year-old. One tiny mud hut. And more than a day of non-stop gunfire.",
 "New Mexico, eighteen eighty-four. Young Elfego Baca, a self-appointed deputy, arrests a drunk cowboy for shooting up a saloon. The cowboy's friends turn on him. Dozens chase Baca down, and he ducks into a little hut.",
 "They surround it. Then they open fire. Hour after hour, hundreds of bullets, maybe thousands, slam into that house. Outside, everyone is sure the kid is dead.",
 "But Baca knew something they didn't. Mud and packed earth soak up bullets better than you'd think. And, so the story goes, he stayed flat on the floor, while the cowboys kept aiming at standing height.",
 "Whenever a cowboy crept too close, Baca fired back. Accounts say he killed four and wounded eight. By the second day, the mob was exhausted, and out of nerve.",
 "In the end, Baca walked out and gave himself up. By legend, not one bullet had hit him. The door alone was said to have hundreds of holes. He was tried for murder, and found not guilty. Sometimes the best armor is just mud.",
]
k = Kokoro(f"{T}/kokoro-v1.0.onnx", f"{T}/voices-v1.0.bin")
meta = []
for i, t in enumerate(clips, 1):
    s, sr = k.create(t, voice=voice, speed=speed, lang="en-us")
    nz=np.where(np.abs(s)>0.012)[0]; s=s[max(0,nz[0]-int(0.05*sr)):nz[-1]+int(0.12*sr)]
    sf.write(f"{out}/n{i}.wav", s, sr)
    meta.append({"clip": i, "text": t, "dur": len(s) / sr, "sr": sr})
    print(i, round(len(s) / sr, 2), "s", np.abs(s).max())
json.dump(meta, open(f"{out}/meta.json", "w"), indent=1)
print("total", sum(m["dur"] for m in meta))
