// ───────────────────────── UI shell ─────────────────────────
const UI = {
  cur:'home', scrolls:{}, layers:[], chatPid:null, sheetPost:null, screens:{},
  mount(){
    const app = $('#app'); app.textContent=''; app.className='app';
    this.main = h('main',{class:'screen',id:'main'}); app.append(this.main);
    this.tabsEl = h('nav',{class:'tabs','aria-label':'Navigation'}); document.body.append(this.tabsEl); this.renderTabs();
    this.tab('home');
  },
  renderTabs(){
    const t = this.tabsEl; const a = S && S.me && S.me.avatar; const sig = [this.cur, unreadActivity()>0, a ? (a.d?a.d.length:'')+(a.g??'')+(a.f||'') : ''].join('|');
    if(t.dataset.sig === sig && t.firstChild) return; t.dataset.sig = sig; t.textContent=''; const inn = h('div',{class:'in'}); t.append(inn);
    const mk = (name, ic, icOn, label, extra) => { const b = h('button',{class:'tab'+(this.cur===name?' on':''),'aria-label':label,onclick:()=>{ if(name==='create') return openCreate(); if(this.cur===name && name==='home'){ window.scrollTo({top:0,behavior:'smooth'}); return; } this.tab(name); }}, icon(this.cur===name?icOn:ic)); if(extra) b.append(extra); inn.append(b); return b; };
    mk('home','home','homeF','Home'); mk('explore','search','searchF','Explore'); mk('create','plus','plus','New post');
    mk('activity','heart','heartF','Notifications', unreadActivity()? h('i',{class:'dotbadge'}) : null);
    const me = h('button',{class:'tab'+(this.cur==='profile'?' on':''),'aria-label':'Profile',onclick:()=>this.tab('profile')}); const av = avatar({me:true}, 28); av.classList.add('me'); me.append(av); inn.append(me);
  },
  tab(name){
    this.scrolls[this.cur] = window.scrollY; this.cur = name; this.main.textContent='';
    const view = {home:FeedView, explore:ExploreView, activity:ActivityView, profile:ProfileView}[name];
    this.main.append(view.render()); this.renderTabs();
    window.scrollTo(0, name==='activity'?0:(this.scrolls[name]||0));
    if(name==='activity'){ S.actSeen = now(); saveS(); setTimeout(()=>this.renderTabs(),400); }
  },
  layer(build, opts={}){
    const wrap = h('div',{class:'layer'}); const full = h('div',{class:'full'}); wrap.append(full);
    const close = () => { wrap.remove(); this.layers = this.layers.filter(l=>l!==rec); if(opts.onclose) opts.onclose(); if(!this.layers.length) document.body.style.overflow=''; };
    const rec = {wrap, close, refresh:null}; this.layers.push(rec); document.body.append(wrap); document.body.style.overflow='hidden';
    build(full, close, rec); return rec;
  },
  sheet(build, opts={}){
    const wrap = h('div',{class:'layer',style:{zIndex:45}}); const scrim = h('div',{class:'scrim'}); const sh = h('div',{class:'sheet'+(opts.tall?' tall':''),role:'dialog'}); wrap.append(scrim, sh);
    const close = () => { wrap.remove(); this.layers = this.layers.filter(l=>l!==rec); if(opts.onclose) opts.onclose(); if(!this.layers.length) document.body.style.overflow=''; };
    scrim.onclick = close; const rec = {wrap, close, refresh:null}; this.layers.push(rec); document.body.append(wrap); document.body.style.overflow='hidden';
    const grab = h('div',{class:'grab'},h('i')); sh.append(grab);
    let y0=null; grab.addEventListener('pointerdown',e=>{ y0=e.clientY; grab.setPointerCapture(e.pointerId); }); grab.addEventListener('pointermove',e=>{ if(y0==null) return; const dy=Math.max(0,e.clientY-y0); sh.style.transform=`translateY(${dy}px)`; });
    grab.addEventListener('pointerup',e=>{ if(y0==null) return; const dy=e.clientY-y0; y0=null; if(dy>90) close(); else sh.style.transform=''; });
    build(sh, close, rec); return rec;
  },
  topLayer(){ return this.layers[this.layers.length-1]; },
  pill(text){ const box=$('#toasts'); const p=h('div',{class:'pill',role:'status'},text); box.append(p); setTimeout(()=>{ p.classList.add('out'); p.style.animation='rise .3s ease forwards'; setTimeout(()=>p.remove(),320); }, 3200); },
  push({person, title, text, thumb, onclick}){
    const box=$('#toasts'); if(box.querySelectorAll('.push').length>=2) box.querySelector('.push').remove();
    const mid = h('div',{class:'mid'}, h('div',null,h('b',null,title||'')), h('div',{class:'l2'},text||''));
    const p = h('button',{class:'push',onclick:()=>{ p.remove(); onclick&&onclick(); }}, person?avatar(person,38):null, mid, thumb?h('div',{class:'thumb'},thumb):null);
    box.append(p); setTimeout(()=>{ p.classList.add('out'); setTimeout(()=>p.remove(),320); }, 4200);
  },
  refreshAll(){ this.liveUpdate(); this.renderTabs(); const top=this.topLayer(); if(top&&top.refresh) top.refresh(); if(this.cur==='activity' && !this.layers.length){ /* keep */ } },
  liveUpdate(){
    const set = (el, v) => { v = String(v); if(el.textContent !== v) el.textContent = v; };
    document.querySelectorAll('[data-live]').forEach(el=>{ const [k,id]=el.dataset.live.split(':'); if(k==='likes'){ const p=findPost(id); if(p) set(el, fmtN(likesOf(p))); } else if(k==='ncom'){ const p=findPost(id); if(p) set(el, fmtN(commentCount(p))); } else if(k==='followers') set(el, fmtN(followerCount())); else if(k==='dm'){ const n=unreadChats(); set(el, n); if(el.hidden !== !n) el.hidden=!n; } });
  },
  refreshPostBits(post){ document.querySelectorAll(`[data-post="${post.id}"]`).forEach(card=>{ const cap=card.querySelector('.capwrap'); if(cap){ cap.replaceWith(captionEl(post)); } const pv=card.querySelector('.prevwrap'); if(pv) pv.replaceWith(previewEl(post)); }); },
  openPersona(pid){ openPersona(pid); },
};

// ───────────────────────── images ─────────────────────────
function postImgSrc(post){ const i=post.img||{};
  if(i.t==='face') return Promise.resolve(`img/p/${i.f}.jpg`);
  if(i.t==='fl') return Promise.resolve(`img/s/${i.f}.jpg`);
  if(i.t==='up') return Promise.resolve(i.d);
  if(i.t==='sc') return Scenes.url(i.k, i.s, i.x);
  return Promise.resolve(''); }
const lazyIO = 'IntersectionObserver' in window ? new IntersectionObserver(ents=>ents.forEach(e=>{ if(e.isIntersecting){ lazyIO.unobserve(e.target); e.target._load && e.target._load(); } }),{rootMargin:'1200px 0px'}) : null;
function postImg(post, cls){
  const box = h('div',{class:cls||'media'}); const sh = h('div',{class:'shimmer'}); box.append(sh);
  box._load = () => postImgSrc(post).then(src=>{ if(!src) return; const im = h('img',{alt: photoAlt(post), draggable:'false'}); im.onload=()=>sh.remove(); im.onerror=()=>{ if(post.img.t!=='sc'){ post.img = {t:'sc',k:'sky',s:randi(1,1e6)}; postImgSrc(post).then(s=>im.src=s); } }; im.src=src; box.prepend(im); });
  if(lazyIO) lazyIO.observe(box); else box._load(); return box; }
function photoAlt(post){ const i=post.img||{}; if(i.t==='sc') return SCENE_NL[i.k]||'Photo'; if(i.t==='face') return 'Portrait'; if(i.t==='fl') return 'Flowers'; return 'Photo'; }
function thumbImg(post){ const d=h('div',{style:{width:'100%',height:'100%'}}); postImgSrc(post).then(src=>{ if(src) d.append(h('img',{src,alt:''})); }); return d; }
function personOfPost(post){ return post.by==='me' ? {me:true,u:S.me.u,name:S.me.name} : personOf(PBY[post.by].u); }
function dayKey(){ return new Date().toDateString(); }
function storyUnseen(pid){ return S.seen[pid]!==dayKey(); }

// ───────────────────────── post card ─────────────────────────
function captionEl(post){
  const who = personOfPost(post); const wrap = h('div',{class:'capwrap'}); if(!post.cap) return wrap;
  const inner = h('span',null, h('b',null,who.u), richText(post.cap)); const box = h('div',{class:'clamp'}, inner);
  const p = h('p',{class:'cap'}, box); wrap.append(p);
  requestAnimationFrame(()=>{ if(box.scrollHeight > box.clientHeight+2){ const more = h('button',{class:'more',style:{display:'inline',padding:0,marginTop:0}},'more'); more.onclick=()=>{ box.classList.remove('clamp'); more.remove(); }; p.append(more); } });
  return wrap; }
function previewEl(post){
  const wrap = h('div',{class:'prevwrap'});
  let list = [];
  if(post.com && post.com.length){ const vis = (post.by==='me'?visibleComments(post):post.com).slice().sort((a,b)=>b.l-a.l).slice(0,2); list = vis.map(c=>({u:c.u,t:c.t})); }
  else if(post.prev) list = post.prev;
  list.forEach(c=>wrap.append(h('div',{class:'prev'}, h('b',null,c.u), richText(c.t))));
  return wrap; }
function postCard(post, opts={}){
  const who = personOfPost(post); const p = post.by==='me'?null:PBY[post.by];
  const card = h('article',{class:'post','data-post':post.id});
  const avBtn = h('button',{'aria-label':'Profile of '+who.u,onclick:()=> p ? (storyUnseen(p.id)?openStories(p.id):openPersona(p.id)) : UI.tab('profile')}, avatar(who, 34, {ring: p && storyUnseen(p.id)}));
  const sub = post.by==='me' ? (post.viral===2 && likesOf(post)>1000 ? null : null) : (!S.following[p.id] ? h('span',{class:'sub'},'Suggested for you') : (post.loc ? h('span',{class:'sub'},post.loc) : null));
  const whoEl = h('button',{class:'who',style:{textAlign:'left'},onclick:()=> p?openPersona(p.id):UI.tab('profile')}, unameEl(who), sub);
  const chip = post.viral===2 && (post.by!=='me' || likesOf(post)>=1000) ? h('span',{class:'viralchip'},'🔥 Viral') : null;
  card.append(h('div',{class:'hd'}, avBtn, whoEl, chip, h('button',{class:'iconbtn','aria-label':'More options',onclick:()=>postMenu(post)}, icon('dots'))));
  const media = (post.media && (post.media.length>1 || post.media[0].t==='vid')) ? mediaCarousel(post) : postImg(post); card.append(media);
  let lastTap = 0; media.addEventListener('click', e=>{ const t=now(); if(t-lastTap<320){ if(!post.liked) toggleLike(post, card); const b=h('div',{class:'burst'}); b.append(icon('heartF')); media.append(b); setTimeout(()=>b.remove(),950); lastTap=0; } else lastTap=t; });
  const likeBtn = h('button',{class:'act'+(post.liked?' liked':''),'aria-label':'Like','aria-pressed':String(!!post.liked),onclick:()=>toggleLike(post, card)}, icon(post.liked?'heartF':'heart'), h('span',{'data-live':'likes:'+post.id}, fmtN(likesOf(post))));
  const comBtn = h('button',{class:'act','aria-label':'Comments',onclick:()=>openComments(post)}, icon('comment'), h('span',{'data-live':'ncom:'+post.id}, fmtN(commentCount(post))));
  const sendBtn = h('button',{class:'act','aria-label':'Share',onclick:()=>openShare(post)}, icon('send'));
  const saveBtn = h('button',{class:'act','aria-label':'Save',onclick:()=>{ post.saved=!post.saved; saveBtn.textContent=''; saveBtn.append(icon(post.saved?'bookmarkF':'bookmark')); saveFeed(); if(post.saved) UI.pill('Saved'); }}, icon(post.saved?'bookmarkF':'bookmark'));
  card.append(h('div',{class:'actions'}, likeBtn, comBtn, sendBtn, h('div',{class:'sp'}), saveBtn));
  card.append(captionEl(post), previewEl(post));
  const n = commentCount(post); if(n) card.append(h('button',{class:'more',onclick:()=>openComments(post)}, n===1?'View 1 comment':`View all ${fmtN(n)} comments`));
  card.append(h('div',{class:'ago'}, agoLong(post.at)));
  return card; }
function toggleLike(post, card){
  post.liked = !post.liked; const btn = card && card.querySelector('.act');
  document.querySelectorAll(`[data-post="${post.id}"] .actions .act:first-child`).forEach(b=>{ b.classList.toggle('liked',post.liked); b.setAttribute('aria-pressed',String(post.liked)); b.querySelector('svg').replaceWith(icon(post.liked?'heartF':'heart')); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
  UI.liveUpdate();
  if(post.by!=='me' && post.liked && !post.likedOnce){ post.likedOnce = true; const pid = post.by; bumpAff(pid, 1); S.likesGiven[pid]=(S.likesGiven[pid]||0)+1; relLog(pid, `they liked your post "${(post.cap||'').slice(0,60)}"`);
    if(S.likesGiven[pid]>=3 && !S.dmTriggered[pid]){ S.dmTriggered[pid]=true; personaOpens(pid, `They have liked ${S.likesGiven[pid]} of your posts, most recently "${(post.cap||'').slice(0,80)}" (photo: ${photoDesc(post)}). You noticed.`, randi(20,60)); }
    saveS(); }
  saveFeed(); if(post.by==='me') savePost(post); }
function postMenu(post){
  UI.sheet((sh, close)=>{
    const items = [];
    if(post.by!=='me') items.push(h('button',{class:'menuitem',onclick:()=>{ close(); openPersona(post.by); }},'View profile of ',PBY[post.by].u));
    if(post.by!=='me') items.push(h('button',{class:'menuitem',onclick:()=>{ close(); FEED = FEED.filter(x=>x!==post); saveFeed(); document.querySelectorAll(`[data-post="${post.id}"]`).forEach(e=>e.remove()); UI.pill("You'll see fewer posts like this"); }},'Not interested'));
    if(post.by!=='me') items.push(h('button',{class:'menuitem',onclick:()=>{ close(); toggleFollow(post.by); }}, S.following[post.by]?'Unfollow':'Follow'));
    if(post.by==='me') items.push(h('button',{class:'menuitem danger',onclick:()=>{ close(); confirmSheet('Delete post?','Its comments and likes will be gone too.','Delete',()=>deletePost(post)); }},'Delete'));
    items.push(h('button',{class:'menuitem',onclick:close},'Cancel'));
    sh.append(...items);
  }); }
function confirmSheet(title, text, okLabel, onOk){ UI.sheet((sh, close)=>{ sh.append(h('h2',null,title), h('div',{class:'confirm'}, h('p',null,text), h('button',{class:'btn big',style:{background:'var(--like)',color:'#fff'},onclick:()=>{ close(); onOk(); }},okLabel), h('button',{class:'btn big',onclick:close},'Cancel'))); }); }
function deletePost(post){ MINE = MINE.filter(p=>p!==post); FEED = FEED.filter(p=>p!==post); S.events = S.events.filter(e=>e.postId!==post.id); Store.del('post_'+post.id); saveFeed(); saveS(); while(UI.layers.length) UI.layers[UI.layers.length-1].close(); UI.tab('profile'); UI.pill('Post deleted'); }
function toggleFollow(pid){ if(S.following[pid]){ delete S.following[pid]; } else { S.following[pid]=now(); bumpAff(pid,3); relLog(pid,'they followed you'); if(!S.followers[pid] && Math.random()<.65){ S.followers[pid]=now()+randi(15,90)*1000; addEvent({type:'follow',at:S.followers[pid],u:PBY[pid].u}); } } saveS(); }

// ───────────────────────── feed ─────────────────────────
const FeedView = {
  render(){
    const root = h('div');
    const dm = h('button',{class:'iconbtn','aria-label':'Messages',onclick:openInbox}, icon('dm'), h('span',{class:'badge','data-live':'dm',hidden:!unreadChats()}, unreadChats()));
    root.append(h('header',{class:'topbar'}, h('div',{class:'wordmark'},'mirage',h('i',{class:'dot'})), h('div',{class:'grow'}), dm));
    root.append(storiesRow());
    if(SESSION.posting) root.append(h('div',null,h('div',{class:'uploadbar'},h('i')), h('div',{class:'posting'}, h('div',{class:'thumb'}, thumbImg(SESSION.posting)), 'Posting…')));
    const list = h('div',{id:'feedlist'}); root.append(list);
    FEED.forEach((p,i)=>{ list.append(postCard(p)); });
    const sentinel = h('div',{style:{height:'1px'}}); root.append(sentinel, h('div',{class:'empty',style:{padding:'26px'}}, h('div',{class:'typingdots'},h('i'),h('i'),h('i'))));
    if('IntersectionObserver' in window){ const io = new IntersectionObserver(ents=>{ if(ents[0].isIntersecting) this.more(list); },{rootMargin:'1600px 0px'}); io.observe(sentinel); }
    this.watchPreviews(list);
    return root; },
  more(list){ const last = FEED[FEED.length-1]; const add = nextPosts(6, last?last.at:now()); FEED.push(...add); add.forEach(p=>{ const c=postCard(p); list.append(c); this.io && this.io.observe(c); }); saveFeed(); },
  watchPreviews(list){ if(!('IntersectionObserver' in window)) return; this.io = new IntersectionObserver(ents=>{ const vis = ents.filter(e=>e.isIntersecting).map(e=>findPost(e.target.dataset.post)).filter(Boolean); if(!vis.length) return;
      const idx = FEED.indexOf(vis[0]); const batch = FEED.slice(Math.max(0,idx), idx+6).filter(p=>p.by!=='me' && !p.prev && !p.prevBusy && !p.com); if(batch.length) fillPreviews(batch); },{rootMargin:'400px 0px'});
    list.querySelectorAll('[data-post]').forEach(c=>this.io.observe(c)); },
};
function storiesRow(){
  const row = h('div',{class:'stories'});
  const meBtn = h('button',{class:'story',onclick:openCreate}); const av = avatar({me:true},66); av.style.position='relative'; av.append(h('span',{class:'plus'},'+')); meBtn.append(av, h('span',{class:'name',style:{color:'var(--muted)'}},'Your story')); row.append(meBtn);
  const order = PERSONAS.slice().sort((a,b)=> (storyUnseen(b.id)-storyUnseen(a.id)) || ((S.following[b.id]?1:0)-(S.following[a.id]?1:0)) || (affOf(b.id)-affOf(a.id)));
  order.forEach(p=>{ row.append(h('button',{class:'story',onclick:()=>openStories(p.id)}, avatar(personOf(p.u),66,{ring:true,seen:!storyUnseen(p.id)}), h('span',{class:'name'},p.u))); });
  return row; }

// ───────────────────────── comments sheet ─────────────────────────
function openComments(post){
  AI.warm = AI.warm || true; // opening comments is an explicit action
  UI.sheet((sh, close, rec) => {
    UI.sheetPost = post;
    sh.append(h('h2',null,'Comments'));
    const scroll = h('div',{class:'scroll'}); const listEl = h('div',{class:'clist'}); scroll.append(listEl); sh.append(scroll);
    const status = h('div',{class:'aistatus'}); const expanded = new Set(); let replyTo = null, generating = false; const rows = nodeCache();
    const input = h('input',{type:'text',id:'cmt-input',placeholder:'Add a comment…',maxlength:'300',autocomplete:'off',enterkeyhint:'send'});
    const sendB = h('button',{class:'send',disabled:true},'Post');
    const rt = h('div',{class:'replyingto',hidden:true});
    const emojis = h('div',{class:'emojirow'}, ...['❤️','🙌','🔥','👏','😢','😍','😮','😂'].map(e=>h('button',{type:'button','aria-label':e,onclick:()=>{ input.value += e; input.dispatchEvent(new Event('input')); input.focus(); }},e)));
    sh.append(h('div',{class:'composer'}, emojis, rt, h('div',{class:'inputrow'}, avatar({me:true},34), h('div',{class:'field'}, input, sendB))));
    input.addEventListener('input',()=>{ sendB.disabled = !input.value.trim(); });
    input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); submit(); } });
    sendB.onclick = submit;
    function setReply(parent, u){ replyTo = parent; rt.hidden=false; rt.textContent=''; rt.append(h('span',null,'Replying to ',h('b',null,u)), h('button',{class:'linkbtn',style:{color:'var(--muted)'},onclick:()=>{ replyTo=null; rt.hidden=true; }},'Cancel')); input.value = '@'+u+' '; input.focus(); sendB.disabled=false; }
    function row(c, parent){
      const who = c.u===S.me.u ? {me:true,u:S.me.u,name:S.me.name} : personOf(c.u); const pp = PBYU[c.u];
      const heart = h('button',{class:'heart'+(c.lk?' on':''),'aria-label':'Like comment',onclick:()=>{ c.lk=!c.lk; c.l+=c.lk?1:-1; heart.classList.toggle('on',c.lk); heart.firstChild.replaceWith(icon(c.lk?'heartF':'heart')); cnt.textContent=c.l?fmtN(c.l):''; persist(); }}, icon(c.lk?'heartF':'heart')); const cnt = h('span',null,c.l?fmtN(c.l):''); heart.append(cnt);
      const avB = h('button',{'aria-label':who.u,onclick:()=>{ if(pp){ close(); openPersona(pp.id); } }}, avatar(who, parent?26:34));
      const body = h('div',{class:'body'}, h('div',{class:'line1'}, unameEl(who), h('span',{class:'when'},ago(c.at)), (post.by!=='me' && c.u===PBY[post.by].u) || (post.by==='me' && c.mine) ? h('span',{class:'when'},'• Creator') : null), h('div',{class:'txt'},richText(c.t)),
        h('div',{class:'row'}, h('button',{onclick:()=>setReply(parent||c, c.u)},'Reply')));
      return h('div',{class:'cm'+(c.mine?' mine':'')}, avB, body, heart); }
    function render(){
      const keep = scroll.scrollTop; const out = []; const list = {append: (...n) => out.push(...n)};
      const crow = (c, parent) => rows.get((parent ? parent.u + '>' : '') + c.u + '|' + c.t + '|' + (c.l||0) + '|' + (c.lk?1:0) + '|' + (c.mine?1:0) + '|' + ago(c.at), () => row(c, parent));
      const tops = post.by==='me' ? visibleComments(post) : (post.com||[]);
      if(!tops.length && generating){ for(let i=0;i<5;i++) list.append(h('div',{class:'skel'},h('div',{class:'c'}),h('div',{style:{flex:1}},h('div',{class:'l',style:{width:'30%'}}),h('div',{class:'l',style:{width:(50+i*9)+'%'}})))); }
      else if(!tops.length){ list.append(h('div',{class:'empty',style:{padding:'40px 10px'}}, h('h3',null,'No comments yet'), h('div',null,'Start the conversation.'))); }
      tops.forEach(c=>{ list.append(crow(c)); const reps = (c.rep||[]).filter(r=>r.at<=now());
        if(reps.length){ if(reps.length<=2 || expanded.has(c.id)){ const rw=h('div',{class:'replies'}); reps.forEach(r=>rw.append(crow(r,c))); list.append(rw); if(reps.length>2) list.append(h('button',{class:'togglereplies',onclick:()=>{ expanded.delete(c.id); render(); }},'Hide replies')); }
          else list.append(h('button',{class:'togglereplies',onclick:()=>{ expanded.add(c.id); render(); }},`View ${reps.length} replies`)); } });
      if(generating && tops.length) list.append(h('div',{class:'loadmore'},h('div',{class:'typingdots'},h('i'),h('i'),h('i'))));
      const total = countAll(tops); const canMore = !generating && post.by!=='me' && (post.more||0)<4 && commentCount(post) > total+3;
      if(canMore) list.append(h('button',{class:'loadmore',onclick:loadMore},'+ Load more comments'));
      if(!AI.ok) list.append(h('div',{class:'aistatus'},'The AI people are off: these are default comments.'));
      listEl.replaceChildren(...out); rows.done();
      scroll.scrollTop = keep; }
    function persist(){ if(post.by==='me') savePost(post); else saveFeed(); }
    async function gen(more){ generating = true; render(); let pending=false; await generateComments(post, ()=>{ if(!pending){ pending=true; requestAnimationFrame(()=>{ pending=false; render(); }); } }, more); generating=false; render(); persist(); UI.liveUpdate(); }
    async function loadMore(){ post.more=(post.more||0)+1; await gen(true); }
    async function submit(){
      const t = input.value.trim(); if(!t) return; input.value=''; sendB.disabled=true;
      const c = {id:uid('c'), u:S.me.u, t, at:now(), l:0, lk:false, rep:[], mine:true};
      post.com ||= []; const parent = replyTo; replyTo=null; rt.hidden=true;
      if(parent){ parent.rep.push(c); expanded.add(parent.id); } else post.com.unshift(c);
      render(); persist(); UI.liveUpdate();
      if(post.by!=='me'){ bumpAff(post.by,2); relLog(post.by, `they commented on your post "${(post.cap||'').slice(0,50)}": "${t.slice(0,80)}"`); saveS(); }
      reactToMyComment(post, c, parent).then(()=>{ if(UI.sheetPost===post) render(); });
    }
    rec.refresh = render;
    if(post.com==null) gen(false); else render();
  }, {tall:true, onclose:()=>{ UI.sheetPost=null; UI.refreshPostBits(post); UI.liveUpdate(); }});
}
async function reactToMyComment(post, c, parent){
  const thread = parent || c; let data = null;
  if(AI.ok){
    const recent = (post.com||[]).filter(x=>x.at<=now()).slice(0,10).map(x=>`@${x.u}: ${x.t}`).join('\n');
    const cast = PR.castFor(post.by==='me'?null:post.by, 8); if(parent && PBYU[parent.u] && !cast.includes(PBYU[parent.u].id)) cast.push(PBYU[parent.u].id);
    const prompt = `On Mirage (an Instagram-like app where everyone except the user is an AI persona), the human user ${PR.me()} just commented.
POST BY: ${PR.author(post)}
PHOTO: ${photoDesc(post)}
CAPTION: "${post.cap||''}"
RECENT COMMENTS:
${recent||'(none)'}
${parent ? `THE USER REPLIED TO @${parent.u} ("${parent.t}") WITH: "${c.t}"` : `THE USER'S NEW COMMENT: "${c.t}"`}
CAST:
${PR.cast(cast)}
LANGUAGE: ${PR.lang()} When people talk to the user directly they may answer in the user's language.
${PR.STYLE}
How do people react? Return ONLY JSON: {"replies":[{"u":"username","t":"text","d":12}],"likers":["usernames"]}
- 0 to 3 replies, d = seconds from now (4 to 70). ${parent?`Usually @${parent.u} answers`:(post.by!=='me'?`Usually the post author @${PBY[post.by].u} answers`:'Usually the person they mentioned or a friend answers')}; sometimes someone else jumps in, piles on or defends the user. A boring comment may get only likes. Replies to the user start with @${S.me.u}.
- likers: 0 to 5 usernames who like the user's comment.`;
    try{ data = await AI.json(prompt); }catch(e){ data = null; }
  }
  if(!data || typeof data!=='object'){ const who = parent ? parent.u : (post.by!=='me' ? PBY[post.by].u : pickA(PERSONAS).u); data = { replies: Math.random()<.7 ? [{u:who, t:'@'+S.me.u+' '+pickA(FB.reply), d:randi(6,30)}] : [], likers: shuffle(PERSONAS.map(p=>p.u)).slice(0,randi(0,3)) }; }
  (Array.isArray(data.replies)?data.replies:[]).slice(0,3).forEach(r=>{ const u=String(r.u||'').replace(/^@/,'').toLowerCase().replace(/[^a-z0-9._]/g,''); const t=cleanText(r.t,300); if(!u||!t||u===S.me.u) return;
    const at = now() + Math.max(4, Math.min(90, Number(r.d)||randi(6,30)))*1000; const rc = {id:uid('c'), u, t, at, l:0, lk:false, rep:[]}; thread.rep.push(rc);
    addEvent({type:'reply', at, postId:post.id, u, text:t}); const pp=PBYU[u]; if(pp){ bumpAff(pp.id,1); relLog(pp.id, `they commented "${c.t.slice(0,60)}" and you replied "${t.slice(0,60)}"`); }
    setTimeout(()=>{ if(UI.sheetPost===post){ const top=UI.topLayer(); top&&top.refresh&&top.refresh(); } UI.liveUpdate(); }, at-now()+60); });
  (Array.isArray(data.likers)?data.likers:[]).slice(0,5).forEach(u=>{ u=String(u).replace(/^@/,'').toLowerCase(); if(!u||u===S.me.u) return; addEvent({type:'clike', at:now()+randi(3,50)*1000, postId:post.id, cid:c.id, u, text:c.t}); });
  if(post.by==='me') savePost(post); else saveFeed(); saveS();
}

// ───────────────────────── share ─────────────────────────
function openShare(post){
  UI.sheet((sh, close)=>{
    sh.append(h('h2',null,'Send to'));
    const sc = h('div',{class:'scroll'}); sh.append(sc);
    const order = PERSONAS.slice().sort((a,b)=>affOf(b.id)-affOf(a.id));
    order.forEach(p=>{ const b = h('button',{class:'btn sm blue'},'Send');
      b.onclick = () => { b.disabled=true; b.textContent='Sent'; const who = personOfPost(post);
        pushMsg(p.id, {from:'me', t:'', at:now(), kind:'post', ref:{id:post.id, u:who.u, cap:(post.cap||'').slice(0,140), desc:photoDesc(post), img:post.img.t==='up'?null:post.img}}); chatOf(p.id).read = now();
        runReply(p.id); };
      sc.append(h('div',{class:'rowitem'}, avatar(personOf(p.u),44), h('div',{class:'mid'}, unameEl(personOf(p.u)), h('div',{class:'l2'},p.name)), b)); });
  }, {tall:true}); }

// ───────────────────────── explore ─────────────────────────
const ExploreView = {
  render(){
    const root = h('div'); const q = h('input',{type:'search',id:'explore-q',placeholder:'Search',autocomplete:'off'});
    root.append(h('header',{class:'topbar',style:{paddingTop:'6px'}}, h('div',{class:'search',style:{flex:1,margin:0}}, icon('search'), q)));
    const body = h('div'); root.append(body);
    const grid = () => { body.textContent=''; if(!SESSION.explore){ SESSION.explore=[]; this.add(); } const g = h('div',{class:'grid'}); SESSION.explore.forEach((p,i)=>g.append(tile(p, i%10===2))); body.append(g);
      const s = h('div',{style:{height:'1px'}}); body.append(s); if('IntersectionObserver' in window){ const io=new IntersectionObserver(e=>{ if(e[0].isIntersecting){ const start=SESSION.explore.length; this.add(); SESSION.explore.slice(start).forEach((p,i)=>g.append(tile(p,(start+i)%10===2))); } },{rootMargin:'900px'}); io.observe(s); } };
    const results = term => { body.textContent=''; const t = term.toLowerCase(); const hits = PERSONAS.filter(p=>p.u.includes(t)||p.name.toLowerCase().includes(t)||p.city.toLowerCase().includes(t));
      if(!hits.length) body.append(h('div',{class:'empty'},h('h3',null,'No one found'),h('div',null,'Try another name or city.')));
      hits.forEach(p=>body.append(h('button',{class:'rowitem',onclick:()=>openPersona(p.id)}, avatar(personOf(p.u),48,{ring:storyUnseen(p.id)}), h('div',{class:'mid'}, unameEl(personOf(p.u)), h('div',{class:'l2'}, p.name+' · '+fmtN(p.fol)+' followers'+(S.followers[p.id]&&S.followers[p.id]<=now()?' · follows you':'')))))); };
    q.addEventListener('input',()=>{ q.value.trim() ? results(q.value.trim()) : grid(); });
    grid(); return root; },
  add(){ for(let i=0;i<18;i++){ const p = pickA(PERSONAS); const [k,cap] = pickA(p.c); const post = makePost(p.id, k, cap, now()-randi(30,4000)*60000); if(Math.random()<.18){ post.viral=2; post.likes=randi(150000,2400000); post.ncom=Math.round(post.likes*.01); } SESSION.explore.push(post); } },
};
function tile(post, big){ const t = h('button',{class:'tile'+(big?' big':''),'aria-label':'Post by '+personOfPost(post).u,onclick:()=>openPost(post)}, thumbImg(post)); if(post.viral===2) t.append(h('span',{class:'vi'}, icon('heartF'), fmtN(likesOf(post)))); else if(post.media && post.media[0].t==='vid') t.append(h('span',{class:'vi'},'▶')); else if(post.media && post.media.length>1) t.append(h('span',{class:'vi'},'❐')); return t; }
function openPost(post){ UI.layer((full, close)=>{ full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'},h('h1',null,'Post')))); const sc=h('div',{class:'scroll'}); sc.append(postCard(post)); full.append(sc); }); }

// ───────────────────────── activity ─────────────────────────
function activityItems(){
  const items = []; const t = now();
  MINE.forEach(p=>{ const lk = (p.likers||[]).filter(x=>x.at<=t).sort((a,b)=>b.at-a.at); const total = likesOf(p) - (p.liked?1:0); if(total<=0) return;
    const last = lk[0] ? lk[0].at : Math.min(t, p.at + 60000); const names = lk.slice(0,2).map(x=>x.u); const others = Math.max(0, total - names.length);
    items.push({at:last, kind:'likes', post:p, u: names[0]||null, names, others}); });
  dueEvents().forEach(e=>items.push({at:e.at, kind:e.type, e, post: e.postId ? findPost(e.postId) : null, u:e.u}));
  return items.sort((a,b)=>b.at-a.at).slice(0,120); }
const ActivityView = {
  render(){
    const root = h('div'); root.append(h('header',{class:'topbar'}, h('h1',{style:{fontSize:'22px',fontFamily:'var(--font-brand)',letterSpacing:'-.02em'}},'Notifications')));
    const items = activityItems(); const seen = S.actSeen||0;
    if(!items.length){ root.append(h('div',{class:'empty'}, icon('heart'), h('h3',null,'Nothing here yet'), h('div',null,"When someone likes or comments on your posts, you'll see it here."))); return root; }
    const groups = [['New',i=>i.at>seen],['Today',i=>now()-i.at<86400000],['This week',i=>now()-i.at<604800000],['Earlier',()=>true]]; const used = new Set();
    groups.forEach(([label, fn])=>{ const g = items.filter(i=>!used.has(i) && fn(i)); if(!g.length) return; g.forEach(i=>used.add(i)); root.append(h('div',{class:'grouphd'},label)); g.forEach(i=>root.append(notifRow(i))); });
    return root; },
};
function notifRow(i){
  const e = i.e||{}; const person = i.u ? personOf(i.u) : null; const mid = h('div',{class:'mid'}); let right = null; let click = null;
  const B = u => h('b',null,u+' ');
  if(i.kind==='likes'){ if(!i.names.length) mid.append(h('b',null,fmtN(i.others)+(i.others===1?' person':' people')), ' liked your post. ');
    else mid.append(...i.names.map((n,k)=>h('b',null,n+(k<i.names.length-1?', ':' '))), i.others? `and ${fmtN(i.others)} ${i.others===1?'other':'others'} liked your post. ` : 'liked your post. '); }
  else if(i.kind==='comment'){ mid.append(B(i.u),'commented: ', richText(e.text||''), ' '); }
  else if(i.kind==='reply'){ mid.append(B(i.u),'replied: ', richText(e.text||''), ' '); }
  else if(i.kind==='clike'){ mid.append(B(i.u),'liked your comment: ', (e.text||'').slice(0,80), ' '); }
  else if(i.kind==='follow'){ mid.append(B(i.u),'started following you. '); const p=PBYU[i.u]; if(p){ const fb = h('button',{class:'btn sm'+(S.following[p.id]?'':' blue')}, S.following[p.id]?'Following':'Follow back'); fb.onclick=ev=>{ ev.stopPropagation(); toggleFollow(p.id); fb.className='btn sm'+(S.following[p.id]?'':' blue'); fb.textContent=S.following[p.id]?'Following':'Follow back'; }; right = fb; } }
  else if(i.kind==='folmany'){ const p = i.post; const n = p ? Math.round(curve(p,p.folGain||0)*(e.frac||1)) : 0; mid.append(B(i.u), n>1?`and ${fmtN(n-1)} others started following you. `:'started following you. '); }
  else if(i.kind==='milestone'){ mid.append(h('b',null,'🚀 Your post is going viral. '), `It just passed ${fmtN(e.n)} likes. `); }
  else if(i.kind==='welcome'){ mid.append(h('b',null,'Welcome to mirage. '), 'Everyone here is AI. Except you. '); }
  else return h('div');
  mid.append(h('span',{class:'when'},ago(i.at)));
  if(i.post && !right){ right = h('div',{class:'thumb'}, thumbImg(i.post)); }
  if(i.post) click = () => { if(['comment','reply','clike'].includes(i.kind)) { openPost(i.post); setTimeout(()=>openComments(i.post),60); } else openPost(i.post); };
  else if(person && PBYU[i.u]) click = () => openPersona(PBYU[i.u].id);
  const av = person ? avatar(person,44) : avatar({me:true},44);
  return h('div',{class:'rowitem notif',role:click?'button':null,tabindex:click?'0':null,onclick:click,style:{cursor:click?'pointer':'default'}}, av, mid, right); }

// ───────────────────────── profiles ─────────────────────────
const ProfileView = {
  render(){
    const root = h('div');
    root.append(h('header',{class:'topbar'}, h('h1',{class:'grow',style:{fontSize:'20px'}}, S.me.u), h('button',{class:'iconbtn','aria-label':'Messages',onclick:openInbox}, icon('dm'), h('span',{class:'badge','data-live':'dm',hidden:!unreadChats()},unreadChats())), h('button',{class:'iconbtn','aria-label':'Settings',onclick:openSettings}, icon('menu'))));
    const posts = MINE.slice();
    const fol = h('button',{onclick:openFollowers}, h('b',{'data-live':'followers'},fmtN(followerCount())), h('span',null,'followers'));
    const prof = h('section',{class:'prof'}, h('div',{class:'top'}, avatar({me:true},86), h('div',{class:'stats'}, h('div',null,h('b',null,posts.length),h('span',null,'posts')), fol, h('div',null,h('b',null,Object.keys(S.following).length),h('span',null,'following')))),
      h('div',{class:'nm'},S.me.name), S.me.bio?h('div',{class:'bio'},richText(S.me.bio)):null,
      h('div',{class:'btns'}, h('button',{class:'btn',onclick:openEditProfile},'Edit profile'), h('button',{class:'btn',onclick:openSettings},'Settings')));
    root.append(prof, h('div',{class:'gridtabs'}, h('div',null,icon('grid'))));
    if(!posts.length) root.append(h('div',{class:'empty'}, icon('camera'), h('h3',null,'Share your first post'), h('div',null,"The AI people are ready to react. Maybe you'll go viral."), h('div',{style:{marginTop:'16px'}}, h('button',{class:'btn primary',onclick:openCreate},'New post'))));
    else { const g=h('div',{class:'grid'}); posts.forEach(p=>{ const t=tile(p,false); if(p.viral===2 && likesOf(p)>=1000) t.append(h('span',{class:'vi'},'🔥')); g.append(t); }); root.append(g); }
    return root; },
};
function openFollowers(){ UI.sheet((sh)=>{ sh.append(h('h2',null,'Followers')); const sc=h('div',{class:'scroll'}); sh.append(sc);
  Object.entries(S.followers).filter(([,t])=>t<=now()).sort((a,b)=>b[1]-a[1]).forEach(([pid])=>{ const p=PBY[pid]; if(!p) return; sc.append(h('button',{class:'rowitem',onclick:()=>openPersona(pid)}, avatar(personOf(p.u),44), h('div',{class:'mid'}, unameEl(personOf(p.u)), h('div',{class:'l2'},p.name)))); });
  const extra = followerCount() - Object.values(S.followers).filter(t=>t<=now()).length; if(extra>0) sc.append(h('div',{class:'aistatus',style:{padding:'14px'}},`and ${fmtN(extra)} others`)); if(!followerCount()) sc.append(h('div',{class:'empty'},'No followers yet.')); }, {tall:true}); }
function openPersona(pid){
  const p = PBY[pid]; const who = personOf(p.u);
  UI.layer((full, close, rec)=>{
    const render = () => { full.textContent='';
      full.append(h('header',{class:'topbar line'}, h('button',{class:'iconbtn','aria-label':'Back',onclick:close},icon('back')), h('div',{class:'grow'}, h('h1',null, unameEl(who)))));
      const sc = h('div',{class:'scroll'}); full.append(sc);
      const posts = personaPosts(pid); const lv = level(pid); const followsMe = S.followers[pid] && S.followers[pid]<=now();
      const folBtn = h('button',{class:'btn'+(S.following[pid]?'':' blue'),onclick:()=>{ toggleFollow(pid); render(); }}, S.following[pid]?'Following':(followsMe?'Follow back':'Follow'));
      const msgBtn = h('button',{class:'btn',onclick:()=>openChat(pid)},'Message');
      const avB = h('button',{'aria-label':'View story',onclick:()=>openStories(pid)}, avatar(who,86,{ring:true,seen:!storyUnseen(pid)}));
      sc.append(h('section',{class:'prof'}, h('div',{class:'top'}, avB, h('div',{class:'stats'}, h('div',null,h('b',null,fmtN(p.posts)),h('span',null,'posts')), h('div',null,h('b',null,fmtN(p.fol+(S.following[pid]?1:0))),h('span',null,'followers')), h('div',null,h('b',null,fmtN(p.fing)),h('span',null,'following')))),
        h('div',{class:'nm'},p.name), h('div',{class:'bio'},p.bio), h('div',{class:'meta'},'📍 '+p.city+(followsMe?' · follows you':'')),
        h('div',{class:'btns'}, folBtn, msgBtn),
        h('div',{class:'vibe'}, h('span',null,'Your vibe'), h('div',{class:'bar'},h('i',{style:{width:affOf(pid)+'%'}})), h('b',null,lv.nl+(lv.em?' '+lv.em:'')))));
      sc.append(h('div',{class:'gridtabs'}, h('div',null,icon('grid'))));
      const g = h('div',{class:'grid'}); posts.forEach(pp=>g.append(tile(pp,false))); sc.append(g);
    };
    rec.refresh = render; render();
  }); }
