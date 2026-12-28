"""Synthesize IRONHAIL sound effects and a short music loop."""
import math
import os
import random
import struct
import wave

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "audio")
os.makedirs(OUT, exist_ok=True)
SR = 22050
random.seed(7)


def clamp(x):
    return max(-1.0, min(1.0, x))


def write_wav(name, samples):
    path = os.path.join(OUT, name)
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(struct.pack("<h", int(clamp(s) * 32767)) for s in samples)
        w.writeframes(frames)
    print("wrote", path, "n=", len(samples))


def env(i, n, a=0.01, d=0.2):
    t = i / SR
    dur = n / SR
    if t < a:
        return t / a
    remain = dur - t
    if remain < d:
        return max(0.0, remain / d)
    return 1.0


def noise():
    return random.random() * 2 - 1


def tone(freq, n, vol=0.3, a=0.005, d=0.08, kind="sine"):
    out = []
    for i in range(n):
        t = i / SR
        if kind == "sine":
            v = math.sin(2 * math.pi * freq * t)
        elif kind == "square":
            v = 1.0 if math.sin(2 * math.pi * freq * t) > 0 else -1.0
        else:
            v = 2 * ((freq * t) % 1.0) - 1.0
        out.append(v * vol * env(i, n, a, d))
    return out


def mix(*tracks):
    n = max(len(t) for t in tracks)
    out = [0.0] * n
    for t in tracks:
        for i, v in enumerate(t):
            out[i] += v
    peak = max(1e-6, max(abs(x) for x in out))
    if peak > 0.95:
        out = [x * 0.95 / peak for x in out]
    return out


def gunshot(dur=0.18, bass=90, crack=0.7):
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        e = math.exp(-t * 28)
        body = math.sin(2 * math.pi * bass * t * (1 - t * 1.5)) * 0.7
        snap = noise() * crack * math.exp(-t * 55)
        out.append((body + snap) * e)
    return out


def explosion(dur=0.9):
    n = int(SR * dur)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / SR
        lp = lp * 0.86 + noise() * 0.14
        rumble = math.sin(2 * math.pi * (48 - t * 20) * t) * math.exp(-t * 3.2)
        out.append((lp * 1.4 + rumble * 0.8) * math.exp(-t * 2.4))
    return out


def click():
    n = int(SR * 0.06)
    return [noise() * math.exp(-i / SR * 80) * 0.4 for i in range(n)]


def reload_sfx():
    a = tone(420, int(SR * 0.05), 0.25, 0.002, 0.03, "square")
    b = [0.0] * int(SR * 0.08)
    c = tone(280, int(SR * 0.07), 0.28, 0.002, 0.04, "square")
    d = [0.0] * int(SR * 0.05)
    e = tone(520, int(SR * 0.06), 0.22, 0.002, 0.03, "square")
    return a + b + c + d + e


def pickup():
    return mix(
        tone(660, int(SR * 0.12), 0.25, 0.005, 0.08),
        [0.0] * int(SR * 0.06) + tone(990, int(SR * 0.14), 0.22, 0.005, 0.1),
    )


def hurt():
    n = int(SR * 0.22)
    out = []
    for i in range(n):
        t = i / SR
        out.append((math.sin(2 * math.pi * 140 * t) * 0.4 + noise() * 0.2) * math.exp(-t * 10))
    return out


def dash():
    n = int(SR * 0.18)
    return [noise() * 0.25 * math.sin(math.pi * i / n) for i in range(n)]


def ui_ok():
    return mix(tone(520, int(SR * 0.08), 0.2), [0.0] * 800 + tone(780, int(SR * 0.1), 0.18))


def ui_back():
    return tone(240, int(SR * 0.1), 0.2, 0.004, 0.07, "square")


def alarm():
    a = tone(880, int(SR * 0.12), 0.22, 0.005, 0.04, "square")
    b = [0.0] * int(SR * 0.06)
    c = tone(660, int(SR * 0.16), 0.22, 0.005, 0.06, "square")
    return a + b + c


def music_loop():
    # 8-bar military pulse, ~96 BPM, 8 seconds
    bpm = 96
    beat = 60.0 / bpm
    bars = 8
    n = int(SR * beat * 4 * bars)
    out = [0.0] * n
    scale = [110, 130.81, 146.83, 164.81, 196.00, 220.00]
    for i in range(n):
        t = i / SR
        # kick
        bt = t % beat
        kick = math.sin(2 * math.pi * (70 - bt * 80) * bt) * math.exp(-bt * 18) * 0.55
        # snare on 2 and 4
        sn = 0.0
        pos = (t / beat) % 4
        if 1.0 <= pos < 1.18 or 3.0 <= pos < 3.18:
            sn = noise() * math.exp(-((pos % 1) * 22)) * 0.28
        # hat
        hat = noise() * 0.05 * math.exp(-((t % (beat / 2)) * 40))
        # bass ostinato
        step = int(t / (beat / 2)) % 8
        freq = scale[[0, 0, 3, 0, 4, 3, 2, 0][step]]
        bass = math.sin(2 * math.pi * freq * t) * 0.18
        # distant fifth
        pad = math.sin(2 * math.pi * 164.81 * t) * 0.04 + math.sin(2 * math.pi * 246.94 * t) * 0.03
        out[i] = kick + sn + hat + bass + pad
    # fade edges for looping
    fade = int(SR * 0.02)
    for i in range(fade):
        out[i] *= i / fade
        out[-1 - i] *= i / fade
    peak = max(abs(x) for x in out)
    return [x * 0.85 / peak for x in out]


def menu_loop():
    n = int(SR * 6)
    out = []
    for i in range(n):
        t = i / SR
        v = (
            math.sin(2 * math.pi * 73.42 * t) * 0.12
            + math.sin(2 * math.pi * 110.00 * t) * 0.08
            + math.sin(2 * math.pi * 146.83 * t) * 0.05
            + math.sin(2 * math.pi * 0.25 * t) * 0.02
        )
        out.append(v)
    fade = int(SR * 0.05)
    for i in range(fade):
        out[i] *= i / fade
        out[-1 - i] *= i / fade
    return out


if __name__ == "__main__":
    write_wav("rifle.wav", gunshot(0.14, 110, 0.75))
    write_wav("shotgun.wav", gunshot(0.28, 70, 0.95))
    write_wav("lmg.wav", gunshot(0.10, 130, 0.6))
    write_wav("dmr.wav", gunshot(0.22, 85, 0.85))
    write_wav("rocket.wav", gunshot(0.4, 55, 0.5))
    write_wav("explode.wav", explosion())
    write_wav("reload.wav", reload_sfx())
    write_wav("pickup.wav", pickup())
    write_wav("hurt.wav", hurt())
    write_wav("dash.wav", dash())
    write_wav("ui.wav", ui_ok())
    write_wav("back.wav", ui_back())
    write_wav("click.wav", click())
    write_wav("alarm.wav", alarm())
    write_wav("music.wav", music_loop())
    write_wav("menu.wav", menu_loop())
    print("audio done")
