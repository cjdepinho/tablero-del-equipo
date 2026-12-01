#!/usr/bin/env python3
"""Genera index.html = HTML original del artefacto + capa de datos (tools/shim.js).
Entradas: original/Tablero_del_equipo.html, data/tablero_equipo_*.json, config/supabase.json, vendor/supabase.js"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
orig = (root/'original/Tablero_del_equipo.html').read_text(encoding='utf-8')
data = json.loads(sorted((root/'data').glob('tablero_equipo_*.json'))[-1].read_text(encoding='utf-8'))
cfg = json.loads((root/'config/supabase.json').read_text(encoding='utf-8'))
EXCLUIR = {'mx4wb141pq0fe'}  # nota de prueba del 1-dic-2026
notes = {k:v for k,v in data['notes'].items() if k not in EXCLUIR}
acts = {k:v for k,v in data['acts'].items() if v.get('noteId') not in EXCLUIR}
seed = {'corte': data['corte'], 'config': data['config']['equipo'], 'notes': notes, 'acts': acts}
esc = lambda s: s.replace('</', '<\\/')
parts = ['<script type="application/json" id="sbcfg">'+json.dumps(cfg)+'</script>\n',
         '<script type="application/json" id="seed">'+esc(json.dumps(seed, ensure_ascii=False))+'</script>\n']
if cfg.get('url'):
    parts.append('<script>'+esc((root/'vendor/supabase.js').read_text(encoding='utf-8'))+'</script>\n')
parts.append('<script>\n'+(root/'tools/shim.js').read_text(encoding='utf-8')+'</script>\n')
marker = '<script>\n{\nconst $=s=>'
assert orig.count(marker)==1
html = orig.replace(marker, ''.join(parts)+marker)
# Evidencias: el enlace usa Storage en lugar de /_blob/
old = '''href="/_blob/${encodeURIComponent(o.evId)}"'''
assert html.count(old)==1
html = html.replace(old, '''href="${esc(window.__blobUrl?window.__blobUrl(o.evId):'#')}"''')
css=(root/'tools/mascara.css').read_text(encoding='utf-8'); js=(root/'tools/mascara.js').read_text(encoding='utf-8')
assert html.count('</head>')==1 and html.count('</body>')==1
html=html.replace('</head>','<style id="mascara">\n'+css+'</style>\n</head>').replace('</body>','<script>\n'+js+'</script>\n</body>')
(root/'index.html').write_text(html, encoding='utf-8')
print('notas',len(notes),'actividades',len(acts),'bytes',len(html.encode()),'supabase','sí' if cfg.get('url') else 'no (modo local)')
