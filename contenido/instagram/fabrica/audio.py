#!/usr/bin/env python3
"""Audio original para los reels: música sintetizada según el tipo de contenido + efectos sincronizados.

Cada reel trae un sonidos.json (lo escribe build-lote.mjs): secciones de música (modo) y eventos de sonido.
Se sintetiza todo con numpy (sin muestras ni música con licencia), se mezcla y se une al video sin volver a renderizarlo.

Uso:
  python3 fabrica/audio.py lotes/lote-01              todos los reels del lote -> <reel>/final.mp4
  python3 fabrica/audio.py lotes/lote-01 --solo 01,07
  python3 fabrica/audio.py semana-1/01-arriendo       un reel suelto
"""
import json, re, subprocess, sys, wave, zlib
from pathlib import Path
import numpy as np

SR = 44100
KEYS = [0, 2, 3, 5, 7, -2, -4, -5]          # transposición en semitonos, según el reel
PENT = [0, 2, 4, 7, 9]                       # pentatónica mayor (encaja también con la menor relativa)
MUSIC_PEAK = 0.26


def seed_of(s): return zlib.crc32(s.encode())
def mtof(semi): return 261.6256 * 2 ** (semi / 12)
def pent(shift, n, octave=0): return shift + 12 * octave + 12 * (n // 5) + PENT[n % 5]
def tt(n): return np.arange(n) / SR
def dec(n, k): return np.exp(-tt(n) * k)


def edges(x, a_ms=2, r_ms=15):
    x = x.copy(); a = int(SR * a_ms / 1000); r = int(SR * r_ms / 1000)
    if a: x[:a] *= np.linspace(0, 1, a, endpoint=False)
    if r and len(x) > r: x[-r:] *= np.linspace(1, 0, r)
    return x


def place(buf, sig, t0, gain=1.0):
    i = int(round(t0 * SR))
    j0, i0 = max(0, -i), max(0, i)
    if i0 >= len(buf) or j0 >= len(sig): return
    seg = sig[j0:j0 + len(buf) - i0]
    buf[i0:i0 + len(seg)] += seg * gain


def lp(x, fc):
    """Pasa bajos de un polo con frecuencia de corte variable (fc: arreglo por muestra)."""
    a = (1 - np.exp(-2 * np.pi * fc / SR)).tolist(); xs = x.tolist(); out = [0.0] * len(xs); acc = 0.0
    for i in range(len(xs)):
        acc += a[i] * (xs[i] - acc); out[i] = acc
    return np.array(out)


# ---------- Instrumentos ----------
def rhodes(f, dur):
    n = int(dur * SR); t = tt(n)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 5) + 0.12 * np.sin(2 * np.pi * 4.01 * f * t) * np.exp(-t * 10)
    s *= (1 - np.exp(-t * 90)) * np.exp(-t * 1.7) * (1 + 0.08 * np.sin(2 * np.pi * 5 * t))
    return edges(s * 0.5, 1, 40)


def pad(f, dur):
    n = int(dur * SR); t = tt(n)
    s = sum(np.sin(2 * np.pi * f * d * t + p) for d, p in ((1.0, 0), (1.004, 1.3), (0.996, 2.1))) / 3
    s += 0.25 * np.sin(2 * np.pi * 2 * f * t)
    a, r = int(0.28 * SR), int(0.45 * SR)
    e = np.ones(n); e[:a] = np.linspace(0, 1, a); e[-r:] *= np.linspace(1, 0, r)
    return s * e * (1 + 0.05 * np.sin(2 * np.pi * 0.35 * t))


def pluck(f, dur=0.42):
    n = int(dur * SR); t = tt(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 8) + 0.4 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 14) + 0.18 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 22)
    return edges(s, 2, 25)


def bass(f, dur):
    n = int(dur * SR); t = tt(n)
    s = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6)
    return edges(s * np.exp(-t * 2.6), 4, 40)


def kick():
    n = int(0.22 * SR); t = tt(n)
    f = 48 + 82 * np.exp(-t * 36)
    return edges(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 17), 1, 20)


def hat(rng, closed=True):
    n = int((0.05 if closed else 0.16) * SR)
    x = rng.standard_normal(n); x = np.diff(x, prepend=0)
    return edges(x * np.exp(-tt(n) * (75 if closed else 20)) * 0.5, 0, 5)


# ---------- Efectos ----------
def bell(f, dur=0.8, k=5.0):
    n = int(dur * SR); t = tt(n)
    s = np.sin(2 * np.pi * f * t) + 0.40 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * k * 0.8) + 0.22 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * k * 1.6)
    return edges(s * np.exp(-t * k) * 0.6, 2, 25)


def sfx(kind, ev, key, rng):
    n_ = ev.get('n', 0); dur = ev.get('dur', 0.0)
    if kind == 'pop':
        f = mtof(pent(key, n_ + 2, 1)); n = int(0.16 * SR); t = tt(n)
        s = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.5 * np.exp(-t * 40))) / SR) * np.exp(-t * 26)
        return edges(s * 0.9, 1, 15)
    if kind == 'notif':
        f = mtof(pent(key, 5 + (n_ % 5), 1))
        out = np.zeros(int(0.7 * SR)); place(out, bell(f, 0.6, 9), 0, 0.7); place(out, bell(f * 1.5, 0.6, 9), 0.09, 0.55)
        return out
    if kind == 'msg_in':
        f = mtof(pent(key, 2, 0)); n = int(0.17 * SR); t = tt(n)
        s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 24)
        return edges(s * 0.8, 2, 20)
    if kind == 'msg_out':
        out = np.zeros(int(0.5 * SR))
        place(out, pluck(mtof(pent(key, 5, 0)), 0.3), 0, 0.8); place(out, pluck(mtof(pent(key, 7, 0)), 0.34), 0.07, 0.85)
        return out
    if kind == 'typing':
        out = np.zeros(int((dur + 0.1) * SR)); t0 = 0.0
        while t0 < dur:
            n = int(0.012 * SR); x = np.diff(rng.standard_normal(n), prepend=0) * np.exp(-tt(n) * 380)
            place(out, x, t0, 0.5 * rng.uniform(0.5, 1.0)); t0 += rng.uniform(0.07, 0.14)
        return out
    if kind == 'check':
        out = np.zeros(int(0.9 * SR))
        place(out, bell(mtof(pent(key, 6, 1)), 0.5, 7), 0, 0.7); place(out, bell(mtof(pent(key, 9, 1)), 0.7, 6), 0.1, 0.7)
        return out
    if kind in ('whoosh', 'swoop'):
        d = 0.8 if kind == 'swoop' else 0.45; n = int(d * SR); u = np.linspace(0, 1, n)
        fc = 350 * (4500 / 350) ** u; x = rng.standard_normal(n)
        y = lp(x, fc) - lp(x, fc / 6); y /= (np.abs(y).max() + 1e-9)
        y *= np.sin(np.pi * u ** 0.8) ** 2
        if kind == 'swoop':
            y = y * 0.8 + 0.22 * np.sin(2 * np.pi * np.cumsum(220 * (1200 / 220) ** u) / SR) * np.sin(np.pi * u) ** 2
        return edges(y * 0.7, 3, 30)
    if kind == 'thud':
        n = int(0.4 * SR); t = tt(n)
        f = 52 + 70 * np.exp(-t * 22)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)
        s[:int(0.1 * SR)] += 0.35 * np.sin(2 * np.pi * 185 * t[:int(0.1 * SR)]) * np.exp(-t[:int(0.1 * SR)] * 40)
        return edges(s * 0.95, 1, 30)
    if kind == 'tick':
        out = np.zeros(int((dur + 0.1) * SR)); t0 = 0.0; k = 0
        while t0 < dur:
            f = 1900 if k % 2 == 0 else 1450; n = int(0.025 * SR)
            place(out, np.sin(2 * np.pi * f * tt(n)) * np.exp(-tt(n) * 130), t0, 0.38); t0 += 0.5; k += 1
        return out
    if kind == 'count':
        out = np.zeros(int((dur + 0.2) * SR)); t0 = 0.0; k = 0
        while t0 < dur:
            u = t0 / dur; f = mtof(pent(key, 3 + int(u * 9), 1)); n = int(0.05 * SR)
            place(out, np.sin(2 * np.pi * f * tt(n)) * np.exp(-tt(n) * 70), t0, 0.32)
            t0 += 0.11 - 0.085 * u; k += 1
        return out
    if kind == 'ding':
        out = np.zeros(int(1.4 * SR)); place(out, bell(mtof(pent(key, 5, 2)), 1.3, 3.4), 0, 0.75)
        return out
    if kind == 'tada':
        out = np.zeros(int(2.2 * SR))
        for i, semi in enumerate((0, 4, 7, 12, 16)):
            place(out, bell(mtof(key + 12 + semi), 1.5, 3.2), i * 0.065, 0.55)
        for semi in (0, 4, 7):
            place(out, pad(mtof(key + semi), 1.8), 0.2, 0.16)
        n = int(0.5 * SR); x = np.diff(rng.standard_normal(n), prepend=0) * np.exp(-tt(n) * 7)
        place(out, x, 0.3, 0.07)
        return out
    if kind == 'wah':
        out = np.zeros(int(1.0 * SR))
        for i, (semi, d) in enumerate(((-1, 0.32), (-4, 0.55))):
            n = int(d * SR); t = tt(n); f = mtof(key + semi) * (1 - 0.04 * t / d)
            ph = 2 * np.pi * np.cumsum(f) / SR
            s = sum(np.sin(ph * h) / h for h in (1, 3, 5)) * (1 + 0.1 * np.sin(2 * np.pi * 6 * t))
            s *= np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.5
            place(out, edges(s * 0.3, 8, 40), i * 0.36, 1.0)
        return out
    if kind == 'ghost':
        n = int(0.95 * SR); t = tt(n); u = t / 0.95
        f = (700 - 350 * u) * (1 + 0.025 * np.sin(2 * np.pi * 6 * t))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.5
        return edges(s * 0.4, 10, 60)
    if kind == 'sparkle':
        out = np.zeros(int(1.2 * SR))
        for i in range(6):
            place(out, bell(mtof(pent(key, 6 + int(rng.integers(0, 6)), 2)), 0.5, 8), i * 0.045, 0.4)
        return out
    return np.zeros(1)


GAIN = {'pop': 0.55, 'notif': 0.5, 'msg_in': 0.5, 'msg_out': 0.55, 'typing': 0.7, 'check': 0.55, 'whoosh': 0.38, 'swoop': 0.45,
        'thud': 0.6, 'tick': 0.8, 'count': 0.7, 'ding': 0.6, 'tada': 0.75, 'wah': 0.7, 'ghost': 0.6, 'sparkle': 0.5}


# ---------- Música ----------
PROG = {
    'bright': [(-24, [0, 4, 7]), (-17, [-5, -1, 2]), (-15, [-3, 0, 4]), (-19, [-7, -3, 0])],           # I V vi IV
    'lofi':   [(-24, [0, 4, 7, 11]), (-15, [-3, 0, 4, 7]), (-22, [2, 5, 9, 12]), (-17, [-5, -1, 2, 5])],  # Imaj7 vi7 ii7 V7
    'minor':  [(-15, [-3, 0, 4]), (-19, [-7, -3, 0]), (-22, [-10, -7, -3]), (-20, [-8, -4, -1])],         # Am F Dm E
    'pulse':  [(-24, [0, 4, 7, 11]), (-15, [-3, 0, 4, 7])],
}
MODOS = {
    'suave':     dict(bpm=78,  prog='lofi',   rhodes=0.34, pad=0.05, pluck=0.0,  bass=0.30, kick=0.20, hat=0.07, swing=True),
    'alegre':    dict(bpm=112, prog='bright', rhodes=0.0,  pad=0.10, pluck=0.22, bass=0.34, kick=0.30, hat=0.10, arp=8),
    'tenso':     dict(bpm=84,  prog='minor',  rhodes=0.0,  pad=0.18, pluck=0.07, bass=0.30, kick=0.0,  hat=0.05, arp=2, hat16=True),
    'brillante': dict(bpm=108, prog='bright', rhodes=0.0,  pad=0.12, pluck=0.22, bass=0.36, kick=0.36, hat=0.11, arp=16),
    'pulso':     dict(bpm=100, prog='pulse',  rhodes=0.0,  pad=0.08, pluck=0.20, bass=0.28, kick=0.22, hat=0.0,  arp=8),
    'cierre':    dict(bpm=112, prog='bright', rhodes=0.0,  pad=0.12, pluck=0.20, bass=0.30, kick=0.26, hat=0.09, arp=8),
}


def music_section(modo, dur, key, rng):
    m = MODOS[modo]; n = int((dur + 0.4) * SR); buf = np.zeros(n)
    beat = 60 / m['bpm']; bar = 4 * beat; prog = PROG[m['prog']]
    kk = kick(); hc = hat(rng, True)
    nbars = int(dur / bar) + 2
    for b in range(nbars):
        t0 = b * bar; broot, chord = prog[b % len(prog)]
        if t0 > dur + 0.2: break
        if m['pad']:
            for semi in chord: place(buf, pad(mtof(key + semi - 12), bar + 0.35), t0, m['pad'])
        if m['rhodes']:
            for i, semi in enumerate(chord):
                place(buf, rhodes(mtof(key + semi), 2.6 * beat), t0 + i * 0.012, m['rhodes'])
            for i, semi in enumerate(chord[1:]):
                place(buf, rhodes(mtof(key + semi), 1.0 * beat), t0 + 2.5 * beat + i * 0.012, m['rhodes'] * 0.5)
        if m['bass']:
            place(buf, bass(mtof(key + broot), 1.6 * beat), t0, m['bass'])
            place(buf, bass(mtof(key + broot), 1.2 * beat), t0 + 2 * beat, m['bass'] * 0.8)
        if m['kick']:
            for q in (range(4) if m['bpm'] >= 100 else (0, 2)): place(buf, kk, t0 + q * beat, m['kick'])
        if m['hat']:
            for q in range(8):
                off = (q % 2) * (0.12 * beat if m.get('swing') else 0)
                if m['bpm'] >= 100 and q % 2 == 0: continue            # a tempo rápido, solo contratiempos
                place(buf, hc, t0 + q * beat / 2 + off, m['hat'] * (0.6 + 0.4 * rng.random()))
        if m.get('hat16'):
            for q in range(16): place(buf, hc, t0 + q * beat / 4, m['hat'] * (0.5 + 0.5 * rng.random()))
        if m['pluck'] and m.get('arp'):
            steps = m['arp']; tones = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24]
            if steps == 2:                                              # tenso: una nota cada 2 tiempos
                for q in (1, 3): place(buf, pluck(mtof(key + chord[2] + 12), 0.9), t0 + q * 2 * beat * 0.5 * 2, m['pluck'])
            else:
                seq = [0, 1, 2, 3, 2, 1]
                for s_ in range(steps):
                    semi = tones[seq[s_ % len(seq)]]
                    place(buf, pluck(mtof(key + semi)), t0 + s_ * bar / steps, m['pluck'] * (1.0 if s_ % 4 == 0 else 0.75))
    out = buf[:n]
    a, r = int(0.12 * SR), int(0.35 * SR)
    out[:a] *= np.linspace(0, 1, a); out[-r:] *= np.linspace(1, 0, r)
    return out


def make_music(secciones, dur, key, rng):
    n = int(dur * SR); out = np.zeros(n)
    sec = sorted(secciones or [{'t': 0, 'modo': 'alegre'}], key=lambda s: s['t'])
    for i, s in enumerate(sec):
        t0 = s['t']; t1 = sec[i + 1]['t'] if i + 1 < len(sec) else dur
        place(out, music_section(s['modo'], t1 - t0, key, rng), t0 - (0.05 if i else 0), 1.0)
    out *= MUSIC_PEAK / (np.abs(out).max() + 1e-9)
    f, r = int(0.2 * SR), int(0.9 * SR)
    out[:f] *= np.linspace(0, 1, f); out[-r:] *= np.linspace(1, 0, r)
    return out


def sintetizar(spec, slug):
    seed = seed_of(slug); key = KEYS[seed % len(KEYS)]; rng = np.random.default_rng(seed)
    dur = spec['duracion'] + 0.1; n = int(dur * SR)
    mix = make_music(spec.get('secciones'), dur, key, rng)
    fx = np.zeros(n)
    for ev in spec['eventos']:
        sig = sfx(ev['s'], ev, key, rng)
        place(fx, sig, ev['t'], GAIN.get(ev['s'], 0.5) * ev.get('vol', 1.0))
    mix = mix + fx
    peak = np.abs(mix).max()
    if peak > 0.95: mix *= 0.95 / peak
    return mix


def escribir_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())


def run(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True)


def medir(mp4):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', str(mp4), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rfind('Summary:'):]
    lufs = re.search(r'I:\s+(-?[\d.]+) LUFS', tail); peak = re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail)
    return (float(lufs.group(1)) if lufs else None, float(peak.group(1)) if peak else None)


def procesar(dir_, slug):
    spec = json.loads((dir_ / 'sonidos.json').read_text())
    wav = dir_ / 'audio.wav'; escribir_wav(wav, sintetizar(spec, slug))
    run('ffmpeg', '-y', '-loglevel', 'error', '-i', str(dir_ / 'reel.mp4'), '-i', str(wav), '-map', '0:v', '-map', '1:a',
        '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart',
        '-shortest', str(dir_ / 'final.mp4'))
    wav.unlink()
    return medir(dir_ / 'final.mp4')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    solo = None
    if '--solo' in sys.argv: solo = sys.argv[sys.argv.index('--solo') + 1].split(',')
    base = Path(args[0]).resolve()
    if (base / 'guiones.json').exists():
        reels = json.loads((base / 'guiones.json').read_text())['reels']
        carpetas = [(base / f"{r['id']}-{r['slug']}", r['slug']) for r in reels if not solo or r['id'] in solo]
    else:
        carpetas = [(base, base.name)]
    print(f'{"reel":28} {"LUFS":>7} {"pico dB":>8}')
    for d, slug in carpetas:
        lufs, peak = procesar(d, slug)
        print(f'{d.name:28} {lufs:7.1f} {peak:8.1f}')
