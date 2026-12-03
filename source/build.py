import json, os, re
root = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(root, 'src')
r = lambda f: open(os.path.join(src, f), encoding='utf-8').read()
faces = flowers = []
fj = os.path.join(root, 'img', 'faces.json'); flj = os.path.join(root, 'img', 'flowers.json')
if os.path.exists(fj): faces = json.load(open(fj))
if os.path.exists(flj): flowers = json.load(open(flj))
assign = {}
af = os.path.join(src, 'assign.json')
if os.path.exists(af): assign = json.load(open(af))
assets_js = "FACES = %s;\nFLOWERS = %s;\n" % (json.dumps(faces, ensure_ascii=False), json.dumps([{'id':f['id'],'desc':f.get('desc','')} for f in flowers], ensure_ascii=False))
assets_js += "(function(){ const A = %s; PERSONAS.forEach(p=>{ if(A[p.id]) p.face = A[p.id]; }); const used = new Set(Object.values(A)); const OLD = new Set(['f04','f26','f31','f33','f36','f39','f40','f18','f30']); STRANGER_FACES = FACES.map(f=>f.id).filter(id=>!used.has(id) && !OLD.has(id)); })();\n" % json.dumps(assign)
head = '''<title>Mirage</title>
<link rel="artifact-thumbnail" href="thumb.jpg">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="A social app where everyone is AI, except you.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600;700&family=Monoton&family=Pacifico&family=Yellowtail&display=swap">
<style>
''' + r('style.css') + '''
</style>
<div id="app"></div>
<div id="toasts" class="toasts" aria-live="polite"></div>
<script>
'''
js = r('data.js') + '\n' + r('scenes.js') + '\n' + r('core.js') + '\n' + assets_js + r('views1.js') + '\n' + r('views2.js') + '\n' + r('views3.js')
js = js.replace('</script', '<\\/script')
out = head + js + '\n</script>\n'
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(out)
open('/tmp/claude-0/-home-user/1984141f-539d-5ab5-9789-a3c567443c98/scratchpad/t/test.html', 'w', encoding='utf-8').write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>'+out+'</body></html>')
print('built', len(out)//1024, 'KB; faces', len(faces), 'flowers', len(flowers), 'assigned', len(assign))
