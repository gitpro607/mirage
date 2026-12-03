// mirage-api: free backend for Mirage on Cloudflare Workers (free plan).
// Photos: Cloudflare Flux first (live + nightly), AI Horde (free, async) fills the pool all day, plus any provider with a key.
// Text: Gemma 4 on Cloudflare, then Gemini and Groq (and any provider with a key). News: Google News RSS. Web lookup: Tavily, then Gemma 4 + Google Search. Every route needs x-mirage-key (or ?k=).
const FAST = '@cf/google/gemma-4-26b-a4b-it';
const IMG = '@cf/black-forest-labs/flux-1-schnell';
const LIMIT = 8500;
const COST4 = 110, COST8 = 175;
const SAFE = ', adult, fully clothed, safe for work, no text, no watermark';
const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,x-mirage-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Max-Age':'86400','Access-Control-Expose-Headers':'x-provider'};
function J(o, s){ return new Response(JSON.stringify(o), {status: s||200, headers: Object.assign({'content-type':'application/json'}, CORS)}); }
function day(){ return new Date().toISOString().slice(0,10); }
async function used(env){ if (await env.KV.get('cf-out:'+day())) return LIMIT; return parseFloat(await env.KV.get('u:'+day()) || '0'); }
async function addNow(env, n){ const k='u:'+day(); const v=parseFloat(await env.KV.get(k)||'0')+(n||0); await env.KV.put(k, String(Math.round(v*10)/10), {expirationTtl:172800}); }
function add(env, ctx, n){ ctx.waitUntil(addNow(env, n)); }
function isQuota(m){ return /4006|neuron|daily free allocation|quota|exceed/i.test(m); }
function decode(s){ return s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim(); }
function b64(s){ return Uint8Array.from(atob(s), function(c){ return c.charCodeAt(0); }); }
async function bytesFromJson(j){ let d = (j.data && j.data[0]) || (j.images && j.images[0]) || (j.output && (Array.isArray(j.output) ? j.output[0] : j.output)) || j;
  if (d && d.b64_json) return b64(d.b64_json); if (d && d.base64) return b64(d.base64); if (typeof d === 'string' && d.indexOf('http') === 0) d = {url: d};
  if (d && d.url){ const r = await fetch(d.url); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } return null; }
// ── providers (each only runs when its key is set as a Worker secret)
const PROVIDERS = [
  {id:'together', key:'TOGETHER_KEY', name:'Together AI', run: async function(env, p){
    const r = await fetch('https://api.together.xyz/v1/images/generations', {method:'POST', headers:{'Authorization':'Bearer '+env.TOGETHER_KEY,'content-type':'application/json'}, body: JSON.stringify({model:'black-forest-labs/FLUX.1-schnell-Free', prompt: p, width: 768, height: 960, steps: 4, n: 1, response_format:'b64_json'})});
    if (r.ok){ const bin = await bytesFromJson(await r.json()); if (bin) return {bin: bin}; } return {status: r.status, body: await r.text().catch(function(){ return ''; })}; }},
  {id:'pollinations', key:'POLLI_KEY', name:'Pollinations', run: async function(env, p){
    const r = await fetch('https://gen.pollinations.ai/image/' + encodeURIComponent(p) + '?model=flux&width=768&height=960&nologo=true&private=true&seed=' + Math.floor(Math.random()*1e9), {headers:{'Authorization':'Bearer '+env.POLLI_KEY}});
    if (r.ok && (r.headers.get('content-type')||'').indexOf('image/') === 0) return {bin: new Uint8Array(await r.arrayBuffer())}; return {status: r.status, body: await r.text().catch(function(){ return ''; })}; }},
  {id:'fal', key:'FAL_KEY', name:'fal.ai', run: async function(env, p){
    const r = await fetch('https://fal.run/fal-ai/flux/schnell', {method:'POST', headers:{'Authorization':'Key '+env.FAL_KEY,'content-type':'application/json'}, body: JSON.stringify({prompt: p, image_size:'portrait_4_3', num_inference_steps: 4, num_images: 1})});
    if (r.ok){ const bin = await bytesFromJson(await r.json()); if (bin) return {bin: bin}; } return {status: r.status, body: await r.text().catch(function(){ return ''; })}; }},
  {id:'nebius', key:'NEBIUS_KEY', name:'Nebius', run: async function(env, p){
    const r = await fetch('https://api.studio.nebius.com/v1/images/generations', {method:'POST', headers:{'Authorization':'Bearer '+env.NEBIUS_KEY,'content-type':'application/json'}, body: JSON.stringify({model:'black-forest-labs/flux-schnell', prompt: p, width: 768, height: 960, num_inference_steps: 4, response_format:'b64_json'})});
    if (r.ok){ const bin = await bytesFromJson(await r.json()); if (bin) return {bin: bin}; } return {status: r.status, body: await r.text().catch(function(){ return ''; })}; }},
];
// ── text fallbacks: when Cloudflare's daily AI is used up, other free AIs write the comments and DMs
const GEM = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', GROQ = 'https://api.groq.com/openai/v1/chat/completions';
// tried in this order; providers alternate so one busy service can't eat the whole deadline
const OAI = [
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:GEM, model:'gemini-3.5-flash-lite'},
  {id:'groq', key:'GROQ_KEY', url:GROQ, model:'llama-3.3-70b-versatile'},
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:GEM, model:'gemma-4-31b-it'},
  {id:'groq', key:'GROQ_KEY', url:GROQ, model:'llama-3.1-8b-instant'},
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:GEM, model:'gemma-4-26b-a4b-it'},
  {id:'cerebras', key:'CEREBRAS_KEY', url:'https://api.cerebras.ai/v1/chat/completions', model:'llama-3.3-70b'},
  {id:'openrouter', key:'OPENROUTER_KEY', url:'https://openrouter.ai/api/v1/chat/completions', model:'meta-llama/llama-3.3-70b-instruct:free'},
  {id:'mistral', key:'MISTRAL_KEY', url:'https://api.mistral.ai/v1/chat/completions', model:'mistral-small-latest'},
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:GEM, model:'gemini-3-flash-preview'},
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:GEM, model:'gemini-3.5-flash'},
];
function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
async function textFallback(env, messages, maxTok, withImgs){
  const log = []; const start = Date.now(); const DEADLINE = 75000; maxTok = Math.max(maxTok || 0, 3000);
  const dead = {};
  for (const pv of OAI){
    if (Date.now() - start > DEADLINE - 5000){ log.push('deadline'); break; }
    if (pv.key && !env[pv.key]) continue;
    if (dead[pv.id] || await env.KV.get('tout:'+pv.id+':'+day())) continue;
    { const model = pv.model;
      let imgs = !!(pv.vision && withImgs);
      for (let attempt = 0; attempt < 3; attempt++){
        const left = DEADLINE - (Date.now() - start); if (left < 5000) break;
        try {
          const H = {'content-type':'application/json'}; if (pv.key) H.Authorization = 'Bearer ' + env[pv.key];
          const r = await fetch(pv.url, {method:'POST', headers:H, signal: AbortSignal.timeout(Math.min(18000, left - 2000)), body: JSON.stringify({model: model, messages: imgs ? withImgs(messages) : messages, max_tokens: maxTok, temperature: 0.9})});
          const body = await r.text();
          if (r.ok){ let text = ''; try { const j = JSON.parse(body); const m = j.choices && j.choices[0] && j.choices[0].message; text = (m && m.content) || ''; } catch(e){ text = ''; }
            text = String(text).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
            if (text){ await env.KV.put('last:txt', JSON.stringify({at: Date.now(), ok: pv.id + '/' + model, ms: Date.now() - start, tried: log}), {expirationTtl: 2764800}); return {text: text, prov: pv.id}; }
            log.push(pv.id + '/' + model + ':empty'); break; }
          log.push(pv.id + '/' + model + ':' + r.status + ':' + body.replace(/\s+/g, ' ').slice(0, 70));
          if (r.status === 503 && attempt === 0){ await wait(1500); continue; }
          if (r.status === 400 && imgs){ imgs = false; continue; }
          if (r.status === 401 || r.status === 402 || r.status === 403){ dead[pv.id] = 1; if (r.status === 402) await env.KV.put('tout:'+pv.id+':'+day(), '1', {expirationTtl: 172800}); }
          break;
        } catch (e) { log.push(pv.id + '/' + model + ':err:' + String(e).slice(0, 50)); break; }
      }
    }
  }
  await env.KV.put('last:txtfail', JSON.stringify({at: Date.now(), ms: Date.now() - start, tried: log}), {expirationTtl: 2764800});
  return null;
}
// ── web lookup: Gemma 4 with Google Search (Gemini API) finds what's current about something the user mentions
async function sha(t){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).slice(0, 12).map(function(x){ return x.toString(16).padStart(2, '0'); }).join(''); }
async function webSearch(env, q){
  const sys = 'You help AI characters in a social media app stay up to date. Today is ' + day() + '. Read the text. If it mentions something real (music, artists, celebs, games, sports, shows, movies, news, trends, products, events, places), search the web and reply with ONLY 2-5 short factual bullet points about it, the current state of things that a 20-year-old would know. No intro, no plan, no links, no sources. If there is nothing to look up, reply exactly NONE.';
  const body = JSON.stringify({systemInstruction: {parts: [{text: sys}]}, contents: [{role: 'user', parts: [{text: 'Text: "' + q + '"'}]}], tools: [{google_search: {}}], generationConfig: {temperature: 0.3, maxOutputTokens: 4000}});
  let lastErr = '';
  for (const model of ['gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'gemma-4-26b-a4b-it']){
    try {
      const ac = new AbortController(); const t = setTimeout(function(){ ac.abort(); }, 40000);
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {method: 'POST', signal: ac.signal, headers: {'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY}, body: body});
      clearTimeout(t);
      if (!r.ok){ lastErr = model + ':' + r.status; continue; }
      const j = await r.json(); const c = j.candidates && j.candidates[0];
      const text = ((c && c.content && c.content.parts) || []).filter(function(p){ return !p.thought && p.text; }).map(function(p){ return p.text; }).join('\n').trim();
      await env.KV.put('last:web', JSON.stringify({at: Date.now(), ok: model, q: q.slice(0, 80)}), {expirationTtl: 2764800});
      return /^NONE\b/i.test(text) ? '' : text.slice(0, 1500);
    } catch (e) { lastErr = model + ':err:' + String(e).slice(0, 60); }
  }
  await env.KV.put('last:web', JSON.stringify({at: Date.now(), ok: null, err: lastErr, q: q.slice(0, 80)}), {expirationTtl: 2764800});
  return undefined;
}
async function tavilySearch(env, q){
  let query = q;
  if (env.GEMINI_KEY){ try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {method:'POST', signal: AbortSignal.timeout(8000), headers:{'Authorization':'Bearer '+env.GEMINI_KEY,'content-type':'application/json'}, body: JSON.stringify({model:'gemini-3.5-flash-lite', max_tokens: 80, temperature: 0, messages:[{role:'user', content:'Today is ' + day() + '. Turn this chat message into ONE short web search query (max 8 words) about the real thing it mentions (artist, song, album, game, show, movie, sport, team, event, product, celeb, news, trend). If it mentions nothing real to look up, reply exactly NONE. Reply with only the query.\nMessage: "' + q + '"'}]})});
    if (r.ok){ const j = await r.json(); const t = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').trim().replace(/^["'\x60]+|["'\x60]+$/g, '');
      if (/^NONE\b/i.test(t)) return {facts: '', query: 'NONE'}; if (t && t.length < 140) query = t; }
  } catch (e) {} }
  const r = await fetch('https://api.tavily.com/search', {method:'POST', signal: AbortSignal.timeout(15000), headers:{'Authorization':'Bearer '+env.TAVILY_KEY,'content-type':'application/json'}, body: JSON.stringify({query: query, search_depth:'basic', include_answer:'basic', max_results: 5})});
  if (!r.ok) throw new Error('tavily ' + r.status + ' ' + (await r.text()).slice(0, 100));
  const j = await r.json(); const parts = [];
  if (j.answer) parts.push('* ' + j.answer);
  (j.results || []).slice(0, 3).forEach(function(x){ parts.push('* ' + (x.title || '') + ': ' + String(x.content || '').replace(/\s+/g, ' ').slice(0, 220)); });
  return {facts: parts.join('\n').slice(0, 1500), query: query};
}
async function cfImage(env, ctx, p, steps){
  const cost = steps === 8 ? COST8 : COST4; if ((await used(env)) + cost > LIMIT) return null;
  try { const out = await env.AI.run(IMG, {prompt: p, steps: steps}); await addNow(env, cost); if (out && out.image) return b64(out.image); }
  catch (e) { const m = String((e && e.message) || e); if (isQuota(m)) await env.KV.put('cf-out:'+day(), '1', {expirationTtl:3600}); await env.KV.put('last:cf', JSON.stringify({at:Date.now(), quota: isQuota(m), body:m.slice(0,240)}), {expirationTtl:2764800}); }
  return null; }
async function chain(env, ctx, prompt, steps){
  const p = prompt + SAFE;
  const c = await cfImage(env, ctx, p, steps); if (c) return {bin: c, prov: 'cf'};
  for (const pr of PROVIDERS){
    if (!env[pr.key]) continue; if (await env.KV.get('out:'+pr.id+':'+day())) continue;
    let res; try { res = await pr.run(env, p); } catch (e) { res = {status: 0, body: String(e)}; }
    if (res && res.bin && res.bin.length > 2000){ await env.KV.put('last:'+pr.id, JSON.stringify({at:Date.now(), status:200, body:'ok'}), {expirationTtl:2764800}); return {bin: res.bin, prov: pr.id}; }
    await env.KV.put('last:'+pr.id, JSON.stringify({at:Date.now(), status:res.status, body:String(res.body||'').slice(0,240)}), {expirationTtl:2764800});
    if ([401, 402, 403, 429].indexOf(res.status) >= 0) await env.KV.put('out:'+pr.id+':'+day(), '1', {expirationTtl:172800});
  }
  return null; }
// ── nightly pool: the app queues prompts, the cron turns leftover budget into photos
async function poolIndex(env){ return (await env.KV.get('pool:index', 'json')) || []; }
async function fillPool(env, ctx, max){
  const q = (await env.KV.get('pool:queue', 'json')) || []; if (!q.length) return 0;
  const idx = await poolIndex(env); let made = 0; const started = Date.now();
  while (q.length && made < max && Date.now() - started < 600000){
    const job = q.shift(); const r = await chain(env, ctx, job.p, 4); if (!r) { q.unshift(job); break; }
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
    await env.KV.put('pool:img:'+id, r.bin, {metadata:{pid: job.pid}}); idx.push({id: id, pid: job.pid, m: job.m || '', d: (job.d || '').slice(0,160), at: Date.now(), by: r.prov}); made++;
  }
  while (idx.length > 6000){ const old = idx.shift(); await env.KV.delete('pool:img:'+old.id); }
  await env.KV.put('pool:index', JSON.stringify(idx)); await env.KV.put('pool:queue', JSON.stringify(q.slice(0, 600)));
  return made; }
// ── AI Horde: free crowdsourced image generation (async). Jobs are submitted from pool:queue and collected by the cron.
const HORDE = 'https://aihorde.net/api/v2';
const HNEG = 'cartoon, anime, illustration, painting, drawing, 3d render, cgi, doll, plastic skin, airbrushed, old, elderly, wrinkles, deformed, extra fingers, blurry, text, watermark, nsfw, nude';
function hordeH(env){ return {'content-type':'application/json', 'apikey': env.HORDE_KEY || '0000000000', 'Client-Agent': 'mirage:1.0:private'}; }
async function hordeModel(env){
  const c = await env.KV.get('horde:model', 'json'); if (c && Date.now() - c.at < 3600000) return c.name ? c : null;
  let pick = null, alt = null;
  try {
    const r = await fetch(HORDE + '/status/models?type=image', {headers: hordeH(env), signal: AbortSignal.timeout(15000)}); const list = await r.json();
    const prefs = ['flux.1-schnell', 'juggernaut xl', 'realvis', 'albedobase xl', 'icbinp xl', 'icbinp', 'realistic vision', 'epicrealism', 'dreamshaper xl'];
    for (const p of prefs){
      const ms = list.filter(function(m){ return String(m.name).toLowerCase().indexOf(p) >= 0 && m.count > 0; }).sort(function(a, b){ return b.count - a.count; });
      if (!ms.length) continue; const m = ms[0];
      const cand = {name: m.name, flux: String(m.name).toLowerCase().indexOf('flux') >= 0, eta: m.eta || 0, count: m.count, queued: Math.round(m.queued || 0)};
      // a huge queue (counted in megapixel-steps) means new accounts with no kudos wait a long time
      if (cand.eta <= 1200 && cand.queued < 50000000){ pick = cand; break; } if (!alt || cand.queued < alt.queued) alt = cand;
    }
  } catch (e) {}
  const chosen = pick || alt; await env.KV.put('horde:model', JSON.stringify(Object.assign({at: Date.now()}, chosen || {name: null})), {expirationTtl: 7200});
  return chosen; }
function hordeParams(m, small){ const params = m.flux ? {sampler_name: 'k_euler', cfg_scale: 1, steps: 4} : {sampler_name: 'k_dpmpp_2m', karras: true, cfg_scale: 5, steps: small ? 20 : 26};
  params.width = small ? 640 : 768; params.height = small ? 800 : 960; params.n = 1; return params; }
function hordePrompt(job){ return (job.p + SAFE).slice(0, 1600) + ' ### ' + HNEG; }
// Horde hands back finished images as links on its R2 storage (Cloudflare object storage), never on the blocked API host
function r2ok(u){ try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(r2\.cloudflarestorage\.com|r2\.dev)$/.test(x.hostname); } catch (e) { return false; } }
async function hordeKeep(env, idx, job, src){
  let bin = null, ct = 'image/webp';
  if (String(src).indexOf('http') === 0){ const ir = await fetch(src, {signal: AbortSignal.timeout(20000)}); if (!ir.ok) return 'img:' + ir.status; ct = ir.headers.get('content-type') || ct; bin = await ir.arrayBuffer(); }
  else bin = b64(src).buffer;
  if (!bin || bin.byteLength < 3000) return 'tiny';
  const id = 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await env.KV.put('pool:img:' + id, bin, {metadata: {pid: job.pid, ct: ct}});
  idx.push({id: id, pid: job.pid, m: job.m || '', d: (job.d || '').slice(0, 160), at: Date.now(), by: 'horde'}); return null; }
async function hordeLog(env, add){ const prev = (await env.KV.get('last:horde', 'json')) || {};
  const o = Object.assign({}, prev, add, {at: Date.now(), total: (prev.total || 0) + (add.stored || 0), log: (prev.log || []).concat(add.log || []).slice(-6)});
  await env.KV.put('last:horde', JSON.stringify(o), {expirationTtl: 2764800}); }
// Jobs lent to the phone come back to the queue after 45 minutes if the phone never reports back
async function hordeUnlend(env, q){ const lent = (await env.KV.get('horde:lent', 'json')) || []; const keep = [];
  for (const l of lent){ if (Date.now() - l.at > 2700000){ if ((l.job.tries || 0) < 2) q.push(l.job); } else keep.push(l); }
  if (keep.length !== lent.length) await env.KV.put('horde:lent', JSON.stringify(keep)); return keep; }
async function hordeSubmit(env, job, small){
  const m = await hordeModel(env); if (!m) return {err: 'no model'};
  const params = hordeParams(m, small);
  const body = {prompt: hordePrompt(job), params: params, nsfw: false, censor_nsfw: true, trusted_workers: false, slow_workers: true, models: [m.name], r2: true, shared: false};
  try {
    const r = await fetch(HORDE + '/generate/async', {method: 'POST', headers: hordeH(env), body: JSON.stringify(body), signal: AbortSignal.timeout(20000)});
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
    if (r.ok && j.id) return {id: j.id, model: m.name};
    return {err: r.status + ':' + (j.rc || '') + ':' + String(j.message || t).replace(/\s+/g, ' ').slice(0, 150), status: r.status};
  } catch (e) { return {err: 'err:' + String(e).slice(0, 80)}; } }
async function hordeTick(env, budgetMs){
  const started = Date.now(); const log = [];
  const pend = (await env.KV.get('horde:pending', 'json')) || []; const q = (await env.KV.get('pool:queue', 'json')) || [];
  const idx = await poolIndex(env); const keep = []; let stored = 0, submitted = 0;
  for (const pj of pend){
    if (Date.now() - started > budgetMs){ keep.push(pj); continue; }
    try {
      const c = await (await fetch(HORDE + '/generate/check/' + pj.id, {headers: hordeH(env), signal: AbortSignal.timeout(15000)})).json();
      const expired = !c.done && Date.now() - pj.at > 45 * 60000;
      if (c.faulted || c.is_possible === false || expired || c.message){ log.push('drop:' + (c.faulted ? 'faulted' : c.is_possible === false ? 'impossible' : expired ? 'timeout' : String(c.message).slice(0, 40)));
        if (!c.done) fetch(HORDE + '/generate/status/' + pj.id, {method: 'DELETE', headers: hordeH(env)}).catch(function(){});
        if (pj.job && (pj.tries || 0) < 2){ pj.job.tries = (pj.tries || 0) + 1; q.push(pj.job); } continue; }
      if (!c.done){ keep.push(pj); continue; }
      const s = await (await fetch(HORDE + '/generate/status/' + pj.id, {headers: hordeH(env), signal: AbortSignal.timeout(20000)})).json();
      const g = s.generations && s.generations[0];
      if (!g || g.censored || !g.img){ log.push(g && g.censored ? 'censored' : 'empty'); continue; }
      const bad = await hordeKeep(env, idx, pj.job, g.img); if (bad){ log.push(bad); continue; } stored++;
    } catch (e) { keep.push(pj); log.push('err:' + String(e).slice(0, 60)); }
  }
  const max = env.HORDE_KEY ? 8 : 3; await hordeUnlend(env, q);
  const banned = await env.KV.get('horde:ipban');
  while (!banned && keep.length < max && q.length && Date.now() - started < budgetMs){
    const job = q.shift(); let res = await hordeSubmit(env, job, false);
    if (res.err && /kudos|upfront|size|resolution|steps|pixels/i.test(res.err)) res = await hordeSubmit(env, job, true);
    if (res.id){ keep.push({id: res.id, at: Date.now(), job: job, tries: job.tries || 0, model: res.model}); submitted++; }
    else { q.unshift(job); log.push('submit:' + res.err); if (/TimeoutIP/.test(res.err)) await env.KV.put('horde:ipban', '1', {expirationTtl: 21600}); break; }
  }
  if (stored){ while (idx.length > 6000){ const old = idx.shift(); await env.KV.delete('pool:img:' + old.id); } await env.KV.put('pool:index', JSON.stringify(idx)); }
  await env.KV.put('horde:pending', JSON.stringify(keep)); await env.KV.put('pool:queue', JSON.stringify(q.slice(0, 600)));
  await hordeLog(env, {pending: keep.length, stored: stored, submitted: submitted, model: keep[0] && keep[0].model, log: log.slice(-6)});
  return stored; }
async function rss(u, n, tag){ const out=[]; try{ const r = await fetch(u, {headers:{'user-agent':'Mozilla/5.0 (mirage news)'}}); const x = await r.text(); const re = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g; let m; while((m = re.exec(x)) && out.length < n){ const t = decode(m[1]).replace(/\s+-\s+[^-]{2,40}$/,''); if(t) out.push(tag ? t+' ('+tag+')' : t); } }catch(e){} return out; }
export default {
  async scheduled(event, env, ctx){
    const t = new Date(event.scheduledTime || Date.now()); const h = t.getUTCHours(), mi = t.getUTCMinutes(); const cron = String(event.cron || '');
    // Cloudflare Flux: at 00:05 and 00:35 UTC (fresh day) and every 20 min at 21-23 UTC (leftover budget). AI Horde: every other 10-minute run.
    const cf = cron.indexOf('*/10') !== 0 || (h >= 21 && mi % 20 < 10);
    ctx.waitUntil(cf ? fillPool(env, ctx, h === 0 ? 60 : 30) : hordeTick(env, 240000)); },
  async fetch(req, env, ctx){
    const url = new URL(req.url); const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, {headers: CORS});
    if (path === '/') return J({ok:true, app:'mirage-api'});
    const key = req.headers.get('x-mirage-key') || url.searchParams.get('k');
    if (!env.MIRAGE_KEY || key !== env.MIRAGE_KEY) return J({error:'unauthorized'}, 401);
    if (path === '/usage'){ const u = await used(env); const d = new Date(); const reset = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()+1);
      const provs = []; for (const pr of PROVIDERS){ provs.push({id: pr.id, name: pr.name, on: !!env[pr.key], out: !!(await env.KV.get('out:'+pr.id+':'+day())), last: await env.KV.get('last:'+pr.id, 'json')}); }
      const lh = await env.KV.get('last:horde', 'json'); const hp = (await env.KV.get('horde:pending', 'json')) || []; const hl = (await env.KV.get('horde:lent', 'json')) || [];
      provs.push({id: 'horde', name: 'AI Horde', on: true, out: false, last: lh, pending: hp.length + hl.length, txt: lh ? (lh.total || 0) + ' made, ' + (hp.length + hl.length) + ' in progress (made while the app is open)' : 'starts when you open the app'});
      const idx = await poolIndex(env); const q = (await env.KV.get('pool:queue', 'json')) || [];
      return J({used:Math.round(u), limit:LIMIT, left:Math.max(0, Math.round(LIMIT-u)), resetAt:reset, providers: provs, pool: idx.length, queue: q.length, cost:{normal:COST4, sharp:COST8}, hf: !!env.HF_TOKEN}); }
    if (path === '/news'){
      const c = await env.KV.get('news', 'json'); if (c && Date.now() - c.at < 3600000) return J(c);
      const parts = await Promise.all([ rss('https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', 8), rss('https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-US&gl=US&ceid=US:en', 4, 'entertainment'), rss('https://news.google.com/rss?hl=nl&gl=BE&ceid=BE:nl', 3, 'Belgium'), rss('https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en', 3, 'sports'), rss('https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en', 3, 'tech') ]);
      const items = [].concat(parts[0], parts[1], parts[2], parts[3], parts[4]); const data = {at: Date.now(), items: items};
      if (items.length) ctx.waitUntil(env.KV.put('news', JSON.stringify(data), {expirationTtl: 7200}));
      return J(data);
    }
    if (path === '/img'){
      const p = (url.searchParams.get('p') || '').slice(0, 1700); if (!p) return J({error:'missing prompt'}, 400);
      const r = await chain(env, ctx, p, url.searchParams.get('st') === '8' ? 8 : 4);
      if (r) return new Response(r.bin, {headers: Object.assign({'content-type':'image/jpeg','cache-control':'private, max-age=31536000','x-provider':r.prov}, CORS)});
      return J({limit:true}, 429);
    }
    if (path === '/queue' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      const add2 = (Array.isArray(b.jobs) ? b.jobs : []).filter(function(j){ return j && typeof j.p === 'string' && j.p.length < 1700; }).slice(0, 300).map(function(j){ return {p: j.p, pid: String(j.pid||''), m: String(j.m||''), d: String(j.d||'')}; });
      const q = ((await env.KV.get('pool:queue', 'json')) || []).concat(add2).slice(-600); await env.KV.put('pool:queue', JSON.stringify(q));
      return J({queue: q.length}); }
    if (path === '/horde/jobs' && req.method === 'POST'){
      let b = {}; try { b = await req.json(); } catch(e) {}
      const n = Math.max(0, Math.min(4, parseInt(b.n, 10) || 0)); const q = (await env.KV.get('pool:queue', 'json')) || [];
      const lent = await hordeUnlend(env, q); const m = (await hordeModel(env)) || {name: 'Flux.1-Schnell fp8 (Compact)', flux: true};
      const out = [];
      while (out.length < n && q.length){ const job = q.shift(); const lid = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); lent.push({lid: lid, job: job, at: Date.now()}); out.push({lid: lid, prompt: hordePrompt(job)}); }
      if (out.length){ await env.KV.put('horde:lent', JSON.stringify(lent.slice(-60))); await env.KV.put('pool:queue', JSON.stringify(q.slice(0, 600))); }
      return J({key: env.HORDE_KEY || '0000000000', model: m.name, params: hordeParams(m, false), small: hordeParams(m, true), jobs: out, queue: q.length}); }
    if (path === '/horde/done' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      const lent = (await env.KV.get('horde:lent', 'json')) || []; const i = lent.findIndex(function(l){ return l.lid === b.lid; });
      if (i < 0) return J({error:'unknown job'}, 404);
      const l = lent[i]; const why = String(b.fail || '').slice(0, 60);
      if (!why && !r2ok(b.url)){ let host = ''; try { host = new URL(b.url).hostname; } catch(e) {} await hordeLog(env, {log: ['badhost:' + host.slice(0, 60)]}); return J({error:'bad url'}, 400); }
      lent.splice(i, 1); await env.KV.put('horde:lent', JSON.stringify(lent));
      let bad = why ? 'phone:' + why : null;
      if (!bad){ const idx = await poolIndex(env); try { bad = await hordeKeep(env, idx, l.job, b.url); } catch(e) { bad = 'err:' + String(e).slice(0, 50); }
        if (!bad){ while (idx.length > 6000){ const old = idx.shift(); await env.KV.delete('pool:img:' + old.id); } await env.KV.put('pool:index', JSON.stringify(idx)); await hordeLog(env, {stored: 1, by: 'phone'}); return J({ok: true}); } }
      if ((l.job.tries || 0) < 2){ l.job.tries = (l.job.tries || 0) + 1; const q = (await env.KV.get('pool:queue', 'json')) || []; q.push(l.job); await env.KV.put('pool:queue', JSON.stringify(q.slice(0, 600))); }
      await hordeLog(env, {log: [bad]}); return J({ok: false, err: bad}); }
    if (path === '/pool'){ const since = parseInt(url.searchParams.get('since') || '0', 10); const idx = await poolIndex(env); return J({items: idx.filter(function(x){ return x.at > since; }).slice(-800)}); }
    if (path === '/pool/img'){ const id = url.searchParams.get('id') || ''; const v = await env.KV.getWithMetadata('pool:img:'+id, 'arrayBuffer'); if (!v || !v.value) return J({error:'not found'}, 404);
      return new Response(v.value, {headers: Object.assign({'content-type': (v.metadata && v.metadata.ct) || 'image/jpeg','cache-control':'private, max-age=31536000'}, CORS)}); }
    if (path === '/search' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      const q = String((b && b.q) || '').slice(0, 600).trim(); if (!q || !(env.GEMINI_KEY || env.TAVILY_KEY)) return J({facts: null});
      const ck = 'web:' + (await sha(q.toLowerCase())); const hit = await env.KV.get(ck);
      if (hit !== null) return J({facts: hit || null, cached: true});
      let facts;
      if (env.TAVILY_KEY){ const t0 = Date.now(); try { const tv = await tavilySearch(env, q); facts = tv.facts; await env.KV.put('last:web', JSON.stringify({at: Date.now(), ok: 'tavily', ms: Date.now() - t0, query: tv.query, q: q.slice(0, 80)}), {expirationTtl: 2764800}); }
        catch (e) { await env.KV.put('last:webfail', JSON.stringify({at: Date.now(), err: String(e).slice(0, 160), q: q.slice(0, 80)}), {expirationTtl: 2764800}); } }
      if (facts === undefined && env.GEMINI_KEY) facts = await webSearch(env, q);
      if (facts !== undefined) ctx.waitUntil(env.KV.put(ck, facts || '', {expirationTtl: 21600}));
      return J({facts: facts || null});
    }
    if (path === '/llm' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      if (!b || !Array.isArray(b.messages) || !b.messages.length) return J({error:'no messages'}, 400);
      const smart = b.tier === 'smart';
      const messages = b.messages.slice(-40).map(function(m){ return {role: m.role === 'assistant' ? 'assistant' : (m.role === 'system' ? 'system' : 'user'), content: String(m.content || '').slice(0, 24000)}; });
      const imgs = Array.isArray(b.images) ? b.images.filter(function(x){ return typeof x === 'string' && x.indexOf('data:image/') === 0 && x.length < 3000000; }).slice(0, 4) : [];
      const est = (smart ? 40 : 14) + imgs.length * 6;
      const params = {max_tokens: smart ? 3000 : Math.min(1500, b.max_tokens || 1100), temperature: 0.9};
      if (smart) params.reasoning_effort = 'low'; else params.chat_template_kwargs = {enable_thinking: false};
      const withImgs = function(ms){ if (!imgs.length) return ms; const c = ms.slice(); const last = c[c.length-1]; c[c.length-1] = {role: last.role, content: [{type:'text', text: last.content}].concat(imgs.map(function(u){ return {type:'image_url', image_url:{url:u}}; }))}; return c; };
      const run = function(ms, stream){ return env.AI.run(FAST, Object.assign({}, params, {messages: ms, stream: !!stream})); };
      const fallback = async function(){ const r = await textFallback(env, messages, 3000, withImgs); return r ? J({text: r.text, via: r.prov}) : J({limit:true}, 429); };
      if (b.fb === 1 || await env.KV.get('cf-out:'+day())) return fallback();
      try {
        if (b.stream){ let s; try { s = await run(withImgs(messages), true); } catch(e){ if (!imgs.length) throw e; s = await run(messages, true); } add(env, ctx, est); return new Response(s, {headers: Object.assign({'content-type':'text/event-stream','cache-control':'no-cache'}, CORS)}); }
        let out; try { out = await run(withImgs(messages), false); } catch(e){ if (!imgs.length) throw e; out = await run(messages, false); }
        const n = out && out.usage && out.usage.neurons; add(env, ctx, n || est);
        const msg = out && out.choices && out.choices[0] && out.choices[0].message; const text = (msg && msg.content) || (out && out.response) || '';
        return J({text: text, neurons: n || null});
      } catch (e) { const m = String((e && e.message) || e); if (isQuota(m)) ctx.waitUntil(env.KV.put('cf-out:'+day(), '1', {expirationTtl:3600})); return fallback(); }
    }
    return J({error:'not found'}, 404);
  }
};
