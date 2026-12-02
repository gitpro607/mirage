// mirage-api: free backend for Mirage on Cloudflare Workers (free plan).
// Images: Flux-1-schnell. Text: Gemma 4 (thinking off = fast/cheap, low thinking = smart). News: Google News RSS.
// Every route needs the x-mirage-key header (or ?k=) so nobody else can use up the free daily budget.
const FAST = '@cf/google/gemma-4-26b-a4b-it';
const IMG = '@cf/black-forest-labs/flux-1-schnell';
const LIMIT = 9300;
const IMG_COST = 58;
const SAFE = ', adult, fully clothed, safe for work, no text, no watermark';
const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,x-mirage-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Max-Age':'86400'};
function J(o, s){ return new Response(JSON.stringify(o), {status: s||200, headers: Object.assign({'content-type':'application/json'}, CORS)}); }
function day(){ return new Date().toISOString().slice(0,10); }
async function used(env){ return parseFloat(await env.KV.get('u:'+day()) || '0'); }
function add(env, ctx, n){ ctx.waitUntil((async function(){ const k='u:'+day(); const v=parseFloat(await env.KV.get(k)||'0')+(n||0); await env.KV.put(k, String(Math.round(v*10)/10), {expirationTtl:172800}); })()); }
function decode(s){ return s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim(); }
function month(){ return new Date().toISOString().slice(0,7); }
async function hfImage(env, prompt, steps){
  if (!env.HF_TOKEN) return null; if (await env.KV.get('hf-out:'+month())) return null;
  try { const r = await fetch('https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell', {method:'POST', headers:{'Authorization':'Bearer '+env.HF_TOKEN,'content-type':'application/json','accept':'image/jpeg'}, body: JSON.stringify({inputs: prompt, parameters:{num_inference_steps: Math.min(steps, 4)}})});
    if (r.status === 402 || r.status === 429){ await env.KV.put('hf-out:'+month(), '1', {expirationTtl: 2764800}); return null; }
    if (!r.ok || !(r.headers.get('content-type')||'').startsWith('image/')) return null;
    return new Uint8Array(await r.arrayBuffer()); } catch (e) { return null; } }
async function rss(u, n, tag){ const out=[]; try{ const r = await fetch(u, {headers:{'user-agent':'Mozilla/5.0 (mirage news)'}}); const x = await r.text(); const re = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g; let m; while((m = re.exec(x)) && out.length < n){ const t = decode(m[1]).replace(/\s+-\s+[^-]{2,40}$/,''); if(t) out.push(tag ? t+' ('+tag+')' : t); } }catch(e){} return out; }
export default {
  async fetch(req, env, ctx){
    const url = new URL(req.url); const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, {headers: CORS});
    if (path === '/') return J({ok:true, app:'mirage-api'});
    const key = req.headers.get('x-mirage-key') || url.searchParams.get('k');
    if (!env.MIRAGE_KEY || key !== env.MIRAGE_KEY) return J({error:'unauthorized'}, 401);
    if (path === '/usage'){ const u = await used(env); const d = new Date(); const reset = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()+1); const hf = !env.HF_TOKEN ? false : ((await env.KV.get('hf-out:'+month())) ? 'out' : true); return J({used:Math.round(u), limit:LIMIT, left:Math.max(0, Math.round(LIMIT-u)), resetAt:reset, hf:hf}); }
    if (path === '/news'){
      const c = await env.KV.get('news', 'json'); if (c && Date.now() - c.at < 3600000) return J(c);
      const parts = await Promise.all([ rss('https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', 8), rss('https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-US&gl=US&ceid=US:en', 4, 'entertainment'), rss('https://news.google.com/rss?hl=nl&gl=BE&ceid=BE:nl', 3, 'Belgium') ]);
      const items = [].concat(parts[0], parts[1], parts[2]); const data = {at: Date.now(), items: items};
      if (items.length) ctx.waitUntil(env.KV.put('news', JSON.stringify(data), {expirationTtl: 7200}));
      return J(data);
    }
    if (path === '/img'){
      const p = (url.searchParams.get('p') || '').slice(0, 1700); if (!p) return J({error:'missing prompt'}, 400);
      const steps = url.searchParams.get('st') === '8' ? 8 : 4; const cost = steps === 8 ? 96 : IMG_COST;
      const imgRes = function(bin, prov){ return new Response(bin, {headers: Object.assign({'content-type':'image/jpeg','cache-control':'private, max-age=31536000','x-provider':prov,'Access-Control-Expose-Headers':'x-provider'}, CORS)}); };
      let cfLimited = (await used(env)) + cost > LIMIT;
      if (!cfLimited){
        try { const out = await env.AI.run(IMG, {prompt: p + SAFE, steps: steps}); add(env, ctx, cost);
          if (out && out.image) return imgRes(Uint8Array.from(atob(out.image), function(c){ return c.charCodeAt(0); }), 'cf');
        } catch (e) { const m = String((e && e.message) || e); cfLimited = /neuron|limit|quota|exceed|capacity|4006/i.test(m); if (!cfLimited) return J({error: m.slice(0,240)}, 502); }
      }
      const hb = await hfImage(env, p + SAFE, steps); if (hb) return imgRes(hb, 'hf');
      return J({limit:true}, 429);
    }
    if (path === '/llm' && req.method === 'POST'){
      let b; try { b = await req.json(); } catch(e) { return J({error:'bad json'}, 400); }
      if (!b || !Array.isArray(b.messages) || !b.messages.length) return J({error:'no messages'}, 400);
      const smart = b.tier === 'smart';
      const messages = b.messages.slice(-40).map(function(m){ return {role: m.role === 'assistant' ? 'assistant' : (m.role === 'system' ? 'system' : 'user'), content: String(m.content || '').slice(0, 24000)}; });
      const imgs = Array.isArray(b.images) ? b.images.filter(function(x){ return typeof x === 'string' && x.indexOf('data:image/') === 0 && x.length < 3000000; }).slice(0, 4) : [];
      const est = (smart ? 40 : 12) + imgs.length * 6;
      if ((await used(env)) + est > LIMIT) return J({limit:true}, 429);
      const params = {max_tokens: smart ? 3000 : Math.min(1500, b.max_tokens || 1100), temperature: 0.9};
      if (smart) params.reasoning_effort = 'low'; else params.chat_template_kwargs = {enable_thinking: false};
      const withImgs = function(ms){ if (!imgs.length) return ms; const c = ms.slice(); const last = c[c.length-1]; c[c.length-1] = {role: last.role, content: [{type:'text', text: last.content}].concat(imgs.map(function(u){ return {type:'image_url', image_url:{url:u}}; }))}; return c; };
      const run = function(ms, stream){ return env.AI.run(FAST, Object.assign({}, params, {messages: ms, stream: !!stream})); };
      try {
        if (b.stream){ let s; try { s = await run(withImgs(messages), true); } catch(e){ if (!imgs.length) throw e; s = await run(messages, true); } add(env, ctx, est); return new Response(s, {headers: Object.assign({'content-type':'text/event-stream','cache-control':'no-cache'}, CORS)}); }
        let out; try { out = await run(withImgs(messages), false); } catch(e){ if (!imgs.length) throw e; out = await run(messages, false); }
        const n = out && out.usage && out.usage.neurons; add(env, ctx, n || est);
        const msg = out && out.choices && out.choices[0] && out.choices[0].message; const text = (msg && msg.content) || (out && out.response) || '';
        return J({text: text, neurons: n || null});
      } catch (e) { const m = String((e && e.message) || e); const lim = /neuron|limit|quota|exceed|4006/i.test(m); return J({error: m.slice(0,240), limit: lim}, lim ? 429 : 502); }
    }
    return J({error:'not found'}, 404);
  }
};
