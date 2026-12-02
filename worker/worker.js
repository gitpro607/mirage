// mirage-api: free backend for Mirage on Cloudflare Workers (free plan).
// Photos: provider chain (Cloudflare Flux first, then every provider that has a key), plus a nightly pool.
// Text: Gemma 4, then free fallbacks (Gemini, Hugging Face, Pollinations, and any provider with a key). News: Google News RSS. Web lookup: Gemma 4 + Google Search. Every route needs x-mirage-key (or ?k=).
const FAST = '@cf/google/gemma-4-26b-a4b-it';
const IMG = '@cf/black-forest-labs/flux-1-schnell';
const LIMIT = 9000;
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
  {id:'hf', key:'HF_TOKEN', name:'Hugging Face', run: async function(env, p){
    const H = {'Authorization':'Bearer '+env.HF_TOKEN,'content-type':'application/json'}; const log = [];
    const routes = [
      ['together', 'https://router.huggingface.co/together/v1/images/generations', {model:'black-forest-labs/FLUX.1-schnell', prompt: p, response_format:'b64_json', n:1}],
      ['nebius', 'https://router.huggingface.co/nebius/v1/images/generations', {model:'black-forest-labs/flux-schnell', prompt: p, response_format:'b64_json'}],
      ['fal', 'https://router.huggingface.co/fal-ai/fal-ai/flux/schnell', {prompt: p, num_inference_steps: 4}],
      ['hf-inference', 'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell', {inputs: p}],
    ];
    for (const rt of routes){
      try { const r = await fetch(rt[1], {method:'POST', headers: H, body: JSON.stringify(rt[2])});
        const ct = r.headers.get('content-type') || '';
        if (r.ok && ct.indexOf('image/') === 0) return {bin: new Uint8Array(await r.arrayBuffer())};
        const body = await r.text();
        if (r.ok){ try { const bin = await bytesFromJson(JSON.parse(body)); if (bin) return {bin: bin}; } catch(e){} }
        log.push(rt[0] + ':' + r.status + ':' + body.slice(0, 60));
        if (r.status === 402) return {status: 402, body: log.join(' | ')};
      } catch (e) { log.push(rt[0] + ':err:' + String(e).slice(0, 60)); }
    }
    return {status: 404, body: log.join(' | ')}; }},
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
const OAI = [
  {id:'gemini', key:'GEMINI_KEY', vision:true, url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', models:['gemini-3.5-flash-lite','gemini-flash-lite-latest','gemini-3.5-flash','gemma-4-26b-a4b-it']},
  {id:'hf', key:'HF_TOKEN', url:'https://router.huggingface.co/v1/chat/completions', models:['meta-llama/Llama-3.3-70B-Instruct','google/gemma-3-27b-it','Qwen/Qwen2.5-72B-Instruct','meta-llama/Llama-3.1-8B-Instruct']},
  {id:'groq', key:'GROQ_KEY', url:'https://api.groq.com/openai/v1/chat/completions', models:['llama-3.3-70b-versatile','llama-3.1-8b-instant']},
  {id:'cerebras', key:'CEREBRAS_KEY', url:'https://api.cerebras.ai/v1/chat/completions', models:['llama-3.3-70b','llama3.1-8b']},
  {id:'openrouter', key:'OPENROUTER_KEY', url:'https://openrouter.ai/api/v1/chat/completions', models:['meta-llama/llama-3.3-70b-instruct:free','google/gemma-3-27b-it:free']},
  {id:'mistral', key:'MISTRAL_KEY', url:'https://api.mistral.ai/v1/chat/completions', models:['mistral-small-latest']},
  {id:'together', key:'TOGETHER_KEY', url:'https://api.together.xyz/v1/chat/completions', models:['meta-llama/Llama-3.3-70B-Instruct-Turbo-Free']},
  {id:'pollinations', key:'POLLI_KEY', url:'https://gen.pollinations.ai/v1/chat/completions', models:['openai']},
  {id:'pollinations-free', key:null, url:'https://text.pollinations.ai/openai', models:['openai']},
];
async function textFallback(env, messages, maxTok, withImgs){
  const log = [];
  for (const pv of OAI){
    if (pv.key && !env[pv.key]) continue;
    if (await env.KV.get('tout:'+pv.id+':'+day())) continue;
    for (const model of pv.models){
      try {
        const H = {'content-type':'application/json'}; if (pv.key) H.Authorization = 'Bearer ' + env[pv.key];
        const ac = new AbortController(); const t = setTimeout(function(){ ac.abort(); }, 25000);
        const r = await fetch(pv.url, {method:'POST', headers:H, signal: ac.signal, body: JSON.stringify({model: model, messages: (pv.vision && withImgs) ? withImgs(messages) : messages, max_tokens: maxTok, temperature: 0.9})});
        clearTimeout(t);
        const body = await r.text();
        if (r.ok){ let text = ''; try { const j = JSON.parse(body); const m = j.choices && j.choices[0] && j.choices[0].message; text = (m && m.content) || ''; } catch(e){ text = body; }
          text = String(text).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
          if (text){ await env.KV.put('last:txt', JSON.stringify({at: Date.now(), ok: pv.id + '/' + model, tried: log}), {expirationTtl: 2764800}); return {text: text, prov: pv.id}; } }
        log.push(pv.id + '/' + model + ':' + r.status + ':' + body.slice(0, 80));
        if (r.status === 401 || r.status === 402 || r.status === 403){ if (r.status === 402) await env.KV.put('tout:'+pv.id+':'+day(), '1', {expirationTtl: 172800}); break; }
      } catch (e) { log.push(pv.id + '/' + model + ':err:' + String(e).slice(0, 60)); }
    }
  }
  await env.KV.put('last:txt', JSON.stringify({at: Date.now(), ok: null, tried: log}), {expirationTtl: 2764800});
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
async function cfImage(env, ctx, p, steps){
  const cost = steps === 8 ? COST8 : COST4; if ((await used(env)) + cost > LIMIT) return null;
  try { const out = await env.AI.run(IMG, {prompt: p, steps: steps}); await addNow(env, cost); if (out && out.image) return b64(out.image); }
  catch (e) { const m = String((e && e.message) || e); if (isQuota(m)) await env.KV.put('cf-out:'+day(), '1', {expirationTtl:172800}); else await env.KV.put('last:cf', JSON.stringify({at:Date.now(), status:0, body:m.slice(0,240)}), {expirationTtl:2764800}); }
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
async function rss(u, n, tag){ const out=[]; try{ const r = await fetch(u, {headers:{'user-agent':'Mozilla/5.0 (mirage news)'}}); const x = await r.text(); const re = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g; let m; while((m = re.exec(x)) && out.length < n){ const t = decode(m[1]).replace(/\s+-\s+[^-]{2,40}$/,''); if(t) out.push(tag ? t+' ('+tag+')' : t); } }catch(e){} return out; }
export default {
  async scheduled(event, env, ctx){ const h = new Date(event.scheduledTime || Date.now()).getUTCHours(); ctx.waitUntil(fillPool(env, ctx, h === 0 ? 60 : 30)); },
  async fetch(req, env, ctx){
    const url = new URL(req.url); const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, {headers: CORS});
    if (path === '/') return J({ok:true, app:'mirage-api'});
    const key = req.headers.get('x-mirage-key') || url.searchParams.get('k');
    if (!env.MIRAGE_KEY || key !== env.MIRAGE_KEY) return J({error:'unauthorized'}, 401);
    if (path === '/usage'){ const u = await used(env); const d = new Date(); const reset = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()+1);
      const provs = []; for (const pr of PROVIDERS){ provs.push({id: pr.id, name: pr.name, on: !!env[pr.key], out: !!(await env.KV.get('out:'+pr.id+':'+day())), last: await env.KV.get('last:'+pr.id, 'json')}); }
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
    if (path === '/pool'){ const since = parseInt(url.searchParams.get('since') || '0', 10); const idx = await poolIndex(env); return J({items: idx.filter(function(x){ return x.at > since; }).slice(-800)}); }
    if (path === '/pool/img'){ const id = url.searchParams.get('id') || ''; const v = await env.KV.get('pool:img:'+id, 'arrayBuffer'); if (!v) return J({error:'not found'}, 404);
      return new Response(v, {headers: Object.assign({'content-type':'image/jpeg','cache-control':'private, max-age=31536000'}, CORS)}); }
    if (path === '/search' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      const q = String((b && b.q) || '').slice(0, 600).trim(); if (!q || !env.GEMINI_KEY) return J({facts: null});
      const ck = 'web:' + (await sha(q.toLowerCase())); const hit = await env.KV.get(ck);
      if (hit !== null) return J({facts: hit || null, cached: true});
      const facts = await webSearch(env, q);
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
      const fallback = async function(){ const r = await textFallback(env, messages, smart ? 2000 : Math.min(1500, b.max_tokens || 1100), withImgs); return r ? J({text: r.text, via: r.prov}) : J({limit:true}, 429); };
      if (b.fb === 1 || await env.KV.get('cf-out:'+day())) return fallback();
      try {
        if (b.stream){ let s; try { s = await run(withImgs(messages), true); } catch(e){ if (!imgs.length) throw e; s = await run(messages, true); } add(env, ctx, est); return new Response(s, {headers: Object.assign({'content-type':'text/event-stream','cache-control':'no-cache'}, CORS)}); }
        let out; try { out = await run(withImgs(messages), false); } catch(e){ if (!imgs.length) throw e; out = await run(messages, false); }
        const n = out && out.usage && out.usage.neurons; add(env, ctx, n || est);
        const msg = out && out.choices && out.choices[0] && out.choices[0].message; const text = (msg && msg.content) || (out && out.response) || '';
        return J({text: text, neurons: n || null});
      } catch (e) { const m = String((e && e.message) || e); if (isQuota(m)) ctx.waitUntil(env.KV.put('cf-out:'+day(), '1', {expirationTtl:172800})); return fallback(); }
    }
    return J({error:'not found'}, 404);
  }
};
