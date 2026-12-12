"""Música suave y grave para el reel (sin notas agudas) + efectos suaves. Uso: python3 musica.py salida [voz.wav]
Lee salida/sonidos.json y salida/reel.mp4 -> salida/final.mp4. Si se entrega una voz, la música baja de volumen."""
import json, sys, subprocess, wave, numpy as np
d = sys.argv[1]; voz = sys.argv[2] if len(sys.argv) > 2 else None
S = json.load(open(f'{d}/sonidos.json')); SR = 44100; dur = S['duracion']; n = int(dur * SR); t = np.arange(n) / SR
bpm = 84; beat = 60 / bpm; bar = beat * 4
def lp(x, fc):                       # filtro pasa bajos simple (dos pasadas)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    for _ in range(2):
        y = np.empty_like(x); acc = 0.0
        for i in range(0, len(x), 4096):
            seg = x[i:i + 4096]; o = np.empty_like(seg)
            for j in range(len(seg)): acc += a * (seg[j] - acc); o[j] = acc
            y[i:i + 4096] = o
        x = y
    return x
# Fmaj7 - Am7 - Dm7 - Cmaj7, todo bajo 400 Hz
ACORDES = [[87.31, 174.61, 220.0, 261.63, 329.63], [110.0, 164.81, 196.0, 261.63, 329.63], [73.42, 146.83, 174.61, 220.0, 261.63], [65.41, 130.81, 164.81, 196.0, 246.94]]
mix = np.zeros(n)
for b in range(int(dur / bar) + 1):
    i0 = int(b * bar * SR); i1 = min(n, int((b + 1) * bar * SR) + int(0.4 * SR))
    if i0 >= n: break
    tt = np.arange(i1 - i0) / SR; L = len(tt); ch = ACORDES[b % 4]
    env = np.minimum(1, tt / 0.5) * np.minimum(1, (tt[-1] - tt) / 0.5 + 0.001)
    pad = sum(np.sin(2 * np.pi * f * tt + k) + 0.25 * np.sin(2 * np.pi * f * 2 * tt) * np.exp(-tt * 1.2) for k, f in enumerate(ch[1:]))
    mix[i0:i1] += 0.075 * pad * env * (1 + 0.08 * np.sin(2 * np.pi * 0.35 * tt))
    mix[i0:i1] += 0.20 * np.sin(2 * np.pi * ch[0] * tt) * env             # bajo
    for k in range(8):                                                  # piano eléctrico suave, notas medias
        j0 = i0 + int(k * beat / 2 * SR)
        if j0 >= n or (b * 8 + k) % 3 == 1: continue
        f = ch[1 + (k * 2 + b) % 4]; m = min(n - j0, int(1.2 * SR)); u = np.arange(m) / SR
        mix[j0:j0 + m] += 0.055 * np.sin(2 * np.pi * f * u + 1.5 * np.sin(2 * np.pi * f * u) * np.exp(-u * 6)) * np.exp(-u * 3.2) * np.minimum(1, u / 0.008)
    for k in range(4):                                                  # bombo blando + escobilla
        j0 = i0 + int(k * beat * SR)
        if j0 >= n: continue
        m = min(n - j0, int(0.25 * SR)); u = np.arange(m) / SR
        if k % 2 == 0: mix[j0:j0 + m] += 0.22 * np.sin(2 * np.pi * (48 * u + 30 * (1 - np.exp(-u * 30)) / 30)) * np.exp(-u * 14)
        else: mix[j0:j0 + m] += 0.03 * np.random.RandomState(b * 4 + k).randn(m) * np.exp(-u * 26)
mix = lp(mix, 1400)                                                     # nada brillante
rs = np.random.RandomState(7)
for e in S['escenas'][1:]:                                              # cambio de escena: soplo grave + golpe blando
    j0 = int((e['t'] - 0.12) * SR); m = min(n - j0, int(0.45 * SR)); u = np.arange(m) / SR
    w = lp(rs.randn(m), 500) * np.sin(np.pi * u / u[-1]) ** 2
    mix[j0:j0 + m] += 0.5 * w + 0.10 * np.sin(2 * np.pi * 196 * u) * np.exp(-u * 12) * (u > 0.12)
mix *= np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 1.6)
mix = mix / np.abs(mix).max() * (0.16 if voz else 0.7)
w = wave.open(f'{d}/musica.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
if voz: fc = ['-i', voz, '-filter_complex', '[1:a][2:a]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5[a]']
else: fc = ['-filter_complex', '[1:a]loudnorm=I=-19:TP=-2[a]']
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{d}/reel.mp4', '-i', f'{d}/musica.wav', *fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', f'{d}/final.mp4'], check=True)
print('listo', f'{d}/final.mp4')
