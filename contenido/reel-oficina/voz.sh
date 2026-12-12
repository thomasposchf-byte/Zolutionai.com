#!/bin/sh
# Limpia una grabación de voz: quita ruido de fondo, realza la voz y nivela. Uso: sh voz.sh entrada.m4a salida/voz.wav [segundos a recortar al inicio]
ffmpeg -y -loglevel error -ss "${3:-0}" -i "$1" -af "highpass=f=90,lowpass=f=12000,afftdn=nr=24:nf=-42:tn=1,agate=threshold=0.012:ratio=3:attack=8:release=220:range=0.12,equalizer=f=250:t=q:w=1.2:g=-2,equalizer=f=3500:t=q:w=1.2:g=3,deesser,acompressor=threshold=-21dB:ratio=3:attack=8:release=160:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=7" -ar 44100 -ac 1 "$2"
