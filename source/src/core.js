// ───────────────────────── utils ─────────────────────────
const $ = (s, el=document) => el.querySelector(s);
function h(tag, attrs, ...kids){
  const el = document.createElement(tag);
  if(attrs) for(const k in attrs){ const v = attrs[k]; if(v==null || v===false) continue;
    if(k==='class') el.className = v; else if(k==='style' && typeof v==='object') Object.assign(el.style, v);
    else if(k.startsWith('on') && typeof v==='function') el.addEventListener(k.slice(2), v);
    else if(k==='value') el.value = v; else el.setAttribute(k, v===true ? '' : v); }
  for(const c of kids.flat(Infinity)) if(c!=null && c!==false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const ICON = {
  home:'<path d="M3.5 10.2 12 3.3l8.5 6.9V20a.8.8 0 0 1-.8.8H15v-6.1H9v6.1H4.3a.8.8 0 0 1-.8-.8z"/>',
  homeF:'<path fill="currentColor" d="M3.5 10.2 12 3.3l8.5 6.9V20a.8.8 0 0 1-.8.8H15v-6.1H9v6.1H4.3a.8.8 0 0 1-.8-.8z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.3-4.3"/>',
  searchF:'<circle cx="11" cy="11" r="7" stroke-width="2.6"/><path d="m20.5 20.5-4.3-4.3" stroke-width="2.6"/>',
  plus:'<rect x="3" y="3" width="18" height="18" rx="5.5"/><path d="M12 8v8M8 12h8"/>',
  heart:'<path d="M12 20.3s-7.4-4.5-9.1-9.2C1.7 7.7 4 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3.3 0 5.6 3.1 4.4 6.5-1.7 4.7-9.1 9.2-9.1 9.2z"/>',
  heartF:'<path fill="currentColor" d="M12 20.3s-7.4-4.5-9.1-9.2C1.7 7.7 4 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3.3 0 5.6 3.1 4.4 6.5-1.7 4.7-9.1 9.2-9.1 9.2z"/>',
  comment:'<path d="M20.8 11.6a8.6 8.6 0 0 1-12.6 7.6l-4.9 1.4 1.4-4.7A8.6 8.6 0 1 1 20.8 11.6z"/>',
  send:'<path d="M21.3 3.2 10.4 13.6M21.3 3.2l-6.6 17.7-4.3-7.3-7.6-3.8z"/>',
  bookmark:'<path d="M18 20.8 12 16l-6 4.8V4.2c0-.5.4-1 1-1h10c.6 0 1 .5 1 1z"/>',
  bookmarkF:'<path fill="currentColor" d="M18 20.8 12 16l-6 4.8V4.2c0-.5.4-1 1-1h10c.6 0 1 .5 1 1z"/>',
  dots:'<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  back:'<path d="M15 4.5 7.5 12l7.5 7.5"/>', close:'<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>',
  dm:'<path d="M12 3.6c-4.8 0-8.4 3.4-8.4 7.8 0 2.4 1.1 4.6 2.9 6v3.2l3-1.7c.8.2 1.6.3 2.5.3 4.8 0 8.4-3.4 8.4-7.8S16.8 3.6 12 3.6z"/><circle cx="8.3" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.7" cy="11.5" r="1" fill="currentColor" stroke="none"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>', grid:'<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="3.5"/><circle cx="9" cy="10" r="2"/><path d="m21 15.5-5-5-9.5 9.5"/>',
  sparkle:'<path d="M12 3.5l1.7 5 5 1.8-5 1.8L12 17l-1.7-4.9-5-1.8 5-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  pen:'<path d="M4.5 19.5 5.6 15 16 4.6a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L9 18.4z"/><path d="M14 6.6l3.4 3.4"/>',
  camera:'<path d="M4 8.2h3.2L9 5.5h6l1.8 2.7H20v11.3H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  chevD:'<path d="M6 9.5l6 6 6-6"/>', chevR:'<path d="M9.5 6l6 6-6 6"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  verified:'<path fill="currentColor" stroke="none" d="M12 1.8l2.3 1.7 2.8-.2.9 2.7 2.4 1.5-.7 2.8 1.2 2.6-2 2 .1 2.8-2.7.8-1.4 2.5-2.8-.4L12 22.2l-2.1-1.6-2.8.4-1.4-2.5-2.7-.8.1-2.8-2-2 1.2-2.6-.7-2.8 2.4-1.5.9-2.7 2.8.2z"/><path d="M8 12.2l2.7 2.7 5.5-5.5" stroke="#fff" stroke-width="2.2"/>',
  user:'<circle cx="12" cy="8.6" r="4.1" fill="currentColor" stroke="none"/><path fill="currentColor" stroke="none" d="M3.8 21c.8-4.4 4.1-6.7 8.2-6.7s7.4 2.3 8.2 6.7z"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none"/>',
};
function icon(name, cls){ const s = document.createElementNS('http://www.w3.org/2000/svg','svg'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('fill','none'); s.setAttribute('stroke','currentColor'); s.setAttribute('stroke-width','1.9'); s.setAttribute('stroke-linecap','round'); s.setAttribute('stroke-linejoin','round'); s.setAttribute('aria-hidden','true'); if(cls) s.setAttribute('class',cls); s.innerHTML = ICON[name]||''; return s; }
const now = () => Date.now();
const rand = (a,b) => a + Math.random()*(b-a);
const randi = (a,b) => Math.floor(rand(a,b+1));
const pickA = a => a[Math.floor(Math.random()*a.length)];
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function hash(s){ let x=2166136261; for(let i=0;i<s.length;i++){ x^=s.charCodeAt(i); x=Math.imul(x,16777619); } return x>>>0; }
const uid = (p='') => p + Math.random().toString(36).slice(2,9) + Date.now().toString(36).slice(-3);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
// Reuse DOM nodes between re-renders (keyed by content), so avatars and photos aren't rebuilt and nothing flickers
function nodeCache(){ let old = new Map(), cur = new Map(); const seen = {};
  return { get(key, make){ const n0 = (seen[key] = (seen[key]||0) + 1); const k = key + '#' + n0; let n = old.get(k); if(!n){ n = make(); if(n && n.classList){ n.classList.add('fresh'); setTimeout(() => n.classList.remove('fresh'), 500); } } cur.set(k, n); return n; },
    done(){ old = cur; cur = new Map(); for(const k in seen) delete seen[k]; } }; }
function fmtN(n){ n = Math.max(0, Math.round(n)); if(n < 10000) return n.toLocaleString('en-US'); if(n < 1e6) return (n/1000).toFixed(n<1e5?1:0).replace(/\.0$/,'') + 'K'; return (n/1e6).toFixed(1).replace(/\.0$/,'') + 'M'; }
function ago(ts){ const s = Math.max(0,(now()-ts)/1000); if(s<45) return 'now'; if(s<3600) return Math.max(1,Math.round(s/60))+'m'; if(s<86400) return Math.round(s/3600)+'h'; if(s<604800) return Math.round(s/86400)+'d'; return Math.round(s/604800)+'w'; }
function agoLong(ts){ const s = Math.max(0,(now()-ts)/1000); if(s<60) return 'just now'; if(s<3600){ const m=Math.round(s/60); return m+'m ago'; } if(s<86400){ return Math.round(s/3600)+'h ago'; } const d=Math.round(s/86400); return d<7 ? d+'d ago' : Math.round(d/7)+'w ago'; }
function clock(ts){ const d=new Date(ts), t=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}); const today=new Date(); if(d.toDateString()===today.toDateString()) return t; const y=new Date(today-86400000); if(d.toDateString()===y.toDateString()) return 'Yesterday '+t; return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+', '+t; }
function richText(text){ // @mentions colored, safe
  const frag = document.createDocumentFragment(); const parts = String(text).split(/(@[a-z0-9._]{2,30})/gi);
  parts.forEach((p,i)=>{ if(i%2){ const s=h('span',{class:'mention',role:'link',tabindex:'0'},p); s.addEventListener('click',e=>{ e.stopPropagation(); const u=p.slice(1).toLowerCase().replace(/\.$/,''); if(PBYU[u]) UI.openPersona(PBYU[u].id); else if(u===S.me.u) UI.tab('profile'); }); frag.append(s); } else if(p) frag.append(p); });
  return frag;
}
function assetURL(id){ return '/_blob/'+id; }
function cleanText(t, max=400){ return String(t||'').replace(/\s+\n/g,'\n').replace(/^["“”']+|["“”']+$/g,'').trim().slice(0,max); }

// ───────────────────────── people & avatars ─────────────────────────
let FACES = [], FLOWERS = [], FACE_BY = {}, STRANGER_FACES = [];
const FEM = /^(its[._]?)?(sofi|sophi|lena|julia|jade|priya|ines|sena|nour|femke|kels|sarah|jess|leah|nina|bryony|elvina|luna|emma|mia|ava|lily|ella|chloe|zoe|grace|amy|kate|anna|maria|laura|lisa|eva|hannah|sara|isla|ruby|maya|olivia|ellie|lucy|amber|jasmine|aaliyah|bella|nadia|yasmin|lara|lea|noor|fatima|elif|lotte|nora|ivy|alice|megan|holly|katie|xoxo|girl|princess|babe)/i;
const MAS = /^(its[._]?)?(k3vin|kevin|marcus|dxnny|danny|mo[._]|thiago|benji|oskar|ruben|tom|bart|mikey|mike|big[._]dre|tomasz|kaito|jake|josh|liam|noah|ethan|ryan|adam|omar|ali|sam_|jay|chris|matt|nick|luke|leo|max|ben|dan|joe|alex[._]b|tyler|kyle|jordan|mason|lucas|dylan|connor|aiden|zack|zach|bro|boy|king|guy)/i;
function nameGender(u){ u = String(u||'').toLowerCase(); if(FEM.test(u)) return 'f'; if(MAS.test(u)) return 'm'; return null; }
function personOf(u){
  u = String(u||'').replace(/^@/,'').toLowerCase();
  if(S && S.me && u === S.me.u) return {u, name:S.me.name, me:true};
  const p = PBYU[u]; if(p){ const custom = S && S.pav && S.pav[p.id]; return {u:p.u, name:p.name, p, img: custom ? assetURL(custom) : (p.face?`img/a/${p.face}.jpg`:null), ver:p.ver, grad:STRANGER_COLORS[hash(p.u)%STRANGER_COLORS.length]}; }
  const hh = hash(u); const kind = hh%20; const pool = STRANGER_FACES.filter(f=>!(S && S.me && S.me.avatar && S.me.avatar.f===f));
  const g = nameGender(u); const gp = pool.filter(f => { const x = FACE_BY[f]; return x && x.gender === g; });
  if(g && kind < 13 && gp.length) return {u, img:`img/a/${gp[hh%gp.length]}.jpg`};
  if(kind < 13) return {u, grad:STRANGER_COLORS[hh%STRANGER_COLORS.length]};
  if(kind < 17) return {u, grad:STRANGER_COLORS[hh%STRANGER_COLORS.length]};
  return {u};
}
function avatar(person, size, opt={}){
  const box = h('div',{class:'av'+(opt.ring?' ring':'')+(opt.seen?' seen':''),style:{width:size+'px',height:size+'px'}});
  const target = opt.ring ? box.appendChild(h('div',{class:'inner'})) : box;
  const fill = () => {
    if(person.me){ const a=S.me.avatar; if(a && a.d){ target.append(h('img',{src:a.d,alt:''})); return; } if(a && a.f){ target.append(h('img',{src:`img/a/${a.f}.jpg`,alt:''})); return; } if(a && a.g!=null){ const [c1,c2]=STRANGER_COLORS[a.g%STRANGER_COLORS.length]; target.append(h('div',{class:'ph',style:{background:`linear-gradient(135deg,${c1},${c2})`,fontSize:(size*.42)+'px'}},initials(S.me.name||S.me.u))); return; } }
    if(person.img){ const im=h('img',{src:person.img,alt:'',loading:'lazy','data-u':person.u||''}); im.onerror=()=>{ im.remove(); fallback(); }; target.append(im); return; }
    fallback();
  };
  const fallback = () => { if(person.grad){ target.append(h('div',{class:'ph',style:{background:`linear-gradient(135deg,${person.grad[0]},${person.grad[1]})`,fontSize:(size*.42)+'px'}},initials(person.name||person.u))); } else { const d=h('div',{class:'ph',style:{color:'var(--faint)'}}); d.append(icon('user')); target.append(d); } };
  fill(); return box;
}
function initials(s){ return String(s||'?').replace(/[._]/g,' ').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase() || '?'; }
function unameEl(person, extra){ const el=h('span',{class:'uname'},h('span',{class:'t'},person.u)); if(person.ver){ const v=icon('verified','verified'); v.style.color='var(--link)'; el.append(v);} if(extra) el.append(extra); return el; }

// ───────────────────────── storage (private per viewer) ─────────────────────────
const Store = {
  mode:'memory', db:null, uid:null, mem:{}, timers:{}, writing:{}, dirty:{},
  async init(){
    try{
      if(window.claude && typeof window.claude.use === 'function'){
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        const id = user ? await user.id() : null;
        if(db && id){
          const snap = await Promise.race([db.collection('data/users/'+id).get(), sleep(10000).then(()=>null)]);
          if(snap){ this.db=db; this.uid=id; snap.docs.forEach(d=>{ this.mem[d.id]=JSON.parse(JSON.stringify(d.data()||{})); }); this.mode='db'; return; }
        }
      }
    }catch(e){ console.warn('db unavailable', e); }
    try{ const idx = JSON.parse(localStorage.getItem('mirage.idx')||'[]'); idx.forEach(k=>{ const v=localStorage.getItem('mirage.d.'+k); if(v) this.mem[k]=JSON.parse(v); }); this.mode='local'; }catch(e){ this.mode='memory'; }
  },
  get(id){ return this.mem[id]; },
  ids(prefix){ return Object.keys(this.mem).filter(k=>k.startsWith(prefix)); },
  put(id, data, delay=800){ this.mem[id]=data; clearTimeout(this.timers[id]); this.timers[id]=setTimeout(()=>this.flush(id), delay); },
  async flush(id){
    if(this.writing[id]){ this.dirty[id]=true; return; }
    const data = this.mem[id]; if(data===undefined) return;
    this.writing[id]=true;
    try{
      if(this.mode==='db') await this.db.doc('data/users/'+this.uid+'/'+id).set(JSON.parse(JSON.stringify(data)));
      else if(this.mode==='local'){ localStorage.setItem('mirage.d.'+id, JSON.stringify(data)); this.saveIdx(); }
    }catch(e){ console.warn('save failed', id, e);
      if(this.mode==='db' && e && e.code==='invalid_argument' && JSON.stringify(data).length < 240000){ this.mode='local'; this.writing[id]=false; Object.keys(this.mem).forEach(k=>this.put(k,this.mem[k],50)); return; }
      if(e && e.code==='quota_exceeded') UI.pill('Storage is full. Delete a few posts from your profile.'); else if(e && e.code==='invalid_argument') UI.pill('This post is too big to save.'); else if(e && e.name==='QuotaExceededError') UI.pill('Your browser storage is full.'); }
    this.writing[id]=false;
    if(this.dirty[id]){ this.dirty[id]=false; this.flush(id); }
  },
  saveIdx(){ try{ localStorage.setItem('mirage.idx', JSON.stringify(Object.keys(this.mem))); }catch(e){} },
  async del(id){ delete this.mem[id]; clearTimeout(this.timers[id]);
    try{ if(this.mode==='db') await this.db.doc('data/users/'+this.uid+'/'+id).delete(); else if(this.mode==='local'){ localStorage.removeItem('mirage.d.'+id); this.saveIdx(); } }catch(e){} },
  async wipe(){ for(const k of Object.keys(this.mem)) await this.del(k); },
};

// ───────────────────────── Claude ─────────────────────────
const AI = {
  sample:null, off:false, warm:false, limits:null, told:false,
  async init(){ try{ if(window.claude && typeof window.claude.use==='function') this.sample = await claude.use('sample'); }catch(e){} if(!this.sample){ this.off=true; return; } try{ this.limits = await this.sample.limits(); }catch(e){} },
  get ok(){ return !!this.sample && !this.off; },
  get images(){ return !!(this.limits && this.limits.images); },
  tier(){ return (S.settings && S.settings.tier) || 'quick'; },
  fail(e){
    const c = e && e.code;
    if(['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed'].includes(c)){ this.off=true; if(!this.told){ this.told=true; UI.pill('The AI people are off. You\'re seeing default replies.'); } }
    else if(c==='rate_limited'){ UI.pill(e.reason==='usage_limit' ? 'You hit your Claude usage limit. The AI people are taking a break.' : 'Slow down: too many AI requests at once. Try again in a bit.'); }
    else if(c==='session_expired'){ UI.pill('Sign in to Claude again so the AI people can reply.'); }
  },
  calls:[], count(){ const t=now(); this.calls = this.calls.filter(x=>t-x<3600000); this.calls.push(t); },
  async text(input, opts={}){ if(!this.ok) throw {code:'off'}; this.count(); try{ const r = await this.sample(input, Object.assign({modelTier:this.tier(), cache:false}, opts)); this.warm=true; return r.text; }catch(e){ this.fail(e); throw e; } },
  async json(input, opts={}){ if(!this.ok) throw {code:'off'}; this.count(); try{ const r = await this.sample.json(input, Object.assign({modelTier:this.tier(), cache:false}, opts)); this.warm=true; return r; }catch(e){ this.fail(e); throw e; } },
};

// ───────────────────────── prompts ─────────────────────────
const PR = {
  lang(){ return 'Everyone writes in English: casual, online, the way people really type on Instagram. The little foreign words in someone\'s style are fine.'; },
  person(p){ return `@${p.u} — ${p.name.split(' ')[0]} (${p.g==='f'?'woman':'man'}, ${p.age}, ${p.city}): ${p.v}. Voice: ${p.ty}`; },
  cast(ids){ return ids.map(id=>this.person(PBY[id])).join('\n'); },
  castFor(authorId, n=10){ const set = new Set(); if(authorId && PBY[authorId]){ set.add(authorId); (PBY[authorId].v.match(/@[a-z0-9._]+/g)||[]).forEach(m=>{ const p=PBYU[m.slice(1)]; if(p) set.add(p.id); }); }
    shuffle(PERSONAS.map(p=>p.id)).forEach(id=>{ if(set.size<n) set.add(id); }); return [...set]; },
  me(){ return `@${S.me.u} (${S.me.name})${S.me.bio?`, bio: "${S.me.bio.replace(/\n/g,' / ')}"`:''}`; },
  STYLE: `WHAT REAL COMMENTS LOOK LIKE (match the energy, never copy these exact lines):
"the confession disguised as an accusation" · "nah this caption is wild 😭" · "you owe me money then cause no" · "why are you putting this on my feed bro" · "i just need the game to drop already man" · "bro is projecting so hard right now" → reply "@that.guy literally caught in 4k" → reply "dont ever speak for me again" · "💀💀💀" · "we got callouts before the actual drop" · "@bartwilliam_740 this is literally you" · "@jess.xo_22 😭😭"
RULES
- Almost everyone on the app is 19–26. Write like twenty-somethings online, never like a brand, a teacher or a parent.
- EVERY PERSON SOUNDS DIFFERENT. Cast members write exactly in their own "Voice" and personality; never give everyone the same slang. Words like "bro", "mate", "fr", "ngl" belong only to people whose voice uses them. A sweet person stays sweet, a deadpan person stays deadpan, an ALL CAPS person writes in caps.
- Invented strangers: pick a username that fits who they are, and let their comment match that person.
- SHORT. Most comments are 2–8 words, max 14. Some are 1 word or only emoji. Never two full sentences.
- Never describe or explain the photo ("What a beautiful sunset with vibrant colors" is banned). React like a person: a callout, a joke, a dry observation about the caption, a roast, hype, thirst ("ok who allowed this 👀"), an off-topic tangent, a question that goes nowhere.
- People tag their friends: some comments are just a tag plus a few words or an emoji. Invent realistic handles with numbers and underscores (like @bartwilliam_740, @jess.xo_22, @mikey.b_09). Cast members also tag each other by their handles.
- Mostly lowercase, little punctuation, the odd typo. Emoji like real people (😭 💀 🔥 🫠 👀 🙏), not in every comment.
- No hashtags, no "Love this!", "Great shot!", "Stunning!", no compliments that sound written by AI, nobody mentions AI.
- PG-13: no slurs, no sexual content, no hate.`,

  photo(post){ return photoDesc(post); },
  author(post){ if(post.by==='me') return `the human user ${this.me()}`; const p=PBY[post.by]; return this.person(p); },
};
function photoDesc(post){ const i = post.img||{};
  if(i.t==='face'){ const f = FACE_BY[i.f] || {}; const p = PBY[post.by]; return `a selfie / portrait of ${p?p.name.split(' ')[0]:'them'}${f.look?': '+f.look:''}`; }
  if(i.t==='fl'){ const f = FLOWERS.find(x=>x.id===i.f); return 'photo of flowers'+(f&&f.desc?': '+f.desc:''); }
  if(i.t==='sc'){ return SCENE_DESC[i.k] + (i.k==='neon'&&i.x?` that says "${i.x}"`:''); }
  if(i.t==='up') return (post.imgNote || 'a photo the user uploaded') + (post.mediaNote ? ` (${post.mediaNote})` : '');
  if(i.t==='lib'){ const l = LIB.find(x=>x.aid===i.a); return l && l.desc ? l.desc : 'a candid realistic photo'; }
  return 'a photo'; }

// ───────────────────────── state ─────────────────────────
let S = null;       // persisted profile/world doc
let LIB = [];       // shared photo library (owner uploads)
let FEED = [];      // persisted feed posts
let MINE = [];      // my posts
let CHATS = {};     // pid → chat
const SESSION = { deck:[], pposts:{}, explore:null, batching:false };
function saveS(){ Store.put('state', S); }
function saveFeed(){ Store.put('feed', {posts: FEED.slice(0,70)}, 1500); }
function savePost(p){ Store.put('post_'+p.id, p); }
function saveChat(pid){ Store.put('chat_'+pid, CHATS[pid]); }
function affOf(pid){ return Math.max(0, Math.min(100, (S.aff[pid] ?? PBY[pid].aff))); }
function bumpAff(pid, d){ if(!PBY[pid]) return; S.aff[pid] = Math.max(0, Math.min(100, affOf(pid) + d)); saveS(); }
function relLog(pid, line){ (S.log[pid] ||= []).push(line.slice(0,180)); if(S.log[pid].length>8) S.log[pid].shift(); }
function level(pid){ const a = affOf(pid), p = PBY[pid], fl = p.flirt>=.5;
  if(a>=92) return fl?{k:'love',nl:'In love',em:'❤️‍🔥'}:{k:'bff',nl:'Best friends',em:'🫶'};
  if(a>=80) return fl?{k:'crush',nl:'Crush',em:'💕'}:{k:'bff',nl:'Best friends',em:'🫶'};
  if(a>=60) return {k:'close',nl:'Close',em:'🤞'};
  if(a>=40) return {k:'friends',nl:'Friends',em:'✌️'};
  if(a>=20) return {k:'known',nl:'Acquaintances',em:''};
  return {k:'new',nl:'Strangers',em:''}; }
function followerCount(){ let n = Object.values(S.followers).filter(t=>t<=now()).length; MINE.forEach(p=>{ n += Math.round(curve(p, p.folGain||0)); }); return n; }
function curve(p, fin){ const t = Math.max(0,(now()-p.at)/1000); return fin*(1-Math.exp(-t/(p.tau||120))); }
function likesOf(p){ if(p.by!=='me') return p.likes + (p.liked?1:0); return Math.round(curve(p, p.fin||0)) + (p.liked?1:0); }
function visibleComments(p){ return (p.com||[]).filter(c=>c.at<=now()); }
function commentCount(p){ if(p.by!=='me') return Math.max(p.ncom, countAll(p.com||[])); const vis = countAll(visibleComments(p).map(c=>({...c,rep:(c.rep||[]).filter(r=>r.at<=now())}))); return vis; }
function countAll(list){ return list.reduce((n,c)=>n+1+(c.rep?c.rep.filter(r=>r.at<=now()).length:0),0); }

// ───────────────────────── posts ─────────────────────────
function kindsOf(p){ return [...new Set(p.c.map(c=>c[0]))]; }
function imgFor(p, kind){
  if(kind==='lib' || (kind==='selfie' && Math.random()<.5)){ const mine = LIB.filter(l=>l.pid===p.id); if(mine.length) return {t:'lib', a:pickA(mine).aid}; }
  if(kind==='selfie'){ const f = FACE_BY[p.face]; const opts = [p.face, ...((f&&f.variants)||[])].filter(Boolean); return opts.length ? {t:'face', f:pickA(opts)} : {t:'sc', k:'city', s:randi(1,1e6)}; }
  if(kind==='flower'){ return FLOWERS.length ? {t:'fl', f:pickA(FLOWERS).id} : {t:'sc', k:'sky', s:randi(1,1e6)}; }
  return {t:'sc', k:kind, s:randi(1,1e6), x: kind==='neon' ? pickA(p.nw || ['open late']) : undefined};
}
function makePost(pid, kind, cap, at){
  const p = PBY[pid]; const viral = Math.random() < .08 ? 2 : 0;
  let likes = Math.round(p.fol * rand(.012,.055) + randi(3,40)); if(viral) likes = Math.round(Math.max(likes*rand(12,60), rand(150000,2600000)));
  return { id:uid('p'), by:pid, img:imgFor(p, kind), kind, cap, at: at || now()-randi(5,600)*60000, likes, ncom: Math.round(likes*rand(.006,.025))+randi(2,12), viral, liked:false, saved:false, com:null, prev:null };
}
function buildDeck(){
  const used = new Set(S.usedCaps||[]); const w = {}; PERSONAS.forEach(p=>w[p.id]=1); (S.me.interests||[]).forEach(i=>(INTEREST_P[i]||[]).forEach(id=>w[id]+=1.6));
  const items = []; PERSONAS.forEach(p=>p.c.forEach((c,ci)=>{ const key=p.id+':'+ci; items.push({pid:p.id, ci, key, score: Math.random()*w[p.id] + (used.has(key)?-5:0)}); }));
  items.sort((a,b)=>b.score-a.score);
  // avoid the same person twice in a row
  const out=[]; while(items.length){ let i = items.findIndex(x=>!out.length || x.pid!==out[out.length-1].pid); if(i<0) i=0; out.push(items.splice(i,1)[0]); }
  SESSION.deck = out;
}
function nextPosts(n, startAt){
  const res = []; let t = startAt;
  for(let i=0;i<n;i++){
    t -= randi(30, 70)*60000;
    let item = SESSION.deck.shift(), post;
    if(LIB.length && Math.random() < .45){ const lp = libPost(t); if(lp){ if(item) SESSION.deck.unshift(item); res.push(lp); continue; } }
    if(item){ const p = PBY[item.pid], [k,cap] = p.c[item.ci]; post = makePost(item.pid, k, cap, t); (S.usedCaps ||= []).push(item.key); if(S.usedCaps.length>200) S.usedCaps.splice(0,50); }
    else { const p = weightedPersona(); const k = pickA(kindsOf(p)); post = makePost(p.id, k, null, t); post.capPending = true; post.cap = pickA(p.c.filter(c=>c[0]===k))[1]; }
    res.push(post);
  }
  return res;
}
function libPost(at){
  S.libShown ||= {}; const fresh = LIB.filter(x=>now()-(S.libShown[x.aid]||0) > 50*60000);
  if(!fresh.length) return null;
  if(!SESSION.libq || !SESSION.libq.length) SESSION.libq = shuffle(fresh.slice());
  let l = SESSION.libq.shift(); while(l && now()-(S.libShown[l.aid]||0) <= 50*60000) l = SESSION.libq.shift(); if(!l) return null;
  S.libShown[l.aid] = now(); let p = PBY[l.pid];
  if(!p){ const pool = PERSONAS.filter(x=> !l.g || l.g==='none' || x.g===l.g); p = pickA(pool.length?pool:PERSONAS); }
  const post = makePost(p.id, 'lib', l.cap || pickA(p.c)[1], at); post.img = {t:'lib', a:l.aid}; post.kind='lib';
  if(l.cap && SESSION.libUsed && SESSION.libUsed[l.aid]){ post.capPending = true; } (SESSION.libUsed ||= {})[l.aid]=1;
  return post; }
function weightedPersona(){ const pool=[]; PERSONAS.forEach(p=>{ pool.push(p); (S.me.interests||[]).forEach(i=>{ if((INTEREST_P[i]||[]).includes(p.id)) pool.push(p); }); }); return pickA(pool); }
function personaPosts(pid){
  if(SESSION.pposts[pid]) return SESSION.pposts[pid];
  const p = PBY[pid]; const fromFeed = FEED.filter(x=>x.by===pid); const caps = new Set(fromFeed.map(x=>x.cap));
  const extra = []; let t = now() - randi(1,30)*3600000;
  p.c.forEach(([k,cap])=>{ if(!caps.has(cap)){ t -= randi(20,120)*3600000; extra.push(makePost(pid,k,cap,t)); } });
  for(let i=0;i<4;i++){ t -= randi(30,200)*3600000; const k=pickA(kindsOf(p)); const pp = makePost(pid,k,pickA(p.c.filter(c=>c[0]===k))[1],t); pp.cap = ''; pp.old=true; extra.push(pp); }
  LIB.filter(l=>l.pid===pid).forEach(l=>{ t -= randi(10,90)*3600000; const pp = makePost(pid,'lib',l.cap||pickA(p.c)[1],t); pp.img={t:'lib',a:l.aid}; extra.push(pp); });
  SESSION.pposts[pid] = [...fromFeed, ...extra].sort((a,b)=>b.at-a.at); return SESSION.pposts[pid];
}
function findPost(id){ return FEED.find(p=>p.id===id) || MINE.find(p=>p.id===id) || Object.values(SESSION.pposts).flat().find(p=>p.id===id) || (SESSION.explore||[]).find(p=>p.id===id); }

// ───────────────────────── comments ─────────────────────────
function addGeneratedComment(post, raw, opts={}){
  const u = String(raw.u||'').replace(/^@/,'').toLowerCase().replace(/[^a-z0-9._]/g,'').slice(0,30); const t = cleanText(raw.t, 300);
  if(!u || !t || (u===S.me.u)) return null;
  if(post.by!=='me' && u===PBY[post.by].u && !raw.to && Math.random()<.5) raw.to = null;
  const base = opts.at || (post.by==='me' ? post.at + (Number(raw.d)||randi(10,120))*1000 : post.at + Math.random()*(now()-post.at));
  const likeBase = post.viral ? 4000 : Math.max(3, likesOf(post)*.02);
  const c = { id:uid('c'), u, t, at: Math.round(base), l: Math.floor(Math.pow(Math.random(),3)*likeBase), lk:false, rep:[] };
  post.com ||= [];
  const to = raw.to ? String(raw.to).replace(/^@/,'').toLowerCase() : null;
  if(to){ const parent = [...post.com].reverse().find(x=>x.u===to) || post.com.find(x=>x.rep.some(r=>r.u===to));
    if(parent){ c.at = Math.max(c.at, parent.at + randi(30,900)*1000); if(post.by!=='me') c.at = Math.min(c.at, now()-randi(5,60)*1000); if(opts.at) c.at = opts.at; c.l = Math.floor(c.l*.3); parent.rep.push(c); return c; } }
  post.com.push(c); return c;
}
function parseLines(buf, onObj){ const lines = buf.split('\n'); const rest = lines.pop(); for(const line of lines){ const s=line.trim().replace(/^```(json)?|```$/g,'').replace(/,$/,''); if(!s.startsWith('{')) continue; try{ onObj(JSON.parse(s)); }catch(e){} } return rest; }

async function generateComments(post, onAdd, more=false){
  const n = more ? 10 : (post.viral ? 15 : randi(9,12));
  if(!AI.ok){ fallbackComments(post, n).forEach(c=>{ addGeneratedComment(post,c); }); onAdd && onAdd(); return; }
  const existing = more ? (post.com||[]).slice(-14).map(c=>`@${c.u}: ${c.t}`).join('\n') : '';
  const cast = PR.castFor(post.by==='me'?null:post.by, 10);
  const prompt = `You write the comment section of a post on Mirage, an Instagram-like app where every account is an AI persona except one human user.
POST BY: ${PR.author(post)}
PHOTO: ${photoDesc(post)}
CAPTION: "${post.cap||''}"
REACH: ${post.viral===2 ? `VIRAL (${fmtN(likesOf(post))} likes). About 70% of comments are random strangers with realistic invented usernames (style: dhaze, pyjamas.ys, lunardreams, elvinasdisk, bryonyinlayers, k3vin.mp4; invent new ones), people arriving from explore, ratio attempts, someone tagging a friend.` : `normal (${fmtN(likesOf(post))} likes). About half of the comments are random strangers with realistic invented usernames (style: dhaze, pyjamas.ys, lunardreams, bryonyinlayers; invent new ones), the rest from the cast.`}
THE HUMAN USER: ${PR.me()}${post.by==='me' ? ' is the author; they do not comment.' : '. They do not comment here; you may @mention them once at most.'}
CAST (they know each other; keep their beefs, crushes and typing styles consistent):
${PR.cast(cast)}
LANGUAGE: ${PR.lang()}
${PR.STYLE}
${more ? `These comments already exist, don't repeat them:\n${existing}\nWrite ${n} MORE comments, mostly new people; a few may reply to existing ones.` : `Write ${n} comments with 2–4 short reply threads (real back-and-forth).${post.by!=='me' ? ' The post author replies to one or two comments.' : ''}`}
OUTPUT: one JSON object per line, nothing else, no code fence:
{"u":"username","t":"comment text","to":null}
For a reply, "to" is the username of the top-level comment it belongs to, and the text usually starts with @someone.`;
  let buf = '', got = 0;
  try{
    await AI.text(prompt, { onText: ({delta}) => { buf = parseLines(buf + delta, o => { if(addGeneratedComment(post,o)){ got++; onAdd && onAdd(); } }); } });
    parseLines(buf+'\n', o => { if(addGeneratedComment(post,o)){ got++; onAdd && onAdd(); } });
  }catch(e){ if(!got){ fallbackComments(post, n).forEach(c=>addGeneratedComment(post,c)); onAdd && onAdd(); } }
}
function fallbackComments(post, n){
  const out = []; const pool = shuffle(FB.en.slice());
  for(let i=0;i<n;i++){ const p = pickA(PERSONAS.filter(x=>x.id!==post.by)); const u = Math.random()<.5 ? p.u : pickA(FB.strangers);
    const t = Math.random()<.15 ? '@'+pickA(FB.tags)+' '+pickA(['😭😭','this is you','look','💀','lmaooo']) : pool[i%pool.length]; out.push({u, t, to:null, d: randi(5,200)}); }
  if(out.length>3){ if(out[2].u===out[1].u) out[2].u = pickA(FB.strangers.filter(x=>x!==out[1].u)); out[2].to = out[1].u; out[2].t = '@'+out[1].u+' '+pickA(FB.reply); }
  return out;
}

// ───────────────────────── feed previews (2 top comments per post) ─────────────────────────
async function fillPreviews(posts){
  if(SESSION.batching || !AI.ok || !AI.warm) return; if(now()-(SESSION.lastBatch||0) < 25000 || AI.calls.length > 40) return; SESSION.lastBatch = now(); const todo = posts.filter(p=>!p.prev && !p.prevBusy).slice(0,6); if(!todo.length) return;
  SESSION.batching = true; todo.forEach(p=>p.prevBusy=true);
  const cast = PR.castFor(null, 12);
  const list = todo.map((p,i)=>`${i}. by @${PBY[p.by].u} — photo: ${photoDesc(p)} — cap: ${p.capPending?'WRITE':`"${p.cap}"`}${p.viral?` — VIRAL (${fmtN(p.likes)} likes): comments from strangers`:''}`).join('\n');
  const prompt = `Write content for ${todo.length} posts on Mirage (an Instagram-like app where every account is an AI persona).
For each post: if cap is WRITE, write a short natural caption in the author's voice (no hashtags). Then write the 2 top comments from OTHER people (cast members or invented strangers with realistic usernames like dhaze, pyjamas.ys, lunardreams), reacting to that specific caption/photo.
POSTS:
${list}
CAST:
${PR.cast(cast)}
LANGUAGE: ${PR.lang()}
${PR.STYLE}
Return ONLY a JSON array: [{"i":0,"cap":"only if it was WRITE","c":[{"u":"username","t":"text"},{"u":"username","t":"text"}]}]`;
  try{ const arr = await AI.json(prompt); if(Array.isArray(arr)) arr.forEach(o=>{ const p = todo[Number(o.i)]; if(!p) return; if(p.capPending && o.cap){ p.cap = cleanText(o.cap,220); p.capPending=false; } if(Array.isArray(o.c)) p.prev = o.c.slice(0,2).map(c=>({u:String(c.u||'').replace(/^@/,'').toLowerCase().slice(0,30), t:cleanText(c.t,200)})).filter(c=>c.u&&c.t); });
    todo.forEach(p=>{ p.prevBusy=false; UI.refreshPostBits(p); }); saveFeed();
  }catch(e){ todo.forEach(p=>{ p.prevBusy=false; p.prev = p.prev||[]; }); }
  SESSION.batching = false;
}

// ───────────────────────── my posts: reactions over time ─────────────────────────
function rollReach(){ const n = MINE.length, r = Math.random();
  // a new account doesn't go viral: no chance on the first 3 posts, then it slowly grows (max 7%)
  const pv = n < 3 ? 0 : Math.min(.07, .01 + (n-3)*.006); const pb = n === 0 ? .12 : Math.min(.3, .15 + n*.01);
  return r < pv ? 2 : r < pv+pb ? 1 : 0; }
async function publish(post, blobs){
  blobs = (blobs||[]).filter(Boolean); if(AI.limits && AI.limits.images) blobs = blobs.slice(0, AI.limits.images.maxCount||5); const imageBlob = AI.images && blobs.length ? blobs : null;
  const fol = followerCount(); const reach = post.viral;
  post.fin = reach===2 ? Math.min(900000, Math.round(randi(2500, 30000) * (1 + fol/400))) : reach===1 ? Math.round(fol*rand(1.4,3) + randi(25,220)) : Math.round(fol*rand(.45,.9) + randi(6,30));
  post.tau = reach===2 ? rand(600,1100) : reach===1 ? rand(240,420) : rand(90,160);
  post.folGain = reach===2 ? Math.round(post.fin*rand(.02,.05)) : reach===1 ? Math.round(post.fin*rand(.02,.04)) : randi(0,3);
  post.com = []; MINE.unshift(post); FEED.unshift(post); savePost(post); saveFeed();
  const web = (AI.ok && post.cap && typeof webFacts==='function') ? await webFacts(post.cap) : '';
  // milestones
  if(reach){ for(const m of [1000,10000,100000,1000000]){ if(post.fin > m*1.05){ const t = -post.tau*Math.log(1-m/post.fin); addEvent({type:'milestone', at: post.at+Math.round(t*1000), postId:post.id, n:m}); } } }
  const nCom = reach===2 ? randi(18,22) : reach===1 ? randi(12,15) : randi(7,11);
  const nDm = reach===2 ? 3 : reach===1 ? 2 : randi(1,2);
  const span = reach===2 ? 420 : reach===1 ? 300 : 200;
  let data = null;
  if(AI.ok){
    const cast = PR.castFor(null, 12);
    const prompt = `Simulate how people react on Mirage (an Instagram-like app where everyone except the user is an AI persona) to a NEW post by the human user ${PR.me()}. They have ${fmtN(fol)} followers. Their interests: ${(S.me.interests||[]).join(', ')||'unknown'}.
PHOTO: ${imageBlob ? `the attached image${blobs.length>1?'s':''} (${post.mediaNote||'a photo'}). Look carefully and react to concrete details you actually see (people, outfit, place, objects, mood), the way people would, without describing it.` : photoDesc(post)}
CAPTION: "${post.cap||''}"
${web ? web+'\n' : ''}REACH: ${reach===2 ? 'this post is going VIRAL; most comments are random strangers with realistic invented usernames (style: dhaze, pyjamas.ys, lunardreams, bryonyinlayers), some cast members.' : reach===1 ? 'doing well beyond their followers; mix of strangers (realistic invented usernames like dhaze, pyjamas.ys, lunardreams) and cast.' : 'normal; mostly cast members plus a few strangers with realistic invented usernames.'}
CAST (they know each other; keep beefs, crushes and typing styles consistent):
${PR.cast(cast)}
LANGUAGE: ${PR.lang()}
${PR.STYLE}
Return ONLY JSON:
{"comments":[{"u":"username","t":"text","to":null,"d":35}],"likers":["cast usernames"],"dms":[{"u":"cast username","t":"message one\\nmessage two","d":90}],"note":"one-line description of the photo"}
- comments: ${nCom}, d = seconds after posting it appears, spread from 8 to ${span}. Include 2–3 reply threads ("to" = username of the top-level comment, text starts with @someone). The user never comments.
- likers: 4–9 cast usernames.
- dms: ${nDm} cast member(s) who slide into the user's DMs about this post the way a friend texts ("that caption is actually unhinged lol\\nare you actually excited or just trolling at this point"). 1–3 short messages split by \\n, d between 40 and 260.
- note: describe what is in the photo(s) in plain words for later reference (not shown to anyone).`;
    // the AI can be busy: try up to 3 times (now, after 25 s, after 70 s) before falling back to default comments
    for(let attempt = 0; attempt < 3 && !data; attempt++){ if(attempt) await sleep(attempt === 1 ? 25000 : 70000); try{ data = await AI.json(prompt, imageBlob ? {images:imageBlob} : {}); }catch(e){ data = null; if(e && (e.code === 'not_granted' || e.code === 'off')) break; } }
  }
  if(!data || typeof data!=='object') data = { comments: fallbackComments(post, nCom).map(c=>({...c, d:randi(8,span)})), likers: shuffle(PERSONAS.map(p=>p.u)).slice(0,randi(3,7)), dms: [] };
  if(data.note) post.imgNote = cleanText(data.note, 200);
  (Array.isArray(data.comments)?data.comments:[]).forEach(c=>{ const cm = addGeneratedComment(post, c); if(cm){ const pp = PBYU[cm.u]; addEvent({type:'comment', at:cm.at, postId:post.id, u:cm.u, text:cm.t}); if(pp){ bumpAff(pp.id, 1); relLog(pp.id, `you commented on their new post "${(post.cap||'').slice(0,60)}": "${cm.t.slice(0,80)}"`); } } });
  (Array.isArray(data.likers)?data.likers:[]).slice(0,12).forEach(u=>{ const p = PBYU[String(u).replace(/^@/,'').toLowerCase()]; if(!p) return; const at = post.at + randi(5, span)*1000; (post.likers ||= []).push({u:p.u, at}); bumpAff(p.id,1); relLog(p.id, `you liked their post "${(post.cap||'').slice(0,60)}"`);
    if(!S.followers[p.id] && Math.random()<.35){ S.followers[p.id] = at + randi(20,120)*1000; addEvent({type:'follow', at:S.followers[p.id], u:p.u}); } });
  { const scheduled = (post.likers||[]).some(l=>S.followers[PBYU[l.u]?.id] && S.followers[PBYU[l.u].id] > post.at); const pool = shuffle(PERSONAS.filter(p=>!S.followers[p.id]));
    const want = (scheduled?0:1) + (reach===2?3:reach===1?2:randi(0,1));
    pool.slice(0,want).forEach(p=>{ const at = post.at + randi(15, span)*1000; S.followers[p.id] = at; addEvent({type:'follow', at, u:p.u}); bumpAff(p.id,2); }); }
  (Array.isArray(data.dms)?data.dms:[]).slice(0,4).forEach(d=>{ const p = PBYU[String(d.u||'').replace(/^@/,'').toLowerCase()]; if(!p) return; const lines = cleanText(d.t, 600).split('\n').map(x=>x.trim()).filter(Boolean).slice(0,4); if(!lines.length) return; let at = post.at + Math.max(30, Number(d.d)||90)*1000; lines.forEach(l=>{ const m = msgFromLine(p.id, l); m.at = at; delete m.live; pushMsg(p.id, m); at += randi(2,7)*1000; }); relLog(p.id, `you DM'd them about their new post "${(post.cap||'').slice(0,60)}"`); });
  if(reach){ const strangers = shuffle(FB.strangers.slice()).slice(0,2); [0.25,0.6,1].forEach((f,i)=>{ const t=post.at+Math.round(span*1000*f)+i*60000; addEvent({type:'folmany', at:t, postId:post.id, u:strangers[i%2], frac:f}); }); }
  savePost(post); saveS(); UI.refreshAll();
}

// ───────────────────────── events / notifications ─────────────────────────
function addEvent(e){ e.id = e.id || uid('e'); S.events.push(e); S.events.sort((a,b)=>a.at-b.at); if(S.events.length>220) S.events.splice(0, S.events.length-220); saveS(); }
function dueEvents(){ return S.events.filter(e=>e.at<=now()); }
function unreadActivity(){ return dueEvents().filter(e=>e.at > (S.actSeen||0)).length; }

// ───────────────────────── chats ─────────────────────────
function chatOf(pid){ return CHATS[pid] ||= { pid, msgs:[], read:0 }; }
function pushMsg(pid, m){ const c = chatOf(pid); m.id = m.id||uid('m'); c.msgs.push(m); c.msgs.sort((a,b)=>a.at-b.at); if(c.msgs.length>160) c.msgs.splice(0,c.msgs.length-160); saveChat(pid); return m; }
function visibleMsgs(pid){ return chatOf(pid).msgs.filter(m=>m.at<=now()); }
function unreadChats(){ return Object.values(CHATS).filter(c=>c.msgs.some(m=>m.from==='them' && m.at<=now() && m.at>c.read)).length; }
function chatPrompt(pid, extra){
  const p = PBY[pid], lv = level(pid), a = affOf(pid), fl = p.flirt>=.5;
  const beh = { new:'You barely know them. Friendly but a little guarded, curious who they are.', known:'You know them a bit from the app. Casual and playful.', friends:'You are friends now. Joke around, share stuff about your day, tease them.',
    close: fl ? 'You are close and you are starting to catch feelings: light flirting, compliments, a bit shy about it.' : 'You are close friends: you text a lot, share personal things, care about them.',
    crush: 'You have a big crush on them: flirty, a bit nervous, obvious hints; you might ask them on a date (keep it sweet).', love:'You are in love with them: affectionate and sweet, you might tell them you love them.', bff:'They are your best friend: ride or die, inside jokes, brutally honest.' }[lv.k];
  const log = (S.log[pid]||[]).slice(-6).map(l=>'- '+l).join('\n');
  const d = new Date();
  return `You are ${p.name} (@${p.u}), ${p.age}, from ${p.city}, texting in DMs on Mirage, an Instagram-like app. You're chatting with the human user ${PR.me()}.
WHO YOU ARE: ${p.v}
HOW YOU TEXT: ${p.ty}
LANGUAGE: English, casual, the way you text.
YOUR RELATIONSHIP NOW: ${lv.nl} (vibe ${a}/100). ${beh}
WHAT HAPPENED BETWEEN YOU:
${log || '- nothing much yet'}
${extra||''}
It is ${d.toLocaleDateString('en-GB',{weekday:'long'})} ${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} where the user is.
TEXTING RULES: write like a real person on their phone. 1 to 3 short messages (most under 12 words), each on its own line. Never write paragraphs or explain things. No quotes, no names before lines, no stage directions, not an emoji in every line. Have your own life, opinions and moods; ask things back sometimes; don't act like an assistant. Never say you are an AI, a model or roleplaying unless they ask directly; then be playful ("babe everyone on this app is ai, that's the point"). PG-13: if they push for sexual content, deflect the way a real person would.
PHOTOS: you can send a photo by putting a line exactly like [photo: selfie] (kinds you can send: ${['selfie',...kindsOf(p).filter(k=>k!=='selfie')].join(', ')}). Only when it fits: they ask for a pic, you show where you are or what you're doing. Not every reply.
After your messages add one final line exactly like: ~vibe +2   (a number from -5 to +5: how this exchange changed how much you like them).`;
}
function splitReply(text){ const lines = String(text).split('\n').map(l=>l.trim()).filter(Boolean); let vibe = 0; const out=[];
  for(const l of lines){ const m = l.match(/^~\s*vibe\s*([+-]?\d+)/i); if(m){ vibe = Math.max(-5,Math.min(5,parseInt(m[1],10)||0)); continue; } if(l.startsWith('~')) continue; out.push(l.replace(/^(\*\*)?[A-Za-z.]+:\s+/,'').replace(/^["“]|["”]$/g,'')); }
  return { lines: out.slice(0,4), vibe }; }
function chatTurns(pid, extra){
  const msgs = visibleMsgs(pid).slice(-30); const turns = [{role:'user', content: chatPrompt(pid, extra) + '\n\nThe conversation so far follows. Their messages are user turns, yours are assistant turns.'}];
  let cur = null; for(const m of msgs){ const role = m.from==='me' ? 'user' : 'assistant'; const content = m.kind==='post' ? `[sent you a post by @${m.ref.u}: ${m.ref.desc}; caption "${m.ref.cap}"]${m.t?' '+m.t:''}` : m.kind==='story' ? `[replied to your story "${m.ref.st}"] ${m.t}` : m.kind==='img' ? (m.from==='me' ? `[sent you a photo${m.note?': '+m.note:''}]${m.t?' '+m.t:''}` : `[photo: ${m.pk||'photo'}]`) : m.t;
    if(cur && cur.role===role) cur.content += '\n'+content; else { cur = {role, content}; turns.push(cur); } }
  return turns; }
async function personaReply(pid, images){
  const vm = visibleMsgs(pid); const tail = []; for(let i=vm.length-1; i>=0 && vm[i].from==='me'; i--) if(vm[i].t) tail.unshift(vm[i].t);
  const web = (AI.ok && tail.length && typeof webFacts==='function') ? await webFacts(tail.join(' ')) : '';
  const turns = chatTurns(pid, web || undefined); if(turns[turns.length-1].role!=='user') turns.push({role:'user', content:'(they are waiting for you to say something)'});
  if(images && images.length && AI.images) turns[turns.length-1].content += '\n(The photo they just sent is attached. Look at it and react to what you actually see.)';
  let lines, vibe = 0;
  if(AI.ok){ try{ const t = await AI.text(turns, images && images.length && AI.images ? {images} : {}); ({lines, vibe} = splitReply(t)); }catch(e){ lines = null; } }
  if(!lines || !lines.length){ lines = [pickA(FB.dm)]; vibe = 1; }
  bumpAff(pid, vibe + .5);
  return lines;
}
async function personaOpens(pid, reason, delaySec=20){
  const p = PBY[pid]; let lines;
  if(AI.ok){ try{ const t = await AI.text([{role:'user', content: chatPrompt(pid, `WHY YOU'RE TEXTING: ${reason}`) + '\n\nWrite the first DM(s) you send them now.'}]); lines = splitReply(t).lines; }catch(e){} }
  if(!lines || !lines.length) lines = [pickA(['heyy','hii 👀','yo','hey you']), pickA(['saw you on my feed','ur new here right?','had to say hi'])];
  let at = now() + delaySec*1000; lines.forEach(l=>{ const m = msgFromLine(pid, l); m.at = at; delete m.live; pushMsg(pid, m); at += randi(2,6)*1000; });
}
