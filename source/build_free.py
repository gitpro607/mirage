import json, os, shutil, subprocess
root = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(root, 'src'); out = os.path.dirname(root)  # the repo root (GitHub Pages serves it)
r = lambda f: open(os.path.join(src, f), encoding='utf-8').read()
faces = json.load(open(os.path.join(root, 'img', 'faces.json')))
flowers = json.load(open(os.path.join(root, 'img', 'flowers.json')))
assign = json.load(open(os.path.join(src, 'assign.json')))
assets_js = "FACES = %s;\nFLOWERS = %s;\n" % (json.dumps(faces, ensure_ascii=False), json.dumps([{'id':f['id'],'desc':f.get('desc','')} for f in flowers], ensure_ascii=False))
assets_js += "(function(){ const A = %s; PERSONAS.forEach(p=>{ if(A[p.id]) p.face = A[p.id]; }); const used = new Set(Object.values(A)); const OLD = new Set(['f04','f26','f31','f33','f36','f39','f40','f18','f30','f11','f12','f19','f32']); STRANGER_FACES = FACES.map(f=>f.id).filter(id=>!used.has(id) && !OLD.has(id)); })();\n" % json.dumps(assign)
js = r('data.js') + '\n' + r('scenes.js') + '\n' + r('core.js') + '\n' + assets_js + r('views1.js') + '\n' + r('views2.js') + '\n' + r('views3.js').replace("window.addEventListener('DOMContentLoaded', boot);", "") + '\n' + r('free.js') + "\nwindow.addEventListener('DOMContentLoaded', boot);\nif('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(()=>{}));\n"
for a, b in [("'Claude is looking at it…'","'The AI is looking at it…'"),("'Claude picks who'","'The AI picks who'"),
             ("'Add realistic AI photos. Claude looks at each one, picks who posts it and writes the caption. When they have all been shown, they come back, but never within 50 minutes.'","'Add your own photos. The AI looks at each one, picks who posts it and writes the caption. When they have all been shown, they come back, but never within 50 minutes.'"),
             ("' · Claude looks at '","' · The AI looks at '"),("'Only the owner of this app can add photos.'","'Photos can\\'t be added here.'")]:
    assert a in js, a; js = js.replace(a, b)
js = js.replace('</script', '<\\/script')
head = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Mirage</title>
<meta name="description" content="A social app where everyone is AI, except you.">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0b0a0e" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600;700&family=Monoton&family=Pacifico&family=Yellowtail&display=swap">
<style>
:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
body{margin:0}img{max-width:100%}[hidden]{display:none!important}
''' + r('style.css') + '''
</style></head><body>
<div id="app"></div>
<div id="toasts" class="toasts" aria-live="polite"></div>
<script>
'''
html = head + js + '\n</script>\n</body></html>\n'
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
for d in ['a', 's']:
    dst = os.path.join(out, 'img', d); os.makedirs(dst, exist_ok=True)
    sd = os.path.join(root, 'img', d)
    if os.path.isdir(sd):
        for f in os.listdir(sd): shutil.copy(os.path.join(sd, f), dst)
json.dump({"name":"Mirage","short_name":"Mirage","description":"A social app where everyone is AI, except you.","start_url":"./","scope":"./","display":"standalone","orientation":"portrait","background_color":"#ffffff","theme_color":"#ffffff",
           "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]}, open(os.path.join(out,'manifest.webmanifest'),'w'), indent=1)
open(os.path.join(out,'sw.js'),'w').write('''const C = 'mirage-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './icon-192.png']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' || u.pathname.endsWith('/index.html')) { e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html'))); return; }
  e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })));
});
''')
os.makedirs(os.path.join(out,'worker'), exist_ok=True)
open(os.path.join(out,'.nojekyll'),'w').write('')
print('built', len(html)//1024, 'KB ->', out)
