#!/usr/bin/env python3
"""Genera version.json y sincroniza index.html, sin dependencias externas.
Ejecutar después de editar los archivos y antes de subir el paquete completo.
"""
from pathlib import Path
import argparse
import hashlib
import json
import re

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Validar la publicación sin escribir archivos')
args=parser.parse_args()

ROOT=Path(__file__).resolve().parent
index=ROOT/'index.html'
html=index.read_text(encoding='utf-8')
normalized=re.sub(r'data-version="[^"]+"','data-version="BUILD"',html)
normalized=re.sub(r'\?v=[A-Za-z0-9._-]+','?v=BUILD',normalized)
assets={}
for path in sorted(ROOT.rglob('*')):
    relative=path.relative_to(ROOT).as_posix()
    if not path.is_file() or relative.startswith(('.', 'tests/', 'tools/')):continue
    if relative in ('servidor/src/copa-motor.mjs','servidor/src/copa-partida.mjs','servidor/src/copa-mates.mjs','servidor/src/pinata-motor.mjs'):
        assets[relative]=hashlib.sha256(path.read_bytes()).hexdigest()[:20]
        continue
    if '/' in relative and not relative.startswith('assets/'):continue
    if relative in ('index.html','maquinita.html','version.json','preparar_version.py'):continue
    if path.suffix.lower() not in ('.js','.css','.png','.jpg','.webp','.svg','.mp3','.ogg','.wav','.m4a','.html','.bin','.mp4','.vtt','.ttf'):continue
    assets[relative]=hashlib.sha256(path.read_bytes()).hexdigest()[:20]
cabinet=ROOT/'maquinita.html'
cabinet_html=re.sub(r'(?:pase-invitado\.(?:js|css)|maquinita\.css|maquinita\.js|lector-maquinita\.js|assets/escuela-intro\.png)\?v=[A-Za-z0-9._-]+',
    lambda m: m.group().split('?')[0]+'?v='+assets[m.group().split('?')[0]],cabinet.read_text(encoding='utf-8'))
assets[cabinet.name]=hashlib.sha256(cabinet_html.encode()).hexdigest()[:20]
source=json.dumps(assets,sort_keys=True)+normalized
version='v26-'+hashlib.sha256(source.encode()).hexdigest()[:16]
html=re.sub(r'data-version="[^"]+"','data-version="'+version+'"',html)
html=re.sub(r'\?v=[A-Za-z0-9._-]+','?v='+version,html)
# La primera petición de cada estilo coincide con la que resuelve bootstrap.
html=re.sub(r'href="([a-z0-9-]+\.css)\?v=[A-Za-z0-9._-]+"',
    lambda m: 'href="'+m[1]+'?v='+assets[m[1]]+'"',html)
manifest=ROOT/'version.json'
data=json.dumps({'version':version,'assets':assets},ensure_ascii=False,indent=2)+'\n'
if args.check:
    if cabinet_html!=cabinet.read_text(encoding="utf-8") or html!=index.read_text(encoding='utf-8') or not manifest.is_file() or manifest.read_text(encoding='utf-8')!=data:
        raise SystemExit('Faltan cambios en la publicación. Ejecuta python3 preparar_version.py y revisa el resultado.')
    print('Publicación verificada',version,'·',len(assets),'recursos.')
else:
    cabinet.write_text(cabinet_html,encoding='utf-8',newline='\n')
    index.write_text(html,encoding='utf-8',newline='\n')
    manifest.write_text(data,encoding='utf-8',newline='\n')
    print('Versión preparada',version,'·',len(assets),'recursos. No se modificaron guardados.')
