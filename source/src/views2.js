// ───────────────────────── images & video: storage + processing ─────────────────────────
const ImgStore = {
  assets:null,
  async init(){ try{ if(window.claude && typeof window.claude.use==='function') this.assets = await claude.use('assets'); }catch(e){} },
  async save(blob, dataUrl){
    if(this.assets){ try{ const r = await this.assets.upload(blob, {type:'image/jpeg'}); return {a:r.id}; }catch(e){ console.warn('asset upload failed', e); } }
    const id = uid('i'); Store.put('img_'+id, {d:dataUrl}, 50); return {d:id}; },
  url(ref){ if(!ref) return ''; if(ref.a) return assetURL(ref.a); if(ref.d){ const doc = Store.get('img_'+ref.d); return doc ? doc.d : ''; } return ''; },
};
async function loadBitmap(file){
  try{ if(window.createImageBitmap) return await createImageBitmap(file, {imageOrientation:'from-image'}); }catch(e){}
  return await new Promise((res, rej)=>{ const u = URL.createObjectURL(file); const im = new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=u; }); }
async function processImage(file, {aspect=null, max=1080, q=.84}={}){
  const bm = await loadBitmap(file); const W0 = bm.width, H0 = bm.height; let sx=0, sy=0, sw=W0, sh=H0;
  if(aspect){ const r = W0/H0; if(r > aspect){ sw = H0*aspect; sx = (W0-sw)/2; } else { sh = W0/aspect; sy = (H0-sh)/2; } }
  const scale = Math.min(1, max/Math.max(sw,sh)); const c = document.createElement('canvas'); c.width = Math.round(sw*scale); c.height = Math.round(sh*scale);
  c.getContext('2d').drawImage(bm, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const blob = await new Promise(r=>c.toBlob(r,'image/jpeg',q));
  const small = document.createElement('canvas'); const s2 = Math.min(1, 640/Math.max(c.width,c.height)); small.width=Math.round(c.width*s2); small.height=Math.round(c.height*s2); small.getContext('2d').drawImage(c,0,0,small.width,small.height);
  return { blob, dataUrl: small.toDataURL('image/jpeg', .72) }; }
async function videoFrames(file){
  const url = URL.createObjectURL(file); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  await new Promise((res, rej)=>{ v.onloadeddata = res; v.onerror = () => rej(new Error('video')); setTimeout(()=>rej(new Error('timeout')), 12000); });
  const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 1; const W = Math.min(720, v.videoWidth||720), H = Math.round((v.videoHeight||1280) * W / (v.videoWidth||720));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const frames = [];
  for(const f of [0.08, 0.5, 0.9]){ v.currentTime = Math.min(dur-0.05, dur*f); await new Promise(r=>{ v.onseeked = r; setTimeout(r, 3000); }); c.getContext('2d').drawImage(v,0,0,W,H); frames.push(await new Promise(r=>c.toBlob(r,'image/jpeg',.82))); }
  URL.revokeObjectURL(url); return { frames, duration: dur }; }
const _postImgSrc = postImgSrc;
postImgSrc = function(post){ const i = post.img||{}; if(i.t==='up' && i.r) return Promise.resolve(ImgStore.url(i.r)); if(i.t==='vid') return Promise.resolve(ImgStore.url(i.poster)); if(i.t==='lib') return Promise.resolve(assetURL(i.a)); return _postImgSrc(post); };

// carousel + video in the feed
const vidIO = 'IntersectionObserver' in window ? new IntersectionObserver(ents=>ents.forEach(e=>{ const v=e.target; if(e.isIntersecting && e.intersectionRatio>.6){ const p=v.play(); if(p&&p.catch) p.catch(()=>{}); } else v.pause(); }),{threshold:[0,.6,1]}) : null;
function mediaCarousel(post){
  const box = h('div',{class:'media car'}); const track = h('div',{class:'track',tabindex:'0','aria-label':'Post media'}); box.append(track);
  const items = post.media; let idx = 0;
  items.forEach((m,i)=>{ const slide = h('div',{class:'slide'});
    if(m.t==='vid'){ const v = h('video',{poster:ImgStore.url(m.poster), loop:true, playsinline:true, preload:'metadata', 'aria-label':'Video'}); v.muted = true; v.src = assetURL(m.a); slide.append(v);
      const mb = h('button',{class:'mute','aria-label':'Sound on or off'}, '🔇'); mb.onclick = e => { e.stopPropagation(); v.muted = !v.muted; mb.textContent = v.muted ? '🔇' : '🔊'; }; slide.append(mb); if(vidIO) vidIO.observe(v); }
    else { postImgSrc({img:m}).then(src=>{ if(src) slide.append(h('img',{src,alt:'Photo '+(i+1)+' of '+items.length,draggable:'false'})); }); }
    track.append(slide); });
  if(items.length > 1){
    const count = h('span',{class:'count'}, '1/'+items.length); const dots = h('div',{class:'dots'}, ...items.map((_,i)=>h('i',{class:i?'':'on'}))); box.append(count, dots);
    const go = i => { idx = Math.max(0, Math.min(items.length-1, i)); track.scrollTo({left: idx*track.clientWidth, behavior:'smooth'}); };
    const prev = h('button',{class:'navbtn l','aria-label':'Previous'},'‹'), next = h('button',{class:'navbtn r','aria-label':'Next'},'›'); prev.onclick=e=>{ e.stopPropagation(); go(idx-1); }; next.onclick=e=>{ e.stopPropagation(); go(idx+1); }; box.append(prev,next);
    track.addEventListener('scroll',()=>{ const i = Math.round(track.scrollLeft/Math.max(1,track.clientWidth)); if(i!==idx){ idx=i; count.textContent=(i+1)+'/'+items.length; [...dots.children].forEach((d,k)=>d.classList.toggle('on',k===i)); } },{passive:true});
    track.addEventListener('keydown',e=>{ if(e.key==='ArrowRight'){ e.preventDefault(); go(idx+1); } if(e.key==='ArrowLeft'){ e.preventDefault(); go(idx-1); } }); }
  return box; }

// ───────────────────────── photo library (owner uploads) ─────────────────────────
const PSCENE = {
  jaxon:['leaning on a matte black sports car in a parking garage at night','mirror selfie in a hotel gym, black tank top','sitting on a black leather couch in a high-rise apartment at dusk, grey hoodie, two coffee cups on the glass table'],
  wes:['standing in the desert at golden hour, open white shirt','moody close-up in a car at night, city light bokeh','walking down a palm-lined street in LA, sunglasses in hand'],
  cam:['laughing outside a London pub at night, friends blurred behind him','window seat on a red double-decker bus, rain outside','fresh haircut selfie in a barbershop'],
  kenji:['holding a film camera in a neon-lit Seattle alley in the rain','on a rooftop at night overlooking Seattle','inside a convenience store at 2am under fluorescent light'],
  yanis:['in a football shirt in a stadium crowd, flares behind him','on a Manchester street at night in a tracksuit with friends','in a club with red and blue lights'],
  jitse:['skateboarding in Portland at dusk','in a small coffee bar holding a flat white, knit sweater','flipping through vinyl in a record store'],
  marco:['on a terrace in Amalfi with an aperitivo, linen shirt','cooking pasta in a small London kitchen','on a vespa on a London street'],
  theo:['in the snow in Edinburgh in a wool coat, breath visible','reading in a window seat with a cup of tea','under the northern lights in Lapland'],
  dre:['gym selfie holding dumbbells, black t-shirt, floor-to-ceiling windows at night','running at sunrise in Atlanta','coaching someone in a gym'],
  lucas:['DJing in a dark club under red light, headphones on','on a London rooftop at 4am with friends','outside a club in London at night'],
  ravi:['at a desk with two laptops in a startup office at 11pm','cycling over a San Francisco hill in the fog','on stage at a startup demo day'],
  noah:['surfing at Bondi beach in a wetsuit','on the Harbour Bridge walk in Sydney at sunset','after football training on a wet pitch'],
  zara:['mirror selfie in a beige LA apartment, all-white outfit','on a Malibu beach at sunset','iced coffee in hand on Melrose Avenue'],
  lotte:['holding tulips at a flower market in Bristol','studying in a cosy room full of plants','by the harbour in Bristol at sunset'],
  mila:['surfing in San Diego, sun-kissed','walking through sand dunes at golden hour','on a pier in San Diego'],
  ava:['outfit check on a SoHo street, oversized blazer','mirror selfie in a fitting room','rainy New York street holding a coffee'],
  nina:['outside a Berlin techno club at sunrise, all black','in the U-Bahn at 6am wearing sunglasses','on a dance floor in smoke and red light'],
  sophie:['yoga pose on a mat in a bright studio','meditating on a mountain top at sunrise','with a matcha in a plant-filled café'],
  imani:['singing into a studio microphone with headphones on','on stage under a spotlight','glam selfie backstage'],
  hana:['photo booth style selfie in Los Angeles making a peace sign','in a cute café in Koreatown with a strawberry latte','at a concert holding a lightstick'],
  elif:['doing a client\'s makeup in her studio','glam selfie with a ring light reflection in her eyes','on a London street at golden hour'],
  chloe:['behind a camera on a tripod in the Rocky Mountains at sunrise','under the northern lights in Alaska','in a misty forest with a 50mm lens'],
  maya:['chaotic selfie at a gas station at night with an iced coffee','at a concert in Austin singing along','laughing in the driver\'s seat of her car'],
  emma:['with a horse in a meadow at sunset','in nursing scrubs making a peace sign','in the snow next to a horse in a blanket'],
};
function chatgptPrompt(p){ const f = FACE_BY[p.face]||{}; const scene = pickA(PSCENE[p.id]||['candid moment in the city']);
  return `Hyperrealistic candid photo, shot on an iPhone, posted on Instagram, 4:5 portrait. A ${p.age}-year-old ${p.g==='m'?'man':'woman'} named ${p.name.split(' ')[0]}${f.look?` (${f.look.replace(/,?\s*(blurred|plain|solid|muted|dark|pale|warm|bright|light)[^,]*background[^,]*/ig,'')})`:''}, ${scene}. Natural light, real skin texture, slight grain, unposed, no text, no watermark.`; }
const Library = {
  db:null, can:false,
  async init(){ try{ if(Store.mode==='db') this.db = Store.db; else if(window.claude && typeof window.claude.use==='function') this.db = await claude.use('db'); if(!this.db) return;
      const snap = await Promise.race([this.db.collection('library').get(), sleep(8000).then(()=>null)]); if(snap) LIB = snap.docs.map(d=>({...d.data(), aid:d.id})).filter(x=>x.aid); }catch(e){ console.warn('library', e); }
    this.can = !!ImgStore.assets && !!this.db; },
  async add(file, onStep, forcePid){
    const {blob} = await processImage(file, {aspect:.8, max:1200, q:.86}); onStep && onStep('Uploading…');
    const up = await ImgStore.assets.upload(blob, {type:'image/jpeg'}); onStep && onStep('Claude is looking at it…');
    let meta = {desc:'', g:'none', pid:forcePid||null, cap:'', kind:'scene'};
    if(AI.ok && AI.images){ try{ const fp = forcePid && PBY[forcePid];
      const r = await AI.json(`This photo goes into the feed of Mirage, an Instagram-like app where every account is an AI persona.${fp ? ` It is posted by @${fp.u} (${fp.v.split('.')[0]}).` : ' Decide who posts it.'}
CAST:
${PERSONAS.map(p=>`@${p.u} (${p.g==='m'?'man':'woman'}, ${p.age}, ${p.city}): ${p.v.split('.')[0]}`).join('\n')}
Return ONLY JSON: {"desc":"plain description: who, what they wear, where, light, mood (max 30 words)","gender":"m|f|none (main person in the photo; none if nobody)","persona":"${fp?fp.u:'username of the cast member whose look and vibe fit best (match gender)'}","kind":"selfie if a person is the subject, else scene","cap":"the caption they'd write: short, lowercase, their voice, no hashtags"}`, {images:[blob]});
      if(r && typeof r==='object'){ meta.desc = cleanText(r.desc,240); meta.g = ['m','f'].includes(r.gender)?r.gender:'none'; if(!forcePid){ const p = PBYU[String(r.persona||'').replace(/^@/,'').toLowerCase()]; meta.pid = p && (meta.g==='none' || p.g===meta.g) ? p.id : null; } meta.cap = cleanText(r.cap,220); meta.kind = r.kind==='selfie'?'selfie':'scene'; } }catch(e){} }
    if(!meta.pid){ const pool = PERSONAS.filter(p=>meta.g==='none'||p.g===meta.g); meta.pid = pickA(pool.length?pool:PERSONAS).id; }
    const doc = {...meta, at:now()}; await this.db.doc('library/'+up.id).set(doc); LIB.push({...doc, aid:up.id}); SESSION.libq = null; SESSION.pposts = {}; return {...doc, aid:up.id}; },
  async setPersona(aid, pid){ const l = LIB.find(x=>x.aid===aid); if(!l) return; l.pid = pid; SESSION.pposts = {}; try{ await this.db.doc('library/'+aid).update({pid}); }catch(e){ UI.pill('Saving failed.'); } },
  async remove(aid){ try{ await this.db.doc('library/'+aid).delete(); await ImgStore.assets.delete(aid); LIB = LIB.filter(x=>x.aid!==aid); Object.keys(S.pav||{}).forEach(k=>{ if(S.pav[k]===aid) delete S.pav[k]; }); saveS(); SESSION.libq=null; SESSION.pposts={}; }catch(e){ UI.pill('Deleting failed.'); } },
};
async function copyText(text, fallbackEl){ try{ await navigator.clipboard.writeText(text); UI.pill('Prompt copied. Paste it in ChatGPT.'); }catch(e){ if(fallbackEl){ fallbackEl.hidden=false; fallbackEl.value=text; fallbackEl.focus(); fallbackEl.select(); } UI.pill('Select the text and copy it.'); } }
function openLibrary(){
  UI.layer((full, close, rec)=>{
    let tab = 'photos';
    const render = () => { full.textContent='';
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'},h('h1',null,'Photo library'))));
      const tabs = h('div',{class:'seg',style:{margin:'10px 16px'}}, h('button',{class:tab==='photos'?'on':'',onclick:()=>{ tab='photos'; render(); }},`Photos (${LIB.length})`), h('button',{class:tab==='make'?'on':'',onclick:()=>{ tab='make'; render(); }},'Make with ChatGPT'));
      const sc = h('div',{class:'scroll'}); full.append(sc); sc.append(tabs);
      if(tab==='make'){
        const fb = h('textarea',{class:'promptbox',hidden:true,readonly:true,'aria-label':'Prompt'});
        sc.append(h('div',{class:'prof'}, h('p',{class:'small',style:{margin:'0 0 8px',fontSize:'13.5px'}},'ChatGPT makes hyperrealistic photos for free (a few per day). Copy a prompt, paste it in ChatGPT, save the photo, then add it under Photos with that person selected. Tip: also attach their profile picture in ChatGPT so the face stays the same.'), fb));
        PERSONAS.forEach(p=>{ const b = h('button',{class:'btn sm blue',onclick:()=>copyText(chatgptPrompt(p), fb)},'Copy prompt');
          sc.append(h('div',{class:'rowitem'}, avatar(personOf(p.u),48), h('div',{class:'mid'}, h('div',{class:'uname'},p.u), h('div',{class:'l2'},p.age+' · '+p.city)), b)); });
        return; }
      const who = h('select',{class:'tone',id:'lib-who','aria-label':'Who is in these photos'}, h('option',{value:''},'Claude picks who'), ...PERSONAS.map(p=>h('option',{value:p.id},'@'+p.u)));
      const file = h('input',{type:'file',accept:'image/*',multiple:true,hidden:true,id:'lib-file'});
      const status = h('div',{class:'small',style:{padding:'0 16px 10px'}});
      file.onchange = async () => { const files=[...file.files]; file.value=''; let i=0, ok=0; for(const f of files){ i++; try{ await Library.add(f, s=>status.textContent=`Photo ${i} of ${files.length}: ${s}`, who.value||null); ok++; }catch(e){ status.textContent = e && e.code==='quota_or_state' ? 'Storage for this app is full.' : 'A photo could not be uploaded.'; } } if(ok) status.textContent = `${ok} photo${ok>1?'s':''} added. They'll show up in the feed.`; draw(); };
      sc.append(h('div',{class:'prof'}, h('p',{style:{margin:'4px 0 12px',color:'var(--muted)'}},'Add realistic AI photos. Claude looks at each one, picks who posts it and writes the caption. When they have all been shown, they come back, but never within 50 minutes.'),
        h('div',{style:{display:'flex',gap:'8px',alignItems:'center',marginBottom:'10px'}}, h('span',{class:'small'},'Who\'s in them:'), who),
        h('button',{class:'btn primary big',onclick:()=>file.click(),disabled:!Library.can}, icon('image'), 'Add photos'), !Library.can ? h('div',{class:'small',style:{marginTop:'8px'}},'Only the owner of this app can add photos.') : null), status, file);
      const list = h('div'); sc.append(list);
      const draw = () => { list.textContent=''; if(!LIB.length){ list.append(h('div',{class:'empty'},'No photos yet.')); return; }
        LIB.slice().sort((a,b)=>b.at-a.at).forEach(l=>{ const sel = h('select',{class:'tone','aria-label':'Who posts this photo'}, ...PERSONAS.map(p=>h('option',{value:p.id,selected:p.id===l.pid},'@'+p.u)));
          sel.onchange = () => Library.setPersona(l.aid, sel.value);
          const isPfp = S.pav && S.pav[l.pid]===l.aid;
          const pfp = h('button',{class:'btn sm'+(isPfp?'':' blue')}, isPfp?'Profile photo ✓':'Use as profile photo'); pfp.onclick = () => { S.pav ||= {}; if(S.pav[l.pid]===l.aid) delete S.pav[l.pid]; else S.pav[l.pid] = l.aid; saveS(); draw(); UI.pill(S.pav[l.pid]?`New profile photo for @${PBY[l.pid].u}`:'Profile photo reset'); };
          const del = h('button',{class:'btn sm',onclick:()=>confirmSheet('Delete photo?','It disappears from the feed.','Delete',async()=>{ await Library.remove(l.aid); draw(); })},'Delete');
          list.append(h('div',{class:'rowitem',style:{alignItems:'flex-start'}}, h('div',{class:'thumb'},h('img',{src:assetURL(l.aid),alt:''})), h('div',{class:'mid'}, sel, h('div',{class:'l2',style:{whiteSpace:'normal',marginTop:'4px'}}, l.cap?('“'+l.cap+'”'):''), h('div',{style:{display:'flex',gap:'6px',marginTop:'8px',flexWrap:'wrap'}}, pfp, del)))); }); };
      draw(); };
    rec.refresh = render; render(); }); }

// ───────────────────────── inbox + chat ─────────────────────────
function lastMsg(pid){ const v = visibleMsgs(pid); return v[v.length-1]; }
function msgPreview(m){ if(!m) return ''; const pre = m.from==='me'?'You: ':''; if(m.kind==='img') return pre+'sent a photo'; if(m.kind==='post') return pre+'shared a post'; if(m.kind==='story') return pre+'replied to a story'; return pre+m.t; }
function openInbox(){
  UI.layer((full, close, rec)=>{
    const q = h('input',{type:'search',id:'inbox-q',placeholder:'Search',autocomplete:'off'});
    full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'},h('h1',null,S.me.u)), h('button',{class:'iconbtn','aria-label':'New message',onclick:newChatSheet},icon('pen'))));
    const sc = h('div',{class:'scroll'}); full.append(sc);
    const render = () => { sc.textContent=''; sc.append(h('div',{class:'search',style:{marginTop:'10px'}}, icon('search'), q));
      const term = q.value.trim().toLowerCase();
      const chats = Object.values(CHATS).filter(c=>visibleMsgs(c.pid).length).sort((a,b)=>(lastMsg(b.pid).at)-(lastMsg(a.pid).at)).filter(c=>!term || PBY[c.pid].u.includes(term) || PBY[c.pid].name.toLowerCase().includes(term));
      sc.append(h('div',{class:'grouphd'},'Messages'));
      if(!chats.length) sc.append(h('div',{class:'small',style:{padding:'4px 16px 10px'}}, term?'No conversations found.':'No messages yet. Text someone or post something: the AI people will slide into your DMs.'));
      chats.forEach(c=>{ const p=PBY[c.pid], m=lastMsg(c.pid), unread = c.msgs.some(x=>x.from==='them'&&x.at<=now()&&x.at>c.read), lv=level(c.pid);
        sc.append(h('button',{class:'rowitem',onclick:()=>openChat(c.pid)}, avatar(personOf(p.u),54), h('div',{class:'mid'}, h('div',{style:{fontWeight:unread?700:500}}, p.u+(lv.em?' '+lv.em:'')), h('div',{class:'l2'+(unread?' unread':'')}, msgPreview(m)+' · '+ago(m.at))), unread?h('i',{class:'unreaddot'}):null)); });
      const sugg = PERSONAS.filter(p=>!CHATS[p.id] || !visibleMsgs(p.id).length).sort((a,b)=>affOf(b.id)-affOf(a.id)).slice(0,6);
      if(sugg.length && !term){ sc.append(h('div',{class:'grouphd'},'Suggested')); sugg.forEach(p=>sc.append(h('button',{class:'rowitem',onclick:()=>openChat(p.id)}, avatar(personOf(p.u),54), h('div',{class:'mid'}, h('div',null,p.u), h('div',{class:'l2'},p.name+' · '+p.city)), h('span',{class:'btn sm'},'Message')))); } };
    q.addEventListener('input', render); rec.refresh = render; render(); }); }
function newChatSheet(){ UI.sheet((sh, close)=>{ sh.append(h('h2',null,'New message')); const sc=h('div',{class:'scroll'}); sh.append(sc); PERSONAS.forEach(p=>sc.append(h('button',{class:'rowitem',onclick:()=>{ close(); openChat(p.id); }}, avatar(personOf(p.u),44), h('div',{class:'mid'}, unameEl(personOf(p.u)), h('div',{class:'l2'},p.name))))); },{tall:true}); }
const BUSY = {};
function refreshChat(pid){ if(UI.chatPid===pid){ const top = UI.layers.find(l=>l.chat===pid); top && top.refresh && top.refresh(); } UI.liveUpdate(); }
function msgFromLine(pid, line){ const m = line.match(/^\[(?:photo|foto|pic|image)\s*:\s*([a-z]+)\s*\]$/i); if(m){ const p = PBY[pid]; let k = m[1].toLowerCase(); if(!['selfie','flower',...SCENE_KINDS].includes(k)) k = 'selfie'; return {from:'them', kind:'img', img: imgFor(p,k), pk:k, t:'', at:now(), live:true}; } return {from:'them', t:line, at:now(), live:true}; }
async function runReply(pid, images){
  if(BUSY[pid]){ BUSY[pid].again = true; return; }
  const st = BUSY[pid] = {again:false, typing:false};
  await sleep(rand(700,2200)); chatOf(pid).seen = now(); refreshChat(pid);
  await sleep(rand(300,1200)); st.typing = true; refreshChat(pid);
  const t0 = now(); const lines = await personaReply(pid, images);
  for(let i=0;i<lines.length;i++){ const l = lines[i]; const wait = i===0 ? Math.max(0, Math.min(2600, 700 + l.length*28) - (now()-t0)) : Math.min(2600, 500 + l.length*38); st.typing = true; refreshChat(pid); await sleep(wait);
    const m = pushMsg(pid, msgFromLine(pid, l)); if(UI.chatPid===pid) chatOf(pid).read = now(); else UI.push({person:personOf(PBY[pid].u), title:PBY[pid].u, text: msgPreview(m), onclick:()=>openChat(pid)}); refreshChat(pid); }
  const mine = visibleMsgs(pid).filter(m=>m.from==='me'); if(mine.length && affOf(pid)>=55 && Math.random()<.22){ mine[mine.length-1].react='❤️'; saveChat(pid); }
  st.typing = false; saveS(); refreshChat(pid); delete BUSY[pid]; if(st.again) runReply(pid); }
function openChat(pid){
  const p = PBY[pid], who = personOf(p.u); const c = chatOf(pid);
  const firstUnread = c.msgs.find(m=>m.from==='them' && m.at>c.read && m.at<=now());
  UI.layers.filter(l=>l.chat===pid).forEach(l=>l.close());
  UI.chatPid = pid;
  const rec = UI.layer((full, close, rec)=>{
    rec.chat = pid;
    const lv = () => level(pid);
    const tone = h('select',{class:'tone','aria-label':'Tone for AI suggestion',id:'tone-'+pid}, ...[['natural','Natural'],['funny','Funny'],['flirty','Flirty'],['savage','Savage'],['sweet','Sweet']].map(([v,l])=>h('option',{value:v},l)));
    const head = h('header',{class:'chathd'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')),
      h('button',{class:'who',onclick:()=>openPersona(pid),style:{display:'flex',flexDirection:'row',alignItems:'center',gap:'10px'}}, avatar(who,36), h('span',{style:{display:'flex',flexDirection:'column',minWidth:0}}, h('span',{class:'uname',style:{fontSize:'15.5px'}}, h('span',{class:'t'},p.u), h('span',{class:'relem'}, lv().em)), h('span',{class:'sub'},'Active now'))), tone);
    full.append(head);
    const sc = h('div',{class:'scroll'}); const msgs = h('div',{class:'msgs'}); full.append(sc);
    sc.append(h('div',{class:'chatintro'}, avatar(who,86), h('div',{class:'nm'},p.name), h('div',{class:'sub'},p.u+' · '+fmtN(p.fol)+' followers'), h('div',{class:'sub'}, (S.followers[pid]&&S.followers[pid]<=now()?'You follow each other':(S.following[pid]?'You follow them':'You don\'t follow each other'))), h('button',{class:'btn sm',style:{marginTop:'10px'},onclick:()=>openPersona(pid)},'View profile')), msgs);
    const ta = h('textarea',{rows:'1',id:'chat-input-'+pid,placeholder:'Message…',maxlength:'800',enterkeyhint:'send'});
    const sendB = h('button',{class:'send',disabled:true},'Send');
    const fileIn = h('input',{type:'file',accept:'image/*',hidden:true});
    const photoB = h('button',{class:'iconbtn','aria-label':'Send photo',style:{width:'36px',height:'36px'},onclick:()=>fileIn.click()}, icon('image'));
    const penB = h('button',{class:'iconbtn','aria-label':'AI suggestion',title:'Let AI suggest a reply',style:{background:'linear-gradient(135deg,var(--ring-a),var(--ring-b) 55%,var(--ring-c))',color:'#fff',width:'40px',height:'40px'}}, icon('pen'));
    full.append(h('div',{class:'composer'}, h('div',{class:'inputrow'}, penB, h('div',{class:'field'}, ta, photoB, sendB)), fileIn));
    ta.addEventListener('input',()=>{ sendB.disabled=!ta.value.trim(); ta.style.height='auto'; ta.style.height=Math.min(120,ta.scrollHeight)+'px'; });
    ta.addEventListener('keydown',e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
    sendB.onclick = send;
    function send(){ const t = ta.value.trim(); if(!t) return; ta.value=''; ta.style.height='auto'; sendB.disabled=true; pushMsg(pid,{from:'me',t,at:now()}); c.read=now(); render(true); runReply(pid); }
    fileIn.onchange = async () => { const f = fileIn.files[0]; fileIn.value=''; if(!f) return; try{ const {blob, dataUrl} = await processImage(f, {max:1080}); const ref = await ImgStore.save(blob, dataUrl); pushMsg(pid,{from:'me',kind:'img',img:{t:'up',r:ref},t:'',at:now()}); c.read=now(); render(true); runReply(pid, [blob]); }catch(e){ UI.pill('This photo couldn\'t be sent.'); } };
    penB.onclick = async () => { if(!AI.ok){ UI.pill('AI suggestions only work when the AI people are on.'); return; } penB.disabled=true; const old = ta.placeholder; ta.placeholder='AI is thinking…';
      const hist = visibleMsgs(pid).slice(-14).map(m=>(m.from==='me'?'ME: ':p.u+': ')+(m.kind==='img'?'[photo]':m.kind==='post'?'[shared a post]':m.t)).join('\n');
      try{ const t = await AI.text(`Suggest the next DM that I (@${S.me.u}, ${S.me.name}) could send to @${p.u} on an Instagram-like app. Tone: ${tone.value}. English, casual, like a real person texting: short, lowercase is fine. Chat so far:\n${hist||'(nothing yet; this is my first message, mention something from their profile: '+p.bio.replace(/\n/g,' ')+')'}\nReply with only the message text.`, {modelTier:'quick'}); ta.value = cleanText(t,300).split('\n')[0]; ta.dispatchEvent(new Event('input')); ta.focus(); }catch(e){}
      penB.disabled=false; ta.placeholder=old; };
    let divider = firstUnread ? firstUnread.id : null;
    function bubble(m, cont){
      if(m.kind==='img'){ const box = h('div',{class:'sharedpost'+(m.from==='them'?' them':''),style:{width:'200px'}}); postImgSrc({img:m.img}).then(src=>{ if(src) box.append(h('img',{src,alt:'Photo',style:{aspectRatio:'auto',maxHeight:'300px',objectFit:'cover'}})); }); return box; }
      if(m.kind==='post'){ const box = h('button',{class:'sharedpost'+(m.from==='them'?' them':''),onclick:()=>{ const pp=findPost(m.ref.id); if(pp) openPost(pp); }}, h('div',{class:'sp-hd'}, avatar(personOf(m.ref.u),24), m.ref.u)); if(m.ref.img){ postImgSrc({img:m.ref.img}).then(src=>{ if(src) box.insertBefore(h('img',{src,alt:''}), box.children[1]||null); }); } box.append(h('div',{class:'sp-cap'},m.ref.cap||'')); return box; }
      const b = h('div',{class:'msg '+(m.from==='me'?'me':'them')+(cont?' cont':'')+(m.react?' hasreact':'')}, m.kind==='story'?h('div',{class:'small',style:{marginBottom:'3px'}},'Replied to their story: '+m.ref.st):null, m.t);
      if(m.react) b.append(h('span',{class:'react'},m.react)); return b; }
    const bubbles = nodeCache();
    function render(stick){
      const atBottom = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 120;
      const out = []; const add = (...n) => out.push(...n); const list = visibleMsgs(pid); let prev = null;
      list.forEach((m,i)=>{ if(divider && m.id===divider) add(h('div',{class:'newdiv'},h('span',null,'New messages')));
        if(!prev || m.at-prev.at > 20*60000) add(h('div',{class:'msgtime'},clock(m.at)));
        const next = list[i+1]; const cont = prev && prev.from===m.from && m.at-prev.at < 20*60000; const lastOfGroup = !next || next.from!==m.from || next.at-m.at>20*60000;
        const key = (m.id||'') + '|' + m.from + '|' + (m.kind||'') + '|' + (m.t||'') + '|' + (m.react||'') + '|' + (cont?1:0) + '|' + (lastOfGroup?1:0) + '|' + (m.img ? JSON.stringify(m.img).slice(0,80) : '');
        add(bubbles.get(key, () => { const el = bubble(m, cont); return m.from==='them' ? h('div',{class:'msgrow'}, lastOfGroup?avatar(who,28):h('div',{class:'spacer'}), el) : el; }));
        prev = m; });
      const lastMine = [...list].reverse().find(m=>m.from==='me'); const lastAll = list[list.length-1];
      if(lastMine && lastAll===lastMine && c.seen && c.seen>=lastMine.at) add(h('div',{class:'seen'},'Seen'));
      if(BUSY[pid] && BUSY[pid].typing) add(bubbles.get('typing', () => h('div',{class:'msgrow'}, avatar(who,28), h('div',{class:'msg them'}, h('span',{class:'typingdots'},h('i'),h('i'),h('i'))))));
      msgs.replaceChildren(...out); bubbles.done();
      const rel = head.querySelector('.relem'); if(rel) rel.textContent = lv().em ? ' '+lv().em : '';
      c.read = Math.max(c.read, now()); saveChat(pid);
      if(stick || atBottom) requestAnimationFrame(()=>{ sc.scrollTop = sc.scrollHeight; }); }
    rec.refresh = () => render(false);
    render(true);
  }, {onclose:()=>{ if(UI.chatPid===pid) UI.chatPid=null; UI.refreshAll(); }});
  return rec; }

// ───────────────────────── stories ─────────────────────────
function storyFrames(pid){ SESSION.stories ||= {}; if(SESSION.stories[pid]) return SESSION.stories[pid]; const p = PBY[pid]; const kinds = shuffle(kindsOf(p).slice());
  SESSION.stories[pid] = p.st.map((st,i)=>({st, img: imgFor(p, kinds[i%kinds.length]), at: now()-randi(20,1200)*60000})); return SESSION.stories[pid]; }
function openStories(startPid){
  const order = PERSONAS.slice().sort((a,b)=> (storyUnseen(b.id)-storyUnseen(a.id)) || (affOf(b.id)-affOf(a.id))).map(p=>p.id);
  let pi = Math.max(0, order.indexOf(startPid)), fi = 0, t0 = 0, raf = 0, paused = false, elapsed = 0; const DUR = 5200;
  const wrap = h('div',{class:'storyv',role:'dialog','aria-label':'Stories'}); const stage = h('div',{class:'stage'}); wrap.append(stage); document.body.append(wrap); document.body.style.overflow='hidden';
  const rec = {wrap, close:()=>{ cancelAnimationFrame(raf); wrap.remove(); UI.layers = UI.layers.filter(l=>l!==rec); if(!UI.layers.length) document.body.style.overflow=''; UI.renderTabs(); if(UI.cur==='home'){ const r = document.querySelector('.stories'); if(r) r.replaceWith(storiesRow()); } }}; UI.layers.push(rec);
  const show = () => { cancelAnimationFrame(raf); const pid = order[pi]; const p = PBY[pid]; const frames = storyFrames(pid); const f = frames[fi]; S.seen[pid] = dayKey(); saveS();
    stage.textContent=''; const img = h('img',{alt:'Story by '+p.u}); postImgSrc({img:f.img}).then(s=>{ img.src=s; }); stage.append(img);
    const bars = h('div',{class:'bars'}, ...frames.map((_,i)=>h('i',null,h('b',{style:{width: i<fi?'100%':'0'}})))); stage.append(bars);
    stage.append(h('div',{class:'who'}, avatar(personOf(p.u),32), h('span',{class:'uname'},p.u), h('span',{style:{opacity:.8,fontSize:'13px'}},ago(f.at)), h('span',{class:'grow'}), h('button',{'aria-label':'Close',onclick:rec.close,style:{color:'#fff'}}, icon('close'))));
    stage.append(h('div',{class:'sticker'}, f.st));
    const tl = h('button',{class:'tapl','aria-label':'Previous'}), tr = h('button',{class:'tapr','aria-label':'Next'}); tl.onclick=prev; tr.onclick=next; stage.append(tl,tr);
    const inp = h('input',{type:'text',placeholder:'Send message',id:'story-reply',maxlength:'300'}); inp.onfocus=()=>paused=true; inp.onblur=()=>paused=false;
    const sendR = () => { const t = inp.value.trim(); if(!t) return; pushMsg(pid,{from:'me',kind:'story',ref:{st:f.st},t,at:now()}); relLog(pid,`they replied to your story "${f.st}"`); runReply(pid); inp.value=''; inp.blur(); UI.pill('Sent to '+p.u); };
    inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); sendR(); } });
    const heart = h('button',{'aria-label':'Like',onclick:()=>{ heart.firstChild.replaceWith(icon('heartF')); heart.style.color='var(--like)'; bumpAff(pid,1); relLog(pid,`they liked your story "${f.st}"`); }}, icon('heart'));
    stage.append(h('div',{class:'reply'}, inp, heart, h('button',{'aria-label':'Send',onclick:sendR}, icon('send'))));
    elapsed = 0; t0 = performance.now(); const bar = bars.children[fi].firstChild;
    const step = ts => { if(paused){ t0 = ts - elapsed; } else { elapsed = ts - t0; } bar.style.width = Math.min(100, elapsed/DUR*100)+'%'; if(elapsed >= DUR) return next(); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
  function next(){ const frames = storyFrames(order[pi]); if(fi < frames.length-1){ fi++; show(); } else if(pi < order.length-1 && storyUnseen(order[pi+1])){ pi++; fi=0; show(); } else rec.close(); }
  function prev(){ if(fi>0){ fi--; show(); } else if(pi>0){ pi--; fi=0; show(); } else show(); }
  stage.addEventListener('pointerdown',e=>{ if(e.target.tagName!=='INPUT') paused=true; }); stage.addEventListener('pointerup',e=>{ if(document.activeElement && document.activeElement.id==='story-reply') return; paused=false; });
  wrap.addEventListener('keydown',e=>{ if(e.key==='ArrowRight') next(); if(e.key==='ArrowLeft') prev(); if(e.key==='Escape') rec.close(); });
  show(); }

// ───────────────────────── create post (photos, carousel, video) ─────────────────────────
const VIDEO_TYPES = ['video/mp4','video/webm'];
function openCreate(){
  let items = []; // {kind:'img', blob, dataUrl} | {kind:'vid', file, frames, poster:{blob,dataUrl}, duration} | {kind:'gen', img}
  UI.layer((full, close)=>{
    const step1 = () => { full.textContent='';
      const nextB = h('button',{class:'linkbtn',disabled:!items.length,onclick:()=>items.length&&step2()},'Next');
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Close',onclick:close},icon('close')), h('div',{class:'grow'},h('h1',null,'New post')), nextB));
      const sc = h('div',{class:'scroll'}); full.append(sc);
      const prevBox = h('div',{class:'preview'}); sc.append(prevBox);
      const status = h('div',{class:'small',style:{padding:'8px 16px 0'}});
      const setPrev = () => { prevBox.textContent=''; nextB.disabled = !items.length;
        if(!items.length){ prevBox.append(h('div',{class:'empty',style:{position:'absolute',inset:0,display:'grid',placeContent:'center'}}, icon('image'), h('h3',null,'Pick photos or a video'), h('div',null,'Up to 10 photos for a carousel, or one video (mp4, max 20 MB). Or use the AI camera below.'))); return; }
        const first = items[0]; const src = first.kind==='img' ? first.dataUrl : first.kind==='vid' ? first.poster.dataUrl : null;
        if(src) prevBox.append(h('img',{src,alt:'Selected'})); else postImgSrc({img:first.img}).then(s=>prevBox.append(h('img',{src:s,alt:'Selected'})));
        if(items.length>1) prevBox.append(h('span',{class:'count',style:{position:'absolute',top:'10px',right:'10px'}}, items.length+' photos'));
        if(first.kind==='vid') prevBox.append(h('span',{class:'count',style:{position:'absolute',top:'10px',right:'10px'}}, '▶ '+Math.round(first.duration)+'s')); };
      const file = h('input',{type:'file',accept:'image/*,video/mp4,video/webm',multiple:true,hidden:true,id:'create-file'});
      file.onchange = async () => { const files=[...file.files]; file.value=''; if(!files.length) return; items = []; status.textContent='Loading…';
        const vids = files.filter(f=>f.type.startsWith('video/'));
        try{
          if(vids.length){ const v = vids[0];
            if(!VIDEO_TYPES.includes(v.type)){ status.textContent='This video format isn\'t supported. Use an mp4 or webm file.'; setPrev(); return; }
            if(v.size > 20*1024*1024){ status.textContent='That video is too big. The max is 20 MB (about 30–60 seconds).'; setPrev(); return; }
            if(!ImgStore.assets){ status.textContent='Videos can only be posted by the owner of this app.'; setPrev(); return; }
            const {frames, duration} = await videoFrames(v); const poster = await processImage(frames[0], {aspect:.8, max:1080});
            items = [{kind:'vid', file:v, frames, poster, duration}]; }
          else { for(const f of files.slice(0,10)){ const r = await processImage(f, {aspect:.8, max:1080}); items.push({kind:'img', ...r}); } }
          status.textContent = ''; setPrev(); step2();
        }catch(e){ status.textContent='That file couldn\'t be loaded.'; setPrev(); } };
      const grid = h('div',{class:'pickgrid'}); sc.append(status, h('div',{class:'sectionlabel'},'AI camera'), grid, file);
      const fill = () => { grid.textContent=''; grid.append(h('button',{class:'uploadtile',onclick:()=>file.click()}, icon('camera'), 'Photos / video'));
        const opts = []; LIB.slice(-6).forEach(l=>opts.push({t:'lib',a:l.aid})); while(opts.length<10){ const k = pickA(SCENE_KINDS); opts.push({t:'sc',k,s:randi(1,1e6),x:k==='neon'?pickA(['vibes','open late','no sleep','main character','not today','good times']):undefined}); }
        opts.forEach(img=>{ const b = h('button',{'aria-label':img.t==='sc'?SCENE_NL[img.k]:'Photo'}); postImgSrc({img}).then(s=>b.append(h('img',{src:s,alt:''}))); b.onclick=()=>{ grid.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); items=[{kind:'gen', img}]; setPrev(); }; grid.append(b); });
        grid.append(h('button',{class:'uploadtile',onclick:fill}, icon('dice'), 'More')); };
      fill(); setPrev(); };
    const step2 = () => { full.textContent='';
      const ta = h('textarea',{id:'create-cap',placeholder:'Write a caption…',maxlength:'500'});
      const shareB = h('button',{class:'linkbtn',onclick:share},'Share');
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:step1},icon('back')), h('div',{class:'grow'},h('h1',null,'New post')), shareB));
      const sc = h('div',{class:'scroll'}); full.append(sc);
      const th = h('div',{class:'thumb'}); const first = items[0];
      if(first.kind==='img') th.append(h('img',{src:first.dataUrl,alt:''})); else if(first.kind==='vid') th.append(h('img',{src:first.poster.dataUrl,alt:''})); else postImgSrc({img:first.img}).then(s=>th.append(h('img',{src:s,alt:''})));
      sc.append(h('div',{class:'capbox'}, th, ta));
      const note = items.length>1 ? `${items.length} photos` : first.kind==='vid' ? `video, ${Math.round(first.duration)} seconds` : '';
      if(note) sc.append(h('div',{class:'small',style:{padding:'10px 16px 0'}}, (first.kind==='vid'?'▶ ':'🖼 ')+note+' · Claude looks at '+(first.kind==='vid'?'frames from the video':'every photo')));
      const sugg = h('div',{class:'chips',style:{padding:'14px 16px'}}); sc.append(sugg);
      const aiB = h('button',{class:'chip ai'},'✨ Caption with AI'); sugg.append(aiB);
      const blobs = () => items.flatMap(it => it.kind==='img' ? [it.blob] : it.kind==='vid' ? it.frames : []);
      aiB.onclick = async () => { if(!AI.ok){ UI.pill('The AI is off.'); return; } aiB.disabled=true; aiB.textContent='✨ Thinking…';
        try{ const bl = blobs().slice(0,(AI.limits&&AI.limits.images&&AI.limits.images.maxCount)||5); const useImg = bl.length && AI.images;
          const arr = await AI.json(`Write 3 different Instagram captions for @${S.me.u} (${S.me.name}${S.me.bio?', bio: '+S.me.bio.replace(/\n/g,' / '):''}). ${useImg?`The ${first.kind==='vid'?'frames from their video':'photo'+(bl.length>1?'s':'')} are attached.`:'Photo: '+(first.img&&first.img.t==='sc'?SCENE_DESC[first.img.k]:'a candid photo')+'.'} English, short, natural, lowercase is fine, max one emoji, no hashtags. One funny, one aesthetic, one a little unhinged. Return ONLY a JSON array of 3 strings.`, useImg?{images:bl}:{});
          (Array.isArray(arr)?arr:[]).slice(0,3).forEach(t=>{ const s=cleanText(t,200); if(s) sugg.append(h('button',{class:'chip',onclick:()=>{ ta.value=s; }},s)); }); aiB.remove(); }catch(e){ aiB.disabled=false; aiB.textContent='✨ Caption with AI'; } };
      async function share(){ shareB.disabled=true; shareB.textContent='Sharing…';
        const post = { id:uid('m'), by:'me', cap:cleanText(ta.value,500), at:now(), liked:false, saved:false, com:[], viral:rollReach(), likes:0, ncom:0 };
        try{
          if(first.kind==='gen'){ post.img = first.img; }
          else if(first.kind==='vid'){ const up = await ImgStore.assets.upload(first.file, {type:first.file.type}); const pref = await ImgStore.save(first.poster.blob, first.poster.dataUrl); post.media = [{t:'vid', a:up.id, poster:pref}]; post.img = {t:'up', r:pref}; post.mediaNote = `a ${Math.round(first.duration)}-second video; the images are frames from it`; }
          else { post.media = []; for(const it of items){ post.media.push({t:'up', r: await ImgStore.save(it.blob, it.dataUrl)}); } post.img = post.media[0]; if(items.length>1) post.mediaNote = `a carousel of ${items.length} photos`; if(items.length===1) delete post.media; }
        }catch(e){ UI.pill(e && e.code==='too_large' ? 'That file is too big to upload.' : e && e.code==='quota_or_state' ? 'Storage for this app is full.' : 'Sharing failed. Try again.'); shareB.disabled=false; shareB.textContent='Share'; return; }
        close(); publish(post, blobs()); UI.scrolls.home = 0; UI.tab('home'); window.scrollTo(0,0); UI.pill('Shared. The AI people are looking…'); }
      setTimeout(()=>ta.focus(),100); };
    step1();
  }); }

// ───────────────────────── profile photo picker, edit profile, settings ─────────────────────────
function freeFaces(){ const used = new Set(PERSONAS.map(p=>p.face)); return FACES.filter(f=>!used.has(f.id) && STRANGER_FACES.includes(f.id)).map(f=>f.id); }
function avatarPicker(draft, onChange){
  const wrap = h('div',{style:{display:'flex',flexDirection:'column',gap:'14px'}});
  const file = h('input',{type:'file',accept:'image/*',hidden:true});
  file.onchange = async () => { const f=file.files[0]; file.value=''; if(!f) return; try{ const r = await processImage(f,{aspect:1,max:320,q:.8}); const c=document.createElement('canvas'); const im=await loadBitmap(r.blob); c.width=c.height=200; c.getContext('2d').drawImage(im,0,0,200,200); draft.avatar = {d:c.toDataURL('image/jpeg',.8)}; onChange(); }catch(e){ UI.pill('That photo couldn\'t be loaded.'); } };
  const row1 = h('div',{class:'avpick'});
  row1.append(h('button',{'aria-label':'Upload photo',style:{background:'var(--surface)',display:'grid',placeItems:'center'},onclick:()=>file.click()}, icon('camera')), file);
  STRANGER_COLORS.slice(0,5).forEach((col,i)=>{ row1.append(h('button',{'aria-label':'Color '+(i+1),class: draft.avatar && draft.avatar.g===i ?'on':'',style:{background:`linear-gradient(135deg,${col[0]},${col[1]})`,color:'#fff',fontWeight:700,fontFamily:'var(--font-brand)',fontSize:'22px'},onclick:()=>{ draft.avatar={g:i}; onChange(); }}, initials(draft.name||draft.u||'?'))); });
  const none = h('button',{'aria-label':'No photo',class: !draft.avatar ?'on':'',style:{background:'var(--surface2)',color:'var(--faint)',display:'grid',placeItems:'center'},onclick:()=>{ draft.avatar=null; onChange(); }}); none.append(icon('user')); none.firstChild.style.width='60%'; row1.append(none);
  const faces = freeFaces();
  const row2 = h('div',{class:'avpick facepick'}, ...faces.map(f=>h('button',{'aria-label':'AI face','class': draft.avatar && draft.avatar.f===f ? 'on':'',onclick:()=>{ draft.avatar={f}; onChange(); }}, h('img',{src:`img/a/${f}.jpg`,alt:''}))));
  wrap.append(h('div',{class:'small'},'Upload your own, pick a color…'), row1);
  if(faces.length) wrap.append(h('div',{class:'small'},'…or pick an AI face (people who don\'t exist)'), row2);
  return wrap; }
function validUser(u){ if(!/^[a-z0-9._]{3,24}$/.test(u)) return 'Use 3 to 24 characters: letters, numbers, periods or underscores.'; if(PBYU[u]) return 'Already taken by an AI. Of course.'; if(/^[._]|[._]$/.test(u)) return 'Don\'t start or end with a period or underscore.'; return ''; }
function openEditProfile(){
  const d = {name:S.me.name, u:S.me.u, bio:S.me.bio, avatar:S.me.avatar};
  UI.layer((full, close)=>{
    const saveB = h('button',{class:'linkbtn'},'Done');
    full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Cancel',onclick:close},icon('close')), h('div',{class:'grow'},h('h1',null,'Edit profile')), saveB));
    const sc = h('div',{class:'scroll'}); full.append(sc); const body = h('div',{class:'ob',style:{minHeight:0,paddingBlock:'16px'}}); sc.append(body);
    const big = h('div',{class:'bigav'}); let picker = h('div');
    const drawAv = () => { big.textContent=''; const tmp = S.me.avatar; S.me.avatar = d.avatar; big.append(avatar({me:true},128)); S.me.avatar = tmp; const np = avatarPicker(d, drawAv); picker.replaceWith(np); picker = np; };
    const nm = h('input',{id:'ep-name',value:d.name,maxlength:'40'}); const un = h('input',{id:'ep-user',value:d.u,maxlength:'24',autocapitalize:'off',autocorrect:'off',spellcheck:'false'}); const hint = h('div',{class:'hint'}); const bio = h('textarea',{id:'ep-bio',maxlength:'150'}, d.bio||'');
    un.addEventListener('input',()=>{ un.value=un.value.toLowerCase().replace(/\s/g,''); const e=validUser(un.value); hint.textContent=e||'✓ available'; hint.className='hint '+(e?'bad':'ok'); });
    body.append(big, picker, h('div',{class:'tf'},h('label',{for:'ep-name'},'NAME'),nm), h('div',{class:'tf'},h('label',{for:'ep-user'},'USERNAME'),h('div',{class:'atwrap'},h('span',null,'@'),un),hint), h('div',{class:'tf'},h('label',{for:'ep-bio'},'BIO'),bio));
    drawAv();
    saveB.onclick = () => { const e = validUser(un.value); if(e && un.value!==S.me.u){ UI.pill(e); return; } S.me.name = nm.value.trim()||S.me.name; S.me.u = un.value||S.me.u; S.me.bio = bio.value.trim().slice(0,150); S.me.avatar = d.avatar; saveS(); close(); UI.tab('profile'); UI.pill('Profile updated'); };
  }); }
function openSettings(){
  UI.layer((full, close, rec)=>{
    const render = () => { full.textContent='';
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'},h('h1',null,'Settings'))));
      const sc = h('div',{class:'scroll'}); full.append(sc);
      const seg = (opts, cur, onpick) => h('div',{class:'seg'}, ...opts.map(([v,l])=>h('button',{class:cur===v?'on':'',onclick:()=>{ onpick(v); render(); }},l)));
      AI.calls = AI.calls.filter(x=>now()-x<3600000);
      sc.append(h('div',{class:'grouphd'},'AI people'),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Status'),h('div',{class:'small'}, AI.ok ? 'On: comments, DMs and captions come from Claude.' : 'Off: you\'re seeing default replies.'))),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Claude requests in the last hour'),h('div',{class:'small'},'Only when you do something: open comments, send a DM, post, or scroll a new batch of posts.')), h('b',{style:{fontVariantNumeric:'tabular-nums'}}, String(AI.calls.length))),
        h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Speed'),h('div',{class:'small'},'Smart writes better but makes you wait longer.')), seg([['quick','Fast'],['default','Smart']], AI.tier(), v=>{ S.settings.tier=v; saveS(); })));
      sc.append(h('div',{class:'grouphd'},'Photos'), h('button',{class:'settingsrow',style:{width:'100%',textAlign:'left'},onclick:openLibrary}, h('div',null,h('div',null,'Photo library'),h('div',{class:'small'}, LIB.length ? `${LIB.length} AI photo${LIB.length>1?'s':''} in the feed` : 'Add realistic AI photos to the feed')), icon('chevR')));
      sc.append(h('div',{class:'grouphd'},'Account'), h('div',{class:'settingsrow'}, h('div',null,h('div',null,'Storage'),h('div',{class:'small'}, Store.mode==='db' ? 'Saved privately in your Claude account. Nobody else sees your profile, posts or chats.' : Store.mode==='local' ? 'Saved in this browser.' : 'Not saved: everything is gone when you close the page.'))),
        h('button',{class:'settingsrow',style:{width:'100%',textAlign:'left',color:'var(--like)'},onclick:()=>confirmSheet('Delete account?','Your profile, posts, notifications and all chats will be deleted. This can\'t be undone.','Delete everything',async()=>{ await Store.wipe(); location.reload(); })},'Delete account'));
    };
    rec.refresh = render; render(); }); }
