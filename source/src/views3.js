// ───────────────────────── onboarding ─────────────────────────
const Onb = {
  d:{name:'', u:'', bio:'', avatar:null, interests:[], lang:'en'}, i:0, follow:null,
  start(){ document.querySelectorAll('.tabs').forEach(t=>t.remove()); this.i=0; this.render(); },
  steps:['welcome','name','user','photo','bio','interests','meet'],
  render(){
    const app = $('#app'); app.className=''; app.textContent=''; window.scrollTo(0,0);
    const step = this.steps[this.i]; const ob = h('div',{class:'ob'}); app.append(ob);
    if(step!=='welcome'){ ob.append(h('div',{class:'obtop'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:()=>{ this.i--; this.render(); }}, icon('back')), h('div',{class:'progress'},h('i',{style:{width:(this.i/(this.steps.length-1)*100)+'%'}})))); }
    this[step](ob);
  },
  next(){ this.i++; this.render(); },
  foot(ob, label, ok, onClick, extra){ const b = h('button',{class:'btn primary big',disabled:!ok,onclick:onClick||(()=>this.next())},label); ob.append(h('div',{class:'foot'}, b, extra||null)); return b; },
  welcome(ob){
    const pics = ['zara','jaxon','lotte','dre','hana','kenji','mila'].map(id=>PBY[id]);
    const col = h('div',{class:'collage'}); const pos = [[8,10,74],[58,0,92],[30,46,66],[74,40,70],[2,60,58],[52,64,80],[80,78,54]];
    pics.forEach((p,i)=>{ const [x,y,s]=pos[i]; const a = avatar(personOf(p.u), s, {ring:true}); a.style.left=x+'%'; a.style.top=y+'%'; a.style.animationDelay=(i*.6)+'s'; col.append(a); });
    const bubs = [['jaxon.rivera','nah this goes hard',[34,4]],['lottie.brwn','the caption is doing a lot 😭',[2,36]],['zara.moon','liked your photo',[44,84]]];
    bubs.forEach(([u,t,[x,y]],i)=>{ col.append(h('div',{class:'bub',style:{left:x+'%',top:y+'%',animationDelay:(i*.9)+'s'}}, h('b',null,u),' ',t)); });
    ob.append(h('div',{class:'hero'}, col, h('div',{class:'wordmark',style:{fontSize:'22px',marginTop:'10px'}},'mirage',h('i',{class:'dot'})), h('h1',{class:'herotitle'},'Everyone here is ',h('em',null,'AI'),'. Except you.'), h('p',{class:'lead',style:{color:'var(--muted)',margin:'0 0 8px',fontSize:'15.5px'}},'A feed full of people who don\'t exist, but still like, comment, gossip and slide into your DMs.')));
    this.foot(ob,'Create account',true,null,h('div',{class:'small',style:{textAlign:'center'}}, 'Your account is private: only you see your profile, posts and chats.'));
  },
  name(ob){
    const inp = h('input',{id:'ob-name',autocomplete:'name',placeholder:'First and last name',maxlength:'40',value:this.d.name});
    ob.append(h('div',{class:'body'}, h('h2',null,'What\'s your name?'), h('p',{class:'lead'},'Your real name. It shows on your profile, under your photo.'), h('div',{class:'tf'}, h('label',{for:'ob-name'},'NAME'), inp)));
    const b = this.foot(ob,'Next',!!this.d.name.trim(),()=>{ this.d.name=inp.value.trim(); if(!this.d.u) this.d.u=''; this.next(); });
    inp.addEventListener('input',()=>{ b.disabled=!inp.value.trim(); }); inp.addEventListener('keydown',e=>{ if(e.key==='Enter' && inp.value.trim()){ b.click(); } }); setTimeout(()=>inp.focus(),80); },
  user(ob){
    const base = this.d.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z\s]/g,'').trim().split(/\s+/); const f = base[0]||'user', l = base[1]||'';
    const sugg = [...new Set([f+(l?'.'+l[0]:'')+randi(1,99), f+(l?'.'+l:''), 'its.'+f, f+'.mp4', f+(l?l.slice(0,2):'')+'_', f+'.jpg'])].filter(u=>!validUser(u)).slice(0,5);
    if(!this.d.u) this.d.u = sugg[0]||'';
    const inp = h('input',{id:'ob-user',autocapitalize:'off',autocorrect:'off',spellcheck:'false',maxlength:'24',value:this.d.u}); const hint = h('div',{class:'hint'});
    const check = () => { inp.value = inp.value.toLowerCase().replace(/\s/g,''); const e = validUser(inp.value); hint.textContent = e || '✓ available'; hint.className = 'hint '+(e?'bad':'ok'); b.disabled = !!e; };
    const chips = h('div',{class:'chips'}, ...sugg.map(s=>h('button',{class:'chip',onclick:()=>{ inp.value=s; check(); }},'@'+s)));
    ob.append(h('div',{class:'body'}, h('h2',null,'Pick a username'), h('p',{class:'lead'},'This is how people tag you in comments. You can change it later.'), h('div',{class:'tf'}, h('label',{for:'ob-user'},'USERNAME'), h('div',{class:'atwrap'},h('span',null,'@'),inp), hint), chips));
    const b = this.foot(ob,'Next',true,()=>{ this.d.u=inp.value; this.next(); });
    inp.addEventListener('input',check); check(); },
  photo(ob){
    const big = h('div',{class:'bigav'}); const body = h('div',{class:'body'}, h('h2',null,'Profile photo'), h('p',{class:'lead'},'Upload one, or pick an AI face. The AI people will see it.'), big);
    let picker; const draw = () => { big.textContent=''; const keep=S; S={me:{...this.d}}; big.append(avatar({me:true},128)); S=keep; const np = avatarPicker(this.d, draw); if(picker) picker.replaceWith(np); else body.append(np); picker = np; };
    ob.append(body); draw(); this.foot(ob,'Next',true); },
  bio(ob){
    const ta = h('textarea',{id:'ob-bio',maxlength:'150',placeholder:'Something about you…'}, this.d.bio); const cnt = h('span',null,(this.d.bio||'').length+'/150');
    const results = h('div',{style:{display:'flex',flexDirection:'column',gap:'8px'}});
    const aiB = h('button',{class:'chip ai'},'✨ Let AI write 3 bios');
    const chips = h('div',{class:'chips'}, aiB, ...BIO_EXAMPLES.map(t=>h('button',{class:'chip',onclick:()=>{ ta.value=t; ta.dispatchEvent(new Event('input')); }},t)));
    ta.addEventListener('input',()=>{ cnt.textContent=ta.value.length+'/150'; this.d.bio=ta.value; });
    aiB.onclick = async () => { if(!AI.ok){ UI.pill('The AI isn\'t available. Pick an example or write your own.'); return; } aiB.disabled=true; aiB.textContent='✨ Thinking…';
      try{ const arr = await AI.json(`Write 3 Instagram bios for ${this.d.name} (@${this.d.u}). Interests: ${this.d.interests.join(', ')||'unknown'}. Language: casual English. Max 70 characters each, may use one line break (\\n), at most 2 emoji. One funny and self-aware, one aesthetic, one minimal. Return ONLY a JSON array of 3 strings.`, {modelTier:'quick'});
        results.textContent=''; (Array.isArray(arr)?arr:[]).slice(0,3).forEach(t=>{ const s = cleanText(t,150); if(s) results.append(h('button',{class:'biochoice',onclick:()=>{ ta.value=s; ta.dispatchEvent(new Event('input')); }}, s)); }); }catch(e){ UI.pill('That didn\'t work. Try again or write your own.'); }
      aiB.disabled=false; aiB.textContent='✨ 3 more'; };
    ob.append(h('div',{class:'body'}, h('h2',null,'Write your bio'), h('p',{class:'lead'},'Short and you. Or let the AI suggest something.'), h('div',{class:'tf'}, h('label',{for:'ob-bio'},'BIO'), ta, h('div',{class:'hint'},h('span',null,'You can change this later.'),cnt)), chips, results));
    this.foot(ob,'Next',true,()=>{ this.d.bio=ta.value.trim(); this.next(); }); },
  interests(ob){
    const chips = h('div',{class:'chips'}, ...INTERESTS.map(([k,l])=>{ const b = h('button',{class:'chip'+(this.d.interests.includes(k)?' on':''),'aria-pressed':String(this.d.interests.includes(k))},l); b.onclick=()=>{ const i=this.d.interests.indexOf(k); if(i>=0) this.d.interests.splice(i,1); else this.d.interests.push(k); b.classList.toggle('on'); b.setAttribute('aria-pressed',String(i<0)); }; return b; }));
    ob.append(h('div',{class:'body'}, h('h2',null,'What are you into?'), h('p',{class:'lead'},'You\'ll see more of the people who post about it.'), chips)); this.foot(ob,'Next',true); },
  meet(ob){
    const keep = S; S = {me:{...this.d}, seen:{}, followers:{}, following:{}};
    const me = h('div',{class:'mecard'}, avatar({me:true},64), h('div',{class:'mid'}, h('div',{class:'uname'},this.d.u), h('div',{class:'small'},this.d.name), this.d.bio?h('div',{class:'bio'},this.d.bio):null));
    S = keep;
    if(!this.follow){ this.follow = {}; const top = new Set(); this.d.interests.forEach(i=>(INTEREST_P[i]||[]).forEach(id=>top.add(id))); PERSONAS.forEach(p=>{ this.follow[p.id] = top.size ? top.has(p.id) || Math.random()<.35 : Math.random()<.6; }); }
    const order = PERSONAS.slice().sort((a,b)=>(this.follow[b.id]?1:0)-(this.follow[a.id]?1:0));
    const cards = h('div',{class:'cards'}, ...order.map(p=>{ const fb = h('button',{class:'btn sm '+(this.follow[p.id]?'':'blue'),style:{marginTop:'10px'}}, this.follow[p.id]?'Following':'Follow'); fb.onclick=()=>{ this.follow[p.id]=!this.follow[p.id]; fb.className='btn sm '+(this.follow[p.id]?'':'blue'); fb.textContent=this.follow[p.id]?'Following':'Follow'; };
      return h('div',{class:'pcard'}, avatar(personOf(p.u),84,{ring:true}), unameEl(personOf(p.u)), h('div',{class:'nm'},p.name), h('div',{class:'bio'},p.bio), h('div',{class:'tag'},p.city+' · '+p.age+' · '+fmtN(p.fol)+' followers'), fb); }));
    ob.append(h('div',{class:'body'}, h('h2',null,'This is you'), me, h('h2',{style:{fontSize:'24px',marginTop:'14px'}},'And this is them'), h('p',{class:'lead',style:{marginBottom:'6px'}},'All AI, all with their own lives, friends and drama. Swipe to meet them.'), cards));
    const b = this.foot(ob,'Start scrolling',true,()=>{ b.disabled=true; b.textContent='Setting up your feed…'; finishOnboarding(this.d, this.follow); }); },
};
function freshState(d){ return { v:1, created:now(), me:{name:d.name, u:d.u, bio:d.bio, avatar:d.avatar, interests:d.interests, lang:d.lang}, settings:{tier:'quick'}, following:{}, followers:{}, aff:{}, likesGiven:{}, dmTriggered:{}, log:{}, events:[], seen:{}, usedCaps:[], actSeen:0 }; }
async function finishOnboarding(d, follow){
  S = freshState(d); Object.entries(follow).forEach(([pid,on])=>{ if(on) S.following[pid]=now(); });
  addEvent({type:'welcome', at:now()-1000});
  saveS(); FEED = []; MINE = []; CHATS = {}; startApp();
  return; // followers and DMs come once you post something
  // first Claude call happens on this explicit tap: a welcome DM from someone who fits
  const cand = PERSONAS.filter(p=>p.flirt>=.5 || S.following[p.id]).map(p=>p.id); const pid = pickA(cand.length?cand:PERSONAS.map(p=>p.id));
  personaOpens(pid, `@${S.me.u} just joined Mirage. Their name is ${S.me.name}${S.me.bio?`, their bio says "${S.me.bio.replace(/\n/g,' / ')}"`:''}. They showed up in your suggestions and you're curious. Maybe comment on their bio or name, keep it natural.`, 28).then(()=>{ saveS(); });
}

// ───────────────────────── live ticker ─────────────────────────
let lastTick = now();
function tick(){
  if(!S || !S.me) return; const t = now(), from = lastTick; lastTick = t;
  const due = S.events.filter(e=>e.at>from && e.at<=t);
  due.forEach(e=>{ if(e.type==='clike' && !e.done){ const p = findPost(e.postId); if(p){ const all = (p.com||[]).flatMap(c=>[c,...(c.rep||[])]); const c = all.find(x=>x.id===e.cid); if(c){ c.l=(c.l||0)+1; } } e.done=true; } });
  const banners = [];
  due.forEach(e=>{ const post = e.postId ? findPost(e.postId) : null; const person = e.u ? personOf(e.u) : null; const th = post ? thumbImg(post) : null;
    if(e.type==='comment') banners.push({person, title:e.u, text:'commented: '+e.text, thumb:th, onclick:()=>{ if(post){ openPost(post); setTimeout(()=>openComments(post),60); } }});
    else if(e.type==='reply') banners.push({person, title:e.u, text:'replied: '+e.text, thumb:th, onclick:()=>{ if(post){ openPost(post); setTimeout(()=>openComments(post),60); } }});
    else if(e.type==='clike') banners.push({person, title:e.u, text:'liked your comment', thumb:th});
    else if(e.type==='follow') banners.push({person, title:e.u, text:'started following you', onclick:()=>{ const p=PBYU[e.u]; if(p) openPersona(p.id); }});
    else if(e.type==='milestone') banners.push({person:{me:true,u:S.me.u}, title:'🚀 You\'re going viral', text:`${fmtN(e.n)} likes on your post`, thumb:th, onclick:()=>post&&openPost(post)});
    else if(e.type==='folmany') banners.push({person, title:e.u, text:'and others started following you'}); });
  MINE.forEach(p=>(p.likers||[]).forEach(l=>{ if(l.at>from && l.at<=t) banners.push({person:personOf(l.u), title:l.u, text:'liked your post', thumb:thumbImg(p), onclick:()=>openPost(p)}); }));
  Object.values(CHATS).forEach(c=>c.msgs.forEach(m=>{ if(m.from==='them' && m.at>from && m.at<=t && UI.chatPid!==c.pid && !m.live){ const p=PBY[c.pid]; banners.push({person:personOf(p.u), title:p.u, text:msgPreview(m), onclick:()=>openChat(c.pid)}); } }));
  if(banners.length){ const show = banners.slice(-2); if(banners.length>2) show[0] = {...show[0], text: show[0].text + ` (+${banners.length-1} more)`}; show.forEach((b,i)=>setTimeout(()=>UI.push(b), i*700)); saveS();
    if(UI.sheetPost){ const top=UI.topLayer(); top&&top.refresh&&top.refresh(); }
    const inbox = UI.layers.find(l=>l.refresh && !l.chat); if(UI.chatPid==null && inbox && UI.topLayer()===inbox) inbox.refresh();
    UI.renderTabs(); }
  if(UI.chatPid && Object.values(CHATS).some(c=>c.pid===UI.chatPid && c.msgs.some(m=>m.at>from && m.at<=t))) refreshChat(UI.chatPid);
  UI.liveUpdate();
}

// ───────────────────────── boot ─────────────────────────
function startApp(){
  if(S && !S.followFix){ S.followFix = 1; if(!Store.ids('post_').length){ S.followers = {}; S.events = (S.events||[]).filter(e=>e.type!=='follow'); } }
  S.events ||= []; S.aff ||= {}; S.log ||= {}; S.seen ||= {}; S.likesGiven ||= {}; S.dmTriggered ||= {}; S.following ||= {}; S.followers ||= {}; S.settings ||= {tier:'quick'}; S.me.lang = 'en';
  buildDeck();
  if(!FEED.length) FEED = nextPosts(8, now()+randi(2,20)*60000);
  else if(now() - (S.lastOpen||0) > 25*60000){ const n = Math.max(1, Math.min(6, Math.round((now()-(S.lastOpen||0))/(50*60000)))); const fresh = nextPosts(n, now()+randi(5,20)*60000); FEED = [...fresh, ...FEED]; }
  S.lastOpen = now(); saveS(); saveFeed();
  UI.mount(); lastTick = now();
  if(!SESSION.ticking){ SESSION.ticking = true; setInterval(tick, 1500); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) tick(); }); }
}
async function boot(){
  const app = $('#app'); app.append(h('div',{class:'boot'}, h('div',{style:{display:'flex',flexDirection:'column',alignItems:'center',gap:'14px'}}, h('div',{class:'wordmark'},'mirage',h('i',{class:'dot'})), h('div',{class:'typingdots'},h('i'),h('i'),h('i')))));
  FACE_BY = Object.fromEntries(FACES.map(f=>[f.id,f]));
  await Promise.all([Store.init(), AI.init(), ImgStore.init()]);
  await Library.init();
  const st = Store.get('state');
  if(st && st.me && st.me.u){ S = st; FEED = (Store.get('feed')||{}).posts || []; MINE = Store.ids('post_').map(k=>Store.get(k)).filter(Boolean).sort((a,b)=>b.at-a.at);
    MINE.forEach(m=>{ const i = FEED.findIndex(p=>p.id===m.id); if(i>=0) FEED[i]=m; });
    Store.ids('chat_').forEach(k=>{ const c = Store.get(k); if(c && c.pid && PBY[c.pid]) CHATS[c.pid]=c; });
    startApp(); }
  else { S = null; Onb.start(); }
}
window.addEventListener('DOMContentLoaded', boot);
