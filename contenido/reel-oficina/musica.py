"""Música de acompañamiento para el reel + mezcla con la voz. Uso: python3 musica.py salida [voz.wav]
Lee salida/sonidos.json y salida/reel.mp4 -> salida/final.mp4.
Registro medio (se oye en parlante de celular), sin notas agudas ni chillonas. Sigue las escenas:
intro liviana, áreas con ritmo, "Tú diriges" en calma, cierre completo. Con voz, la música baja sola cuando se habla."""
import json, sys, subprocess, wave, numpy as np
d = sys.argv[1]; voz = sys.argv[2] if len(sys.argv) > 2 else None
S = json.load(open(f'{d}/sonidos.json')); SR = 44100; dur = S['duracion']; n = int(dur * SR); t = np.arange(n) / SR
bpm = 96; beat = 60 / bpm; bar = beat * 4
def filt(x, fc, tipo='low'):               # filtro suave de 12 dB/octava hecho con FFT (sin dependencias)
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9
    lo = lambda c: 1 / np.sqrt(1 + (f / c) ** 4); hi = lambda c: 1 / np.sqrt(1 + (c / f) ** 4)
    g = lo(fc) if tipo == 'low' else hi(fc) if tipo == 'high' else hi(fc[0]) * lo(fc[1])
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def nivel(k): return {'intro': 0.55, 'dir': 0.45, 'cta': 1.0}.get(k, 0.9)   # energía por escena
esc = S['escenas']
def energia(tt):
    k = 'intro'
    for e in esc:
        if tt >= e['t']: k = e['k']
    return k, nivel(k)
# Fmaj7 - G6 - Am7 - Cmaj7: optimista, registro medio
ACORDES = [[87.31, 261.63, 329.63, 349.23, 440.0], [98.0, 293.66, 329.63, 392.0, 493.88], [110.0, 261.63, 329.63, 392.0, 440.0], [130.81, 246.94, 329.63, 392.0, 523.25]]
MEL = [523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0]              # motivo sencillo, tope en Mi5
def add(buf, j0, x):
    m = min(len(x), n - j0)
    if j0 >= 0 and m > 0: buf[j0:j0 + m] += x[:m]
arm = np.zeros(n); perc = np.zeros(n)
for b in range(int(dur / bar) + 1):
    i0 = int(b * bar * SR)
    if i0 >= n: break
    k, en = energia(b * bar + 0.3); ch = ACORDES[b % 4]; calma = k in ('intro', 'dir')
    tt = np.arange(int((bar + 0.5) * SR)) / SR
    env = np.minimum(1, tt / 0.35) * np.minimum(1, (tt[-1] - tt) / 0.5 + 1e-3)
    pad = sum(np.sin(2 * np.pi * f * tt + i) + 0.3 * np.sin(2 * np.pi * 2 * f * tt + i) for i, f in enumerate(ch[1:]))
    add(arm, i0, 0.06 * pad * env)
    for s8 in range(8):                                                       # bajo con rebote
        if calma and s8 % 4: continue
        if not calma and s8 in (1, 4, 6): continue
        u = np.arange(int(0.42 * SR)) / SR; f = ch[0] * (2 if s8 in (3, 7) else 1)
        add(arm, i0 + int(s8 * beat / 2 * SR), 0.30 * (np.sin(2 * np.pi * f * u) + 0.45 * np.sin(2 * np.pi * 2 * f * u) + 0.2 * np.sin(2 * np.pi * 3 * f * u)) * np.exp(-u * 5) * np.minimum(1, u / 0.006))
    for s8 in range(8):                                                       # acordes rítmicos tipo teclado
        if calma and s8 not in (0, 3, 6): continue
        if not calma and s8 in (2, 5): continue
        u = np.arange(int(0.5 * SR)) / SR
        st = sum(np.sin(2 * np.pi * f * u + 1.2 * np.sin(2 * np.pi * f * u) * np.exp(-u * 9)) for f in ch[1:4])
        add(arm, i0 + int(s8 * beat / 2 * SR), 0.085 * en * st * np.exp(-u * 7) * np.minimum(1, u / 0.005))
    if not calma or k == 'intro':                                            # motivo de marimba suave
        for s8 in (0, 2, 3, 5, 6) if not calma else (0, 4):
            f = MEL[(b * 3 + s8) % 8]; u = np.arange(int(0.6 * SR)) / SR
            add(arm, i0 + int(s8 * beat / 2 * SR), 0.10 * en * (np.sin(2 * np.pi * f * u) + 0.25 * np.sin(2 * np.pi * 3 * f * u) * np.exp(-u * 25)) * np.exp(-u * 8) * np.minimum(1, u / 0.004))
    if k != 'dir' and not (k == 'intro' and b < 1):                           # batería blanda
        rs = np.random.RandomState(b)
        for q in range(4):
            j = i0 + int(q * beat * SR); u = np.arange(int(0.22 * SR)) / SR
            if q in (0, 2) or (q == 3 and b % 2): add(perc, j + (int(beat / 2 * SR) if q == 3 else 0), 0.55 * np.sin(2 * np.pi * (52 * u + 3.2 * (1 - np.exp(-u * 38)))) * np.exp(-u * 13))
            if q in (1, 3) and k != 'intro': add(perc, j, 0.20 * filt(rs.randn(len(u)), [500, 3200], 'band') * np.exp(-u * 20) + 0.16 * np.sin(2 * np.pi * 190 * u) * np.exp(-u * 30))
        for s8 in range(8):                                                   # shaker apagado
            u = np.arange(int(0.07 * SR)) / SR
            add(perc, i0 + int(s8 * beat / 2 * SR), (0.055 if s8 % 2 else 0.03) * en * filt(rs.randn(len(u)), [2200, 5200], 'band') * np.exp(-u * 60))
mix = filt(arm, 3600) + filt(perc, 5500)
mix = filt(mix, 70, 'high')
rs = np.random.RandomState(7)
for e in esc[1:]:                                                             # cambio de escena: soplo que sube
    u = np.arange(int(0.4 * SR)) / SR
    add(mix, int((e['t'] - 0.3) * SR), 0.22 * filt(rs.randn(len(u)), [400, 2400], 'band') * (u / u[-1]) ** 2)
mix *= np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 1.8)
mix = np.tanh(mix / np.abs(mix).max() * 1.6) / np.tanh(1.6) * 0.8
w = wave.open(f'{d}/musica.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
if voz:   # la voz manda: la música baja cuando se habla y sube en las pausas
    fc = ['-i', voz, '-filter_complex', '[2:a]apad,asplit=2[v1][v2];[1:a]volume=0.6[m];[m][v1]sidechaincompress=threshold=0.03:ratio=2.5:attack=20:release=420:makeup=1[md];[md][v2]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5[a]']
else: fc = ['-filter_complex', '[1:a]loudnorm=I=-18:TP=-2[a]']
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{d}/reel.mp4', '-i', f'{d}/musica.wav', *fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', f'{d}/final.mp4'], check=True)
print('listo', f'{d}/final.mp4')
