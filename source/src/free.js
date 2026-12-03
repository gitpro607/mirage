// ───────────────────────── Mirage Free: own Cloudflare Worker + on-phone storage ─────────────────────────
// Loaded after the shared app code. Replaces the Claude runtime (sample, db, assets) with:
//  - the mirage-api Worker (Gemma 4 for text + vision, Flux for photos, Google News for web access)
//  - IndexedDB on the phone for profile, posts, chats and images
const API = (new URLSearchParams(location.search).get('api')) || 'https://mirage-api.dorota-claes.workers.dev';
const CFG = {
  get key(){ try{ return localStorage.getItem('mirage.key') || ''; }catch(e){ return ''; } },
  set key(v){ try{ localStorage.setItem('mirage.key', v); }catch(e){} },
};
(function(){ const m = location.hash.match(/k=([A-Za-z0-9]{12,80})/); if(m){ CFG.key = m[1]; try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){} } })();

// ── IndexedDB
const IDB = {
  p:null,
  open(){ return this.p ||= new Promise((res, rej)=>{ const r = indexedDB.open('mirage', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('blobs'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async req(store, mode, fn){ const db = await this.open(); return new Promise((res, rej)=>{ const t = db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  put(store, k, v){ return this.req(store, 'readwrite', s => s.put(v, k)); },
  del(store, k){ return this.req(store, 'readwrite', s => s.delete(k)); },
  clear(store){ return this.req(store, 'readwrite', s => s.clear()); },
  async all(store){ const db = await this.open(); return new Promise((res, rej)=>{ const out = {}; const t = db.transaction(store, 'readonly'); const c = t.objectStore(store).openCursor(); c.onsuccess = () => { const cur = c.result; if(cur){ out[cur.key] = cur.value; cur.continue(); } }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); },
};
const BLOBURL = {};
assetURL = function(id){ return BLOBURL[id] || ''; };

// ── Store → IndexedDB (falls back to localStorage, then memory)
const _storeLocalInit = Store.init;
Store.init = async function(){ try{ this.mem = await IDB.all('docs'); this.mode = 'idb'; }catch(e){ await _storeLocalInit.call(this); } };
Store.flush = async function(id){
  if(this.writing[id]){ this.dirty[id] = true; return; } const data = this.mem[id]; if(data === undefined) return; this.writing[id] = true;
  try{ if(this.mode === 'idb') await IDB.put('docs', id, JSON.parse(JSON.stringify(data))); else if(this.mode === 'local'){ localStorage.setItem('mirage.d.'+id, JSON.stringify(data)); this.saveIdx(); } }
  catch(e){ console.warn('save failed', id, e); UI.pill('Saving failed: your phone storage may be full.'); }
  this.writing[id] = false; if(this.dirty[id]){ this.dirty[id] = false; this.flush(id); } };
Store.del = async function(id){ delete this.mem[id]; clearTimeout(this.timers[id]); try{ if(this.mode === 'idb') await IDB.del('docs', id); else localStorage.removeItem('mirage.d.'+id); }catch(e){} };
Store.wipe = async function(){ try{ await IDB.clear('docs'); await IDB.clear('blobs'); }catch(e){} try{ Object.keys(localStorage).filter(k=>k.startsWith('mirage.')&&k!=='mirage.key').forEach(k=>localStorage.removeItem(k)); }catch(e){} this.mem = {}; };

// ── Images and videos → IndexedDB blobs
ImgStore.init = async function(){
  try{ const all = await IDB.all('blobs'); Object.entries(all).forEach(([k, b]) => { if(b instanceof Blob) BLOBURL[k] = URL.createObjectURL(b); }); }catch(e){ console.warn('blobs', e); }
  this.assets = {
    upload: async (blob) => { const r = await ImgStore.save(blob); return {id:r.b, url:BLOBURL[r.b], sizeBytes:blob.size, contentType:blob.type}; },
    delete: async (id) => { try{ await IDB.del('blobs', id); }catch(e){} if(BLOBURL[id]){ URL.revokeObjectURL(BLOBURL[id]); delete BLOBURL[id]; } return {deleted:true}; },
  }; };
ImgStore.save = async function(blob){ const k = uid('b'); try{ await IDB.put('blobs', k, blob); }catch(e){ UI.pill('Saving the photo failed: your phone storage may be full.'); } BLOBURL[k] = URL.createObjectURL(blob); return {b:k}; };
ImgStore.url = function(ref){ if(!ref) return ''; if(ref.b) return BLOBURL[ref.b] || ''; if(ref.a) return assetURL(ref.a); if(ref.d){ const doc = Store.get('img_'+ref.d); return doc ? doc.d : ''; } return ''; };

// ── Photo library → local
const LocalDB = { doc(path){ const id = path.split('/')[1]; const L = () => Store.get('library') || {items:{}}; return {
  set: async d => { const l = L(); l.items[id] = d; Store.put('library', l, 200); },
  update: async d => { const l = L(); l.items[id] = Object.assign({}, l.items[id]||{}, d); Store.put('library', l, 200); },
  delete: async () => { const l = L(); delete l.items[id]; Store.put('library', l, 200); } }; } };
Library.init = async function(){ this.db = LocalDB; const l = Store.get('library'); LIB = l ? Object.entries(l.items).map(([aid, d]) => ({...d, aid})).filter(x=>BLOBURL[x.aid]) : []; this.can = true; };

// ── Text AI → Worker (Gemma 4, with vision)
function blobToDataURL(b, max=768){ return new Promise(async (res) => { try{ const bm = await loadBitmap(b); const s = Math.min(1, max/Math.max(bm.width, bm.height)); const c = document.createElement('canvas'); c.width = Math.round(bm.width*s); c.height = Math.round(bm.height*s); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }catch(e){ res(null); } }); }
function extractJSON(t){ t = String(t||'').trim(); try{ return JSON.parse(t); }catch(e){} const f = t.match(/```(?:json)?\s*([\s\S]*?)```/); if(f){ try{ return JSON.parse(f[1]); }catch(e){} }
  const a = Math.min(...['[','{'].map(ch=>{ const i=t.indexOf(ch); return i<0?Infinity:i; })); const z = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')); if(a!==Infinity && z>a){ try{ return JSON.parse(t.slice(a, z+1)); }catch(e){} } return undefined; }
AI.init = async function(){ this.sample = true; this.off = !CFG.key; this.limits = {maxPromptBytes:262144, images:{maxCount:4}}; this.warm = true; };
Object.defineProperty(AI, 'ok', {get(){ return !this.off && !!CFG.key; }, configurable:true});
Object.defineProperty(AI, 'images', {get(){ return true; }, configurable:true});
AI.fail = function(e){ const c = e && e.code;
  if(c === 'rate_limited'){ PhotoGen.out = true; if(!this.toldLimit){ this.toldLimit = true; UI.pill("Today's free AI is used up. It resets at 1:00. Until then: repeats and default replies."); } }
  else if(c === 'not_granted'){ this.off = true; if(!this.toldKey){ this.toldKey = true; UI.pill('The app key is wrong or missing. Paste it in Settings.'); } } };
AI.text = async function(input, opts={}){
  if(!this.ok) throw {code:'off'}; this.count();
  const messages = typeof input === 'string' ? [{role:'user', content:input}] : input.map(t => ({role:t.role, content:t.content}));
  let images = []; if(opts.images){ const arr = opts.images instanceof Blob ? [opts.images] : Array.from(opts.images); images = (await Promise.all(arr.slice(0,4).map(b => blobToDataURL(b)))).filter(Boolean); }
  const tier = opts.modelTier === 'quick' ? 'fast' : ((S && S.settings && S.settings.tier === 'default') ? 'smart' : 'fast');
  let res; try{ res = await fetch(API + '/llm', {method:'POST', headers:{'content-type':'application/json','x-mirage-key':CFG.key}, body: JSON.stringify({messages, images, tier, stream: !!opts.onText}), signal: opts.signal}); }
  catch(e){ throw {code:'upstream_error'}; }
  if(res.status === 429){ const e = {code:'rate_limited', reason:'usage_limit'}; this.fail(e); throw e; }
  if(res.status === 401){ const e = {code:'not_granted'}; this.fail(e); throw e; }
  if(!res.ok) throw {code:'upstream_error'};
  let text = '';
  if(opts.onText && res.body && (res.headers.get('content-type')||'').includes('event-stream')){
    const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
    for(;;){ const {done, value} = await reader.read(); if(done) break; buf += dec.decode(value, {stream:true}); let i;
      while((i = buf.indexOf('\n')) >= 0){ const line = buf.slice(0, i).trim(); buf = buf.slice(i+1); if(!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if(!d || d === '[DONE]') continue;
        try{ const j = JSON.parse(d); const delta = (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || j.response || ''; if(delta){ text += delta; opts.onText({text, delta}); } }catch(e){} } } }
  else { const j = await res.json().catch(()=>({})); text = j.text || ''; if(opts.onText && text) opts.onText({text, delta:text}); }
  if(!text.trim()) throw {code:'empty_completion'}; this.warm = true; return text; };
AI.json = async function(input, opts={}){ const t = await this.text(input, Object.assign({}, opts, {onText:undefined})); const v = extractJSON(t); if(v === undefined) throw {code:'invalid_json', text:t}; return v; };

// ── Web access: today's headlines go into the prompts
const News = { items:[], at:0, async load(){ if(!CFG.key || now()-this.at < 3600000) return; this.at = now(); try{ const r = await fetch(API + '/news', {headers:{'x-mirage-key':CFG.key}}); if(r.ok){ const j = await r.json(); this.items = (j.items||[]).filter(Boolean).slice(0, 24); } }catch(e){} } };
// ── Web lookup: when the user mentions something real, the AIs look it up first (Gemma 4 + Google Search on the Worker)
const WEB_WORDS = /\b(new|newest|latest|news|album|song|single|track|tour|concert|festival|game|match|won|lose|lost|score|goal|movie|film|series|show|season|episode|trailer|release|released|drop|dropped|update|patch|trend|trending|tiktok|viral|celeb|rapper|singer|artist|player|team|club|league|election|president|war|iphone|samsung|ps5|xbox|switch|gta|fortnite|minecraft|f1|nba|nfl|ufc|premier league|champions league|netflix|spotify|apple|google|ai|chatgpt|price|crypto|bitcoin|stock)\b/i;
const Web = { cache:{},
  needs(t){ t = String(t||'').trim(); if(t.split(/\s+/).length < 3) return false; return WEB_WORDS.test(t) || /\s[A-Z][a-zA-Z]{2,}/.test(t) || /\d/.test(t); },
  async facts(t){ t = String(t||'').trim().slice(0, 600); if(!CFG.key || !this.needs(t)) return ''; if(this.cache[t] !== undefined) return this.cache[t];
    try{ const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 50000);
      const r = await fetch(API + '/search', {method:'POST', headers:{'content-type':'application/json','x-mirage-key':CFG.key}, body: JSON.stringify({q:t}), signal: ac.signal}); clearTimeout(tm);
      const j = r.ok ? await r.json() : {}; return this.cache[t] = j.facts ? String(j.facts).slice(0, 1500) : ''; }catch(e){ return ''; } } };
function webFacts(t){ return Web.facts(t).then(f => f ? `WHAT'S REAL RIGHT NOW (just looked up on the web about what they mentioned; use it so you sound up to date, in your own voice and personality, like a friend who knows, never like a news report or a search result; only the parts that fit):\n${f}` : ''); }
const BASE_STYLE = PR.STYLE;
Object.defineProperty(PR, 'STYLE', {get(){ return BASE_STYLE + (News.items.length ? `\nTODAY'S REAL NEWS (at most one comment may reference one, only if it fits naturally):\n${News.items.map(t=>'- '+t).join('\n')}` : ''); }, configurable:true});
const _chatPrompt = chatPrompt;
chatPrompt = function(pid, extra){ const n = News.items.length ? `TODAY'S REAL NEWS (bring one up only if it fits your personality, never force it):\n${News.items.slice(0,14).map(t=>'- '+t).join('\n')}` : ''; return _chatPrompt(pid, [extra||'', n].filter(Boolean).join('\n')); };

// ── Hyperrealistic photos of each persona (Flux on the Worker)
const AP = {
  jaxon:'a 21-year-old Latino man with messy jet-black hair, dark brown eyes, a sharp jawline, light stubble, an athletic build and small tattoos on his hands',
  wes:'a 22-year-old white man with wavy dark brown hair, blue-grey eyes, strong eyebrows and a lean build',
  cam:'a 23-year-old Black British man with short twists, warm brown eyes, a big easy smile and a slim build, in streetwear',
  kenji:'a 22-year-old Japanese-American man with messy black hair and bangs, a thin silver earring, slim, dressed in black',
  yanis:'a 20-year-old British-Moroccan man with a short black skin-fade haircut, thick eyebrows and a light beard, in a tracksuit',
  jitse:'a 22-year-old American man with curly light-brown hair, blue eyes and a thin moustache, in a knit sweater, skater style',
  marco:'a 26-year-old British man with slicked-back dark hair, olive skin and a short beard, in a linen shirt',
  theo:'a 23-year-old Scottish man with tousled blond hair, pale skin and light freckles, in a wool coat',
  dre:'a 25-year-old Black American man with short cropped hair, a full trimmed beard and a very muscular build',
  lucas:'a 21-year-old British man with shoulder-length wavy brown hair, slim, in a black leather jacket',
  ravi:'a 24-year-old Indian man with short black hair and glasses, clean-shaven, in a hoodie',
  noah:'a 22-year-old Australian man with messy sun-bleached blond hair, tanned skin, blue eyes and a surfer build',
  zara:'a 21-year-old mixed-race woman with long dark wavy hair, tan skin and gold hoop earrings, trendy style',
  lotte:'a 20-year-old English woman with long light-brown wavy hair, blue eyes and freckles, in a cosy cardigan',
  mila:'a 23-year-old American woman with long sun-kissed curly brown hair, tanned skin and freckles',
  ava:'a 21-year-old Chinese-American woman with a sleek black bob and sharp eyeliner, in a fashionable outfit',
  nina:'a 24-year-old British woman living in Berlin with straight black hair, heavy bangs, pale skin and dark red lipstick, dressed all in black',
  sophie:'a 25-year-old English woman with long blonde hair in a loose bun, natural makeup and a calm smile',
  imani:'a 23-year-old Black American woman with long box braids and gold jewelry',
  hana:'a 20-year-old Korean-American woman with long straight black hair, see-through bangs and a pastel outfit',
  elif:'a 22-year-old British-Turkish woman with long dark-brown hair, bold makeup and long lashes',
  chloe:'a 25-year-old American woman with big curly strawberry-blonde hair and freckles, in a beanie, outdoorsy',
  maya:'a 19-year-old American woman with curly brown hair, round glasses and freckles, in an oversized hoodie',
  emma:'a 20-year-old American woman with dark-brown hair in a ponytail and rosy cheeks, in a riding jacket',
};
const KIND_SCENE = {
  sunset:'at the beach at sunset, palm trees and an orange sky behind', city:'on a rooftop at night with the city skyline lit up behind', mountains:'at a mountain viewpoint in the morning mist',
  stars:'outside at night under a starry sky next to a glowing tent', rain:'by a rainy window at night with blurry city lights outside', aurora:'outside at night under green northern lights',
  lights:'in a car at night with blurred city and highway lights', ocean:'at a turquoise beach on a sunny day', desert:'in sand dunes at golden hour', concert:'in a crowd at a concert under colored stage lights',
  sky:'outside under pastel pink and blue clouds', snow:'in a snowy pine forest with snow falling', flower:'holding a bouquet of fresh flowers at a flower market',
};
function seeded(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function genKey(img){ return `${img.pid}|${img.k}|${img.x||''}|${img.s}`; }
const THINGS = {
  car:['the steering wheel and dashboard of a black sports car at night, city lights through the windshield','a matte black car parked alone in an empty parking garage','an iced coffee in the cup holder of a car, sunglasses on the dashboard'],
  gym:['dumbbells on a gym floor next to a water bottle and a towel','a protein shake on a gym bench, gym mirror behind','a sweaty gym floor with chalk and a lifting belt'],
  food:['a plate of pasta and a glass of red wine on a restaurant table, candle light','a flat white with latte art on a small café table','late night fast food eaten in a parked car','a sunny brunch table with eggs, avocado toast and orange juice','a box of pizza on a messy coffee table during a movie night'],
  fashion:['an outfit laid out on a bed: jacket, jeans and sneakers','a mirror selfie where the phone covers the face, streetwear outfit, messy bedroom behind','a new pair of sneakers in an open shoe box','shopping bags on a hotel bed'],
  travel:['the view from an airplane window over clouds at sunset','a hotel balcony view over the sea','bare feet in the sand at the beach with the waves coming in','a passport and boarding pass on an airport table'],
  night:['a blurry party photo with harsh flash, friends dancing, faces turned away','the view of a concert stage from deep in the crowd, phones in the air','drinks and a neon sign on a crowded bar counter','the back seat of an uber at 3am, city lights streaking past'],
  cozy:['plants on a windowsill in soft morning light','a messy desk with a laptop and a coffee at night','a cat sleeping on an unmade bed','books and a candle on a nightstand','a rainy window with a cup of tea in front of it'],
  music:['hands on a dj mixer in a dark club with red light','vinyl records spread out on a wooden floor','a studio microphone and headphones under warm light'],
  nature:['a mountain lake at sunrise with mist on the water','a snowy forest trail','a hiking boot on a rocky summit with a view of the valley'],
  horse:['a brown horse in a stable looking at the camera','riding boots and a saddle on a fence','a horse grazing in a meadow at sunset'],
  tech:['a laptop with code on the screen and an energy drink at night','a startup office at night, empty desks and city lights'],
  beauty:['makeup products spread out on a vanity with a ring light','a close-up of a glam eyeshadow palette and brushes'],
};
const PCAT = {jaxon:['car','gym','night'],wes:['fashion','travel','car'],cam:['food','night'],kenji:['night','cozy'],yanis:['night','food'],jitse:['cozy','music','food'],marco:['food','travel','fashion'],theo:['nature','cozy'],dre:['gym','food'],lucas:['music','night'],ravi:['tech','food'],noah:['travel','nature'],zara:['fashion','travel','food'],lotte:['cozy','food'],mila:['travel','nature'],ava:['fashion','food'],nina:['night','music'],sophie:['cozy','nature','food'],imani:['music','fashion'],hana:['food','cozy','fashion'],elif:['beauty','fashion'],chloe:['nature','travel'],maya:['food','night','cozy'],emma:['horse','cozy','nature']};
function friendsOf(pid){ const p = PBY[pid]; const out = new Set(); (p.v.match(/@[a-z0-9._]+/g)||[]).forEach(m=>{ const q = PBYU[m.slice(1)]; if(q && q.id!==pid) out.add(q.id); }); PERSONAS.forEach(q=>{ if(q.id!==pid && q.v.includes('@'+p.u)) out.add(q.id); }); return [...out]; }
const REAL = 'Unedited iPhone photo, candid, natural light, slightly messy real-life background, authentic Instagram post';
const FACE = 'casual phone snapshot of a real everyday young person, not a model: natural skin texture with a few pores, no beauty filter, not airbrushed, flyaway hairs, slightly awkward angle, slight phone camera noise, ordinary lighting';
function avatarPrompt(pid){ return `casual selfie used as an Instagram profile picture of a ${young(pid)}${AP[pid]}, looking at the camera, ${FACE}`; }
function young(pid){ const p = PBY[pid]; return p ? `young Gen Z adult, exactly ${p.age} years old, youthful face: ` : 'young adult in their early twenties, youthful face: '; }
function genPrompt(img){
  const r = seeded(img.s||1), pick = a => a[Math.floor(r()*a.length)];
  const scenes = (typeof PSCENE !== 'undefined' && PSCENE[img.pid]) || ['in the city'];
  if(img.m === 'thing') return `Photo of ${img.th || pick(THINGS[pick(PCAT[img.pid]||['cozy'])])}, no faces visible. ${REAL}`;
  const scene = img.k === 'neon' ? `in front of a glowing neon sign that says "${img.x||'open late'}" at night` : (KIND_SCENE[img.k] || pick(scenes));
  if(img.m === 'none') return `Photo ${img.k === 'flower' ? 'of a bouquet of fresh flowers at a flower market' : scene}, no people. ${REAL}`;
  if(img.m === 'grp'){ const fr = [].concat(img.w||[]).map(id=>AP[id]).filter(Boolean); return `Candid photo of young friends in their early twenties hanging out together: ${[young(img.pid)+AP[img.pid]].concat([].concat(img.w||[]).map(id=>young(id)+(AP[id]||''))).join(', and ')}, ${scene}, laughing, one of them half turned away. ${FACE}. ${REAL}`; }
  const shot = img.k === 'selfie' || img.k === 'lib' ? pick(['selfie','mirror selfie','candid photo taken by a friend','full-body photo taken by a friend','candid photo']) : pick(['candid photo taken by a friend','full-body photo taken by a friend','candid photo','selfie']);
  return `${shot} of a ${young(img.pid)}${AP[img.pid] || 'a young adult'}, ${scene}. ${FACE}. ${REAL}`; }
async function phoneLook(blob, key){
  try{ const bm = await loadBitmap(blob); const W = bm.width, H = bm.height; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.drawImage(bm, 0, 0); const r = seeded(hash(String(key)));
    const prof = [[1.04,1.0,0.92],[0.95,1.0,1.05],[1.06,1.03,0.98],[1,1,1]][Math.floor(r()*4)];
    const d = x.getImageData(0, 0, W, H), p = d.data, amt = 9 + r()*7, con = 0.9 + r()*0.06, lift = 8 + r()*8;
    for(let i = 0; i < p.length; i += 4){ const n = (Math.random() + Math.random() - 1) * amt;
      for(let k = 0; k < 3; k++){ let v = (p[i+k] - 128) * con + 128 + lift * (1 - p[i+k]/255); v = v * prof[k] + n; p[i+k] = v < 0 ? 0 : v > 255 ? 255 : v; } }
    x.putImageData(d, 0, 0);
    const g = x.createRadialGradient(W/2, H/2, W*.35, W/2, H/2, W*.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (0.12 + r()*0.1) + ')'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8)); return out || blob; }catch(e){ return blob; } }
const PhotoGen = {
  out:false, active:0, q:[], gridLeft:10,
  idx(){ let d = Store.get('gen'); if(!d){ d = {items:{}}; Store.mem.gen = d; } return d.items; },
  saveIdx(){ Store.put('gen', Store.get('gen'), 1500); },
  fetchImg(prompt){ return new Promise(res => { this.q.push({prompt, res}); this.pump(); }); },
  pump(){ while(this.active < 2 && this.q.length){ const j = this.q.shift(); this.active++; this.one(j.prompt).then(b => { this.active--; j.res(b); this.pump(); }); } },
  async one(prompt){ if(this.out || !CFG.key) return null;
    try{ const st = (S && S.settings && S.settings.photoQ === 'sharp') ? 8 : 4; const r = await fetch(API + '/img?st=' + st + '&p=' + encodeURIComponent(prompt), {headers:{'x-mirage-key':CFG.key}});
      if(r.status === 429){ AI.fail({code:'rate_limited'}); return null; } if(r.status === 401){ AI.fail({code:'not_granted'}); this.out = true; return null; } if(!r.ok) return null;
      const b = await r.blob(); return b.size > 2000 ? b : null; }catch(e){ return null; } },
  async keep(key, blob, pid, people){ if(people) blob = await phoneLook(blob, key); const r = await ImgStore.save(blob); this.idx()[key] = {b:r.b, pid, at:now()}; this.saveIdx(); return BLOBURL[r.b]; },
  reuse(pid){ const idx = this.idx(); S.genShown ||= {}; const c = Object.entries(idx).filter(([k, v]) => !k.startsWith('avatar|') && v.pid === pid && BLOBURL[v.b] && now() - (S.genShown[k]||0) > 50*60000);
    if(!c.length) return null; const [k] = pickA(c); S.genShown[k] = now(); saveS(); return k; },
  count(){ return Object.keys(this.idx()).length; },
  async ensureAvatars(){ if(!CFG.key) return; const order = PERSONAS.slice().sort((a, b) => (S.following[b.id]?1:0) - (S.following[a.id]?1:0));
    for(const p of order){ if(this.out) return; const key = 'avatar|'+p.id; if(this.idx()[key] && BLOBURL[this.idx()[key].b]) continue;
      const b = await this.fetchImg(avatarPrompt(p.id));
      if(b){ await this.keep(key, b, p.id, true); refreshAvatars(); } await sleep(300); } },
};

// ── Nightly photo pool on the server (grows every night from leftover free budget + backup providers)
const Pool = {
  idx(){ let d = Store.get('pool'); if(!d){ d = {items:[], since:0}; Store.mem.pool = d; } return d; },
  async sync(){ if(!CFG.key) return; try{ const d = this.idx(); const r = await fetch(API + '/pool?since=' + d.since, {headers:{'x-mirage-key':CFG.key}}); if(!r.ok) return; const j = await r.json();
      (j.items||[]).forEach(it => { if(!d.items.some(x => x.id === it.id)) d.items.push(it); d.since = Math.max(d.since, it.at||0); }); Store.put('pool', d, 500); }catch(e){} },
  async feedQueue(){ if(!CFG.key) return; try{ const u = await (await fetch(API + '/usage', {headers:{'x-mirage-key':CFG.key}})).json(); if((u.queue||0) >= 250) return;
      const jobs = []; S.avQueued ||= {}; PERSONAS.forEach(p => { const a = PhotoGen.idx()['avatar|'+p.id]; if(!(a && BLOBURL[a.b]) && !S.avQueued[p.id]){ jobs.push({p: avatarPrompt(p.id), pid: p.id, m: 'avatar', d: 'profile photo'}); S.avQueued[p.id] = 1; } }); saveS();
      for(let i = 0; i < 150; i++){ const p = pickA(PERSONAS); const img = imgFor(p, pickA(['selfie', 'selfie', ...kindsOf(p)])); if(img.t !== 'gen') continue; jobs.push({p: genPrompt(img), pid: p.id, m: img.m || 'me', d: photoDesc({img, by:p.id})}); }
      await fetch(API + '/queue', {method:'POST', headers:{'content-type':'application/json','x-mirage-key':CFG.key}, body: JSON.stringify({jobs})}); }catch(e){} },
  pick(pid, face){ const d = this.idx(); S.genShown ||= {}; const ok = d.items.filter(x => x.pid === pid && now() - (S.genShown['pool|'+x.id]||0) > 50*60000 && x.m !== 'avatar' && (face ? (x.m === 'me' || x.m === 'grp') : (x.m === 'thing' || x.m === 'none')));
    if(!ok.length) return null; const it = pickA(ok); S.genShown['pool|'+it.id] = now(); saveS(); return it; },
  async avatars(){ const d = this.idx(); for(const it of d.items.filter(x => x.m === 'avatar')){ const key = 'avatar|'+it.pid; const idx = PhotoGen.idx(); if(idx[key] && BLOBURL[idx[key].b] && (idx[key].at||0) > (it.at||0)) continue;
      try{ const r = await fetch(API + '/pool/img?id=' + encodeURIComponent(it.id), {headers:{'x-mirage-key':CFG.key}}); if(r.ok){ await PhotoGen.keep(key, await r.blob(), it.pid, true); refreshAvatars(); } }catch(e){} } },
  async src(it){ const key = 'pool|'+it.id; const idx = PhotoGen.idx(); if(idx[key] && BLOBURL[idx[key].b]) return BLOBURL[idx[key].b];
    try{ const r = await fetch(API + '/pool/img?id=' + encodeURIComponent(it.id), {headers:{'x-mirage-key':CFG.key}}); if(!r.ok) return null; return PhotoGen.keep(key, await r.blob(), it.pid, it.m === 'me' || it.m === 'grp'); }catch(e){ return null; } },
};
// ── AI Horde from the phone: Horde blocks Cloudflare's server IPs, so the app submits the server's queued photo jobs itself
// and hands the finished image link back to the server, which stores it in the shared pool.
const HORDE_API = 'https://aihorde.net/api/v2';
const Horde = {
  busy: false,
  st(){ let d = Store.get('horde'); if(!d){ d = {jobs: []}; Store.mem.horde = d; } return d; },
  save(){ Store.put('horde', this.st(), 300); },
  async done(lid, body){ try{ const r = await fetch(API + '/horde/done', {method:'POST', headers:{'content-type':'application/json','x-mirage-key':CFG.key}, body: JSON.stringify(Object.assign({lid}, body))}); return r.ok ? await r.json() : null; }catch(e){ return null; } },
  async tick(){
    if(!CFG.key || this.busy || document.visibilityState === 'hidden') return; this.busy = true;
    try{
      const d = this.st(); let got = 0;
      for(const pj of d.jobs.slice()){
        const H = {'apikey': pj.key, 'Client-Agent': 'mirage:1.0:private'};
        try{
          const c = await (await fetch(HORDE_API + '/generate/check/' + pj.id, {headers: H})).json();
          const old = now() - pj.at > 30*60000;
          if(c.faulted || c.is_possible === false || (old && !c.done) || (c.message && !('done' in c))){ await this.done(pj.lid, {fail: c.faulted ? 'faulted' : c.is_possible === false ? 'impossible' : old ? 'timeout' : String(c.message).slice(0, 40)}); d.jobs = d.jobs.filter(x => x !== pj); continue; }
          if(!c.done) continue;
          const st = await (await fetch(HORDE_API + '/generate/status/' + pj.id, {headers: H})).json();
          const g = st.generations && st.generations[0];
          const res = (!g || g.censored || !g.img) ? await this.done(pj.lid, {fail: g && g.censored ? 'censored' : 'empty'}) : await this.done(pj.lid, {url: g.img});
          if(res && res.ok) got++;
          if(res || now() - pj.at > 2*3600000) d.jobs = d.jobs.filter(x => x !== pj);
        }catch(e){}
      }
      // jobs Horde refused because we were too quick (2 per second): send them again now, slowly
      for(const rj of (d.retry || []).splice(0)){
        if(now() - rj.at > 90*60000){ await this.done(rj.lid, {fail: 'ratelimit'}); continue; }
        try{ const sr = await fetch(HORDE_API + '/generate/async', {method:'POST', headers:{'content-type':'application/json', 'apikey': rj.key, 'Client-Agent': 'mirage:1.0:private'}, body: JSON.stringify({prompt: rj.prompt, params: rj.params, models: [rj.model], nsfw: false, censor_nsfw: true, r2: true, shared: false, trusted_workers: false, slow_workers: true})});
          const sj = await sr.json().catch(() => ({}));
          if(sj.id) d.jobs.push({id: sj.id, lid: rj.lid, key: rj.key, at: now()}); else (d.retry ||= []).push(rj);
        }catch(e){ (d.retry ||= []).push(rj); }
        await sleep(1200); }
      const want = 3 - d.jobs.length - (d.retry || []).length;
      if(want > 0){
        const r = await fetch(API + '/horde/jobs', {method:'POST', headers:{'content-type':'application/json','x-mirage-key':CFG.key}, body: JSON.stringify({n: want})});
        const j = r.ok ? await r.json() : null;
        for(const jb of (j && j.jobs) || []){
          const H = {'content-type':'application/json', 'apikey': j.key, 'Client-Agent': 'mirage:1.0:private'};
          const body = p => JSON.stringify({prompt: jb.prompt, params: p, models: [j.model], nsfw: false, censor_nsfw: true, r2: true, shared: false, trusted_workers: false, slow_workers: true});
          try{
            let sr = await fetch(HORDE_API + '/generate/async', {method:'POST', headers: H, body: body(j.params)}); let sj = await sr.json().catch(() => ({}));
            if(!sj.id && /kudos|upfront|size|resolution|steps|pixels/i.test(String(sj.message||''))){ sr = await fetch(HORDE_API + '/generate/async', {method:'POST', headers: H, body: body(j.small)}); sj = await sr.json().catch(() => ({})); }
            if(sj.id) d.jobs.push({id: sj.id, lid: jb.lid, key: j.key, at: now()});
            else if(sr.status === 429) d.retry = (d.retry || []).concat({lid: jb.lid, prompt: jb.prompt, key: j.key, model: j.model, params: j.params, at: now()}).slice(-6);
            else await this.done(jb.lid, {fail: 'submit ' + sr.status + ' ' + String(sj.rc || sj.message || '').slice(0, 30)});
          }catch(e){ await this.done(jb.lid, {fail: 'network'}); }
          await sleep(1200);
        }
      }
      this.save();
      if(got){ await Pool.sync().then(() => Pool.avatars()); UI.pill(got > 1 ? got + ' new AI photos ready' : 'New AI photo ready'); }
    }catch(e){}
    this.busy = false; },
  start(){ const loop = async () => { await this.tick(); setTimeout(loop, this.st().jobs.length ? 30000 : 60000); }; setTimeout(loop, 5000); },
};
async function genSrc(img, mode){
  const idx = PhotoGen.idx(), key = genKey(img);
  if(idx[key] && BLOBURL[idx[key].b]) return BLOBURL[idx[key].b];
  if(img.alt && idx[img.alt] && BLOBURL[idx[img.alt].b]) return BLOBURL[idx[img.alt].b];
  if(img.story){ const any = Object.entries(idx).filter(([k, v]) => !k.startsWith('avatar|') && v.pid === img.pid && BLOBURL[v.b]); if(any.length){ const [k] = pickA(any); img.alt = k; return BLOBURL[idx[k].b]; } }
  const allow = mode !== 'grid' || PhotoGen.gridLeft-- > 0;
  if(allow && !PhotoGen.out && CFG.key){ const b = await PhotoGen.fetchImg(genPrompt(img)); if(b) return PhotoGen.keep(key, b, img.pid, img.m === 'me' || img.m === 'grp' || !img.m); }
  if(CFG.key){ const it = Pool.pick(img.pid, img.m !== 'thing' && img.m !== 'none'); if(it){ const u = await Pool.src(it); if(u){ img.alt = 'pool|'+it.id; img.poolDesc = it.d; return u; } } }
  const k = PhotoGen.reuse(img.pid); if(k){ img.alt = k; return BLOBURL[idx[k].b]; }
  { const any = Object.entries(idx).filter(([k, v]) => !k.startsWith('avatar|') && v.pid === img.pid && BLOBURL[v.b]); if(any.length){ const [k2] = any[(img.s||0) % any.length]; img.alt = k2; return BLOBURL[idx[k2].b]; } }
  return Scenes.url(SCENE_KINDS.includes(img.k) ? img.k : pickA(['city','sunset','sky']), img.s || 1, img.x); }
let avTimer = 0;
function refreshAvatars(){ clearTimeout(avTimer); avTimer = setTimeout(() => { document.querySelectorAll('img[data-u]').forEach(im => { const u = im.dataset.u; if(!u || !PBYU[u]) return; const src = personOf(u).img; if(src && im.getAttribute('src') !== src) im.src = src; }); }, 800); }
const _postImgSrc2 = postImgSrc;
postImgSrc = function(post, mode){ const i = post.img || {}; if(i.t === 'gen') return genSrc(i, mode || 'feed'); return _postImgSrc2(post); };
thumbImg = function(post){ const d = h('div',{style:{width:'100%',height:'100%'}}); postImgSrc(post, 'grid').then(src => { if(src) d.append(h('img',{src, alt:''})); }); return d; };
imgFor = function(p, kind){
  const mine = LIB.filter(l => l.pid === p.id);
  if(mine.length && (kind === 'lib' || Math.random() < .25)) return {t:'lib', a:pickA(mine).aid};
  const k = kind === 'lib' ? 'selfie' : kind; const r = Math.random(); const base = {t:'gen', pid:p.id, k, s:randi(1, 1e9), x: k === 'neon' ? pickA(p.nw || ['open late']) : undefined};
  if(k === 'selfie') { if(r < .2){ const fr = friendsOf(p.id); return {...base, m:'grp', w: fr.length ? [pickA(fr)] : [pickA(PERSONAS.filter(q=>q.id!==p.id)).id]}; } return {...base, m:'me'}; }
  if(r < .45) return {...base, m:'me'};
  if(r < .6){ const fr = friendsOf(p.id); const w = fr.length ? shuffle(fr.slice()).slice(0, Math.random()<.3?2:1) : [pickA(PERSONAS.filter(q=>q.id!==p.id)).id]; return {...base, m:'grp', w}; }
  if(r < .8) return {...base, m:'none'};
  return {...base, m:'thing', th: pickA(THINGS[pickA(PCAT[p.id]||['cozy'])])}; };
const _nextPosts = nextPosts;
nextPosts = function(n, startAt){ const res = _nextPosts(n, startAt); res.forEach(post => {
    if(post.capPending && post.img && post.img.t === 'gen' && Math.random() < .5){ post.img = {...post.img, m:'thing', th: pickA(THINGS[pickA(PCAT[post.by]||['cozy'])])}; }
    if(post.img && post.img.m === 'grp' && post.cap && !post.cap.includes('@')) post.cap += ' w/ ' + [].concat(post.img.w).map(id=>'@'+PBY[id].u).join(' ');
  }); return res; };
const _photoDesc = photoDesc;
photoDesc = function(post){ const i = post.img || {}; if(i.t !== 'gen') return _photoDesc(post); if(i.poolDesc) return i.poolDesc; const p = PBY[i.pid]; const nm = p ? p.name.split(' ')[0] : 'them';
  if(i.m === 'thing') return `photo of ${i.th} (no faces)`;
  const scene = i.k === 'neon' ? `in front of a neon sign that says "${i.x}"` : (KIND_SCENE[i.k] || 'a candid moment');
  if(i.m === 'none') return `photo ${scene}, no people in it`;
  if(i.m === 'grp') return `candid photo of ${nm} hanging out with ${[].concat(i.w).map(id=>'@'+PBY[id].u).join(' and ')}, ${scene}`;
  return `photo of ${nm} ${scene}`; };
const _storyFrames = storyFrames;
storyFrames = function(pid){ const fr = _storyFrames(pid); fr.forEach(f => { if(f.img && f.img.t === 'gen') f.img.story = true; }); return fr; };
const _personOf = personOf;
personOf = function(u){ const r = _personOf(u); if(r && r.p && !(S && S.pav && S.pav[r.p.id])){ const a = PhotoGen.idx()['avatar|'+r.p.id]; if(a && BLOBURL[a.b]) r.img = BLOBURL[a.b]; } return r; };

// ── Start-up hooks
const _startApp = startApp;
startApp = function(){ _startApp(); News.load(); setInterval(() => { News.load(); Pool.sync().then(() => Pool.avatars()); }, 3600000); Pool.sync().then(() => Pool.avatars()); setTimeout(() => Pool.feedQueue(), 12000); Horde.start(); setTimeout(() => PhotoGen.ensureAvatars(), 6000);
  if(!CFG.key) setTimeout(askKey, 900); };
function askKey(){
  UI.sheet((sh, close) => {
    const inp = h('input',{type:'text',id:'first-key',placeholder:'Paste your app key',autocomplete:'off',autocapitalize:'off',spellcheck:'false',style:{width:'100%',border:'1.5px solid var(--line)',borderRadius:'12px',padding:'13px 14px',fontSize:'16px',background:'var(--surface)'}});
    const ok = h('button',{class:'btn primary big',onclick:()=>{ const k = inp.value.trim(); if(!k){ inp.focus(); return; } CFG.key = k; AI.off = false; AI.toldKey = false; PhotoGen.out = false; News.at = 0; News.load(); close(); UI.pill('Key saved. The AI people are waking up…'); setTimeout(() => PhotoGen.ensureAvatars(), 2000); }},'Save key');
    sh.append(h('h2',null,'Turn on the AI'), h('div',{class:'confirm'}, h('p',null,'Paste the app key you got (the code after #k= in your link). You only need to do this once.'), inp, ok, h('button',{class:'btn big',onclick:close},'Later')));
    setTimeout(() => inp.focus(), 150);
  }); }

// ── Settings for the free version
openSettings = function(){
  UI.layer((full, close, rec)=>{
    let usage = null;
    const load = async () => { if(!CFG.key) return; try{ const r = await fetch(API + '/usage', {headers:{'x-mirage-key':CFG.key}}); if(r.ok){ usage = await r.json(); render(); } }catch(e){} };
    const render = () => { full.textContent='';
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'},h('h1',null,'Settings'))));
      const sc = h('div',{class:'scroll'}); full.append(sc);
      const seg = (opts, cur, onpick) => h('div',{class:'seg'}, ...opts.map(([v,l])=>h('button',{class:cur===v?'on':'',onclick:()=>{ onpick(v); render(); }},l)));
      const pct = usage ? Math.round(usage.left / usage.limit * 100) : null;
      const keyIn = h('input',{type:'password',id:'set-key',value:CFG.key,placeholder:'Paste your app key',autocomplete:'off',style:{flex:1,minWidth:0,border:'1.5px solid var(--line)',borderRadius:'10px',padding:'9px 11px',background:'var(--surface)'}});
      const saveKey = h('button',{class:'btn sm blue',onclick:()=>{ CFG.key = keyIn.value.trim(); AI.off = !CFG.key; AI.toldKey = false; PhotoGen.out = false; News.at = 0; News.load(); UI.pill(CFG.key ? 'Key saved' : 'Key removed'); load(); render(); }},'Save');
      sc.append(h('div',{class:'grouphd'},'AI people & photos'),
        h('div',{class:'settingsrow'}, h('div',{style:{flex:1,minWidth:0}}, h('div',null,'Free AI left today'), h('div',{class:'small'}, usage ? `${pct}% left · about ${Math.floor(usage.left/(S.settings.photoQ==='sharp'?175:110))} photos · resets at 1:00` : (CFG.key ? 'Checking…' : 'No key yet')), usage ? h('div',{class:'vibe',style:{marginTop:'8px',padding:'0',background:'none'}}, h('div',{class:'bar'},h('i',{style:{width:pct+'%'}}))) : null)),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Speed'),h('div',{class:'small'},'Smart thinks first: a bit better, slower, uses more of the daily budget.')), seg([['quick','Fast'],['default','Smart']], AI.tier(), v=>{ S.settings.tier=v; saveS(); })),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Photo pool'),h('div',{class:'small'}, usage ? `${usage.pool||0} photos on your server, ${usage.queue||0} waiting. ${Horde.st().jobs.length} being made at AI Horde right now (only while the app is open).` : '…'))),
        h('div',{class:'settingsrow'}, h('div',{style:{flex:1,minWidth:0}},h('div',null,'Photo providers'),h('div',{class:'small'}, 'Cloudflare makes photos live. AI Horde (free) makes photos for the pool while the app is open.'), ...(usage && usage.providers ? [h('div',{class:'small',style:{marginTop:'6px',lineHeight:'1.6'}}, ['Cloudflare: ' + (usage.left > 0 ? 'on' : 'used up (retries every hour)')].concat(usage.providers.map(p => p.name + ': ' + (p.txt || (!p.on ? 'no key' : p.out ? 'used up today' : (p.last && p.last.status && p.last.status !== 200 ? 'error ' + p.last.status : 'on'))))).join(' · '))] : []))),
        h('div',{class:'settingsrow',hidden:true}, h('div',null,h('div',null,'Backup photos'),h('div',{class:'small'}, !usage ? '…' : usage.hf === true ? 'Hugging Face is on: when today\'s photos run out, it makes extra ones (a few dozen a month).' : usage.hf === 'out' ? 'Hugging Face credits are used up this month.' : 'Off. No backup provider connected.'))),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Photo quality'),h('div',{class:'small'},'Normal: about 80 photos a day. Sharp: more detail, about 50.')), seg([['normal','Normal'],['sharp','Sharp']], S.settings.photoQ==='sharp'?'sharp':'normal', v=>{ S.settings.photoQ=v; saveS(); })),
        h('button',{class:'settingsrow',style:{width:'100%',textAlign:'left'},onclick:()=>confirmSheet('Remake AI photos?','All AI photos on this phone are deleted, including profile photos of the AI people. New ones come from the live budget and your server\'s pool.','Remake',async()=>{ const idx = PhotoGen.idx(); for(const k of Object.keys(idx)){ try{ await ImgStore.assets.delete(idx[k].b); }catch(e){} delete idx[k]; } PhotoGen.saveIdx(); S.genShown = {}; S.avQueued = {}; FEED.forEach(p => { if(p.img && p.img.alt) delete p.img.alt; }); saveS(); saveFeed(); UI.pill('AI photos cleared. New ones are on the way.'); Pool.feedQueue(); Pool.avatars(); UI.tab('home'); })}, h('div',null,h('div',null,'Remake AI photos'),h('div',{class:'small'},'Delete the AI photos on this phone (for example older-looking people) and get fresh ones.')), icon('chevR')),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'AI photos on this phone'),h('div',{class:'small'}, `${PhotoGen.count()} made so far. When the daily budget runs out, these come back (never the same one within 50 minutes).`))),
        h('div',{class:'settingsrow',style:{flexDirection:'column',alignItems:'stretch'}}, h('div',null,'App key'), h('div',{style:{display:'flex',gap:'8px',marginTop:'6px'}}, keyIn, saveKey), h('div',{class:'small',style:{marginTop:'6px'}},'This key unlocks your free AI server so nobody else can use up your daily budget. Don\'t share it.')));
      sc.append(h('div',{class:'grouphd'},'Photos'), h('button',{class:'settingsrow',style:{width:'100%',textAlign:'left'},onclick:openLibrary}, h('div',null,h('div',null,'Photo library'),h('div',{class:'small'}, LIB.length ? `${LIB.length} of your own photo${LIB.length>1?'s':''} in the feed` : 'Add your own photos to the feed')), icon('chevR')));
      sc.append(h('div',{class:'grouphd'},'Account'), h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Storage'),h('div',{class:'small'}, Store.mode==='idb' ? 'Everything is saved on this phone only. Free, no account, no subscription.' : 'Saved in this browser.'))),
        h('button',{class:'settingsrow',style:{width:'100%',textAlign:'left',color:'var(--like)'},onclick:()=>confirmSheet('Delete account?','Your profile, posts, chats and all AI photos on this phone will be deleted. This can\'t be undone.','Delete everything',async()=>{ await Store.wipe(); location.reload(); })},'Delete account'));
    };
    rec.refresh = render; render(); load(); }); };
