// ───────────────────────── procedural "photos" ─────────────────────────
const Scenes = (() => {
  const W = 720, H = 900;
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const rr = (r, a, b) => a + r() * (b - a);
  function hex(c){ c = c.replace('#',''); return [parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16)]; }
  function mix(a, b, t){ const A = hex(a), B = hex(b); return '#' + A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join(''); }
  function rgba(c, al){ const [r,g,b] = hex(c); return `rgba(${r},${g},${b},${al})`; }
  function vgrad(ctx, y0, y1, stops){ const g = ctx.createLinearGradient(0,y0,0,y1); stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1), s)); return g; }
  function glow(ctx, x, y, rad, color, a){ const g = ctx.createRadialGradient(x,y,0,x,y,rad); g.addColorStop(0, rgba(color,a)); g.addColorStop(1, rgba(color,0)); ctx.fillStyle = g; ctx.fillRect(x-rad,y-rad,rad*2,rad*2); }
  function ridge(r, n, rough){ const N = 2**n, a = new Float32Array(N+1); a[0]=r()*2-1; a[N]=r()*2-1; let step=N, amp=1; while(step>1){ const h=step/2; for(let i=h;i<N;i+=step) a[i]=(a[i-h]+a[i+h])/2+(r()*2-1)*amp; step=h; amp*=rough; } return a; }
  function fillRidge(ctx, r, base, amp, color, rough=.55, n=8){ const a = ridge(r,n,rough), N=a.length-1; ctx.beginPath(); ctx.moveTo(0,H); for(let i=0;i<=N;i++) ctx.lineTo(i/N*W, base - a[i]*amp); ctx.lineTo(W,H); ctx.closePath(); ctx.fillStyle=color; ctx.fill(); return a; }
  function stars(ctx, r, n, maxY, bright=1){ for(let i=0;i<n;i++){ const x=r()*W, y=r()*maxY, s=r()<.97?rr(r,.4,1.3):rr(r,1.4,2.4); ctx.fillStyle=`rgba(255,255,255,${rr(r,.25,.95)*bright})`; ctx.beginPath(); ctx.arc(x,y,s,0,7); ctx.fill(); if(s>1.6) glow(ctx,x,y,s*6,'#cfe0ff',.35); } }
  let noiseTile = null;
  function grain(ctx, amt){ if(!noiseTile){ noiseTile=document.createElement('canvas'); noiseTile.width=noiseTile.height=180; const c=noiseTile.getContext('2d'), d=c.createImageData(180,180); for(let i=0;i<d.data.length;i+=4){ const v=128+(Math.random()-.5)*110; d.data[i]=d.data[i+1]=d.data[i+2]=v; d.data[i+3]=255; } c.putImageData(d,0,0); }
    ctx.save(); ctx.globalCompositeOperation='overlay'; ctx.globalAlpha=amt; ctx.fillStyle=ctx.createPattern(noiseTile,'repeat'); ctx.fillRect(0,0,W,H); ctx.restore(); }
  function vignette(ctx, a=.38){ const g=ctx.createRadialGradient(W/2,H*.48,H*.25,W/2,H*.5,H*.78); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${a})`); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }
  function birds(ctx, r, n, color, y0, y1){ ctx.strokeStyle=color; ctx.lineCap='round'; for(let i=0;i<n;i++){ const x=rr(r,W*.15,W*.85), y=rr(r,y0,y1), s=rr(r,5,11); ctx.lineWidth=s/5; ctx.beginPath(); ctx.moveTo(x-s,y-s*.35); ctx.quadraticCurveTo(x-s*.4,y-s*.5,x,y); ctx.quadraticCurveTo(x+s*.4,y-s*.5,x+s,y-s*.35); ctx.stroke(); } }

  function palm(ctx, r, bx, by, height, lean, color){
    const tx = bx + lean, ty = by - height, cx = bx + lean*0.15, cy = by - height*.55;
    ctx.fillStyle = color; ctx.strokeStyle = color;
    // trunk as a tapering ribbon along a quadratic curve
    const pts = []; for(let i=0;i<=30;i++){ const t=i/30, x=(1-t)**2*bx+2*(1-t)*t*cx+t*t*tx, y=(1-t)**2*by+2*(1-t)*t*cy+t*t*ty; pts.push([x,y,(1-t)*16+6]); }
    ctx.beginPath(); pts.forEach(([x,y,w],i)=> i?ctx.lineTo(x-w/2,y):ctx.moveTo(x-w/2,y)); for(let i=pts.length-1;i>=0;i--){ const [x,y,w]=pts[i]; ctx.lineTo(x+w/2,y);} ctx.closePath(); ctx.fill();
    const n = 8 + Math.floor(r()*3);
    for(let f=0; f<n; f++){
      const ang = -Math.PI/2 + (f/(n-1)-.5)*Math.PI*1.9 + rr(r,-.15,.15);
      const len = rr(r, height*.32, height*.5), droop = rr(r,.5,1.1);
      const ex = tx + Math.cos(ang)*len, ey = ty + Math.sin(ang)*len*.55 + len*droop*.55;
      const mx = tx + Math.cos(ang)*len*.55, my = ty + Math.sin(ang)*len*.6 - len*.08;
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(tx,ty); ctx.quadraticCurveTo(mx,my,ex,ey); ctx.stroke();
      // leaflets
      for(let i=2;i<22;i++){ const t=i/22, x=(1-t)**2*tx+2*(1-t)*t*mx+t*t*ex, y=(1-t)**2*ty+2*(1-t)*t*my+t*t*ey;
        const dx=2*(1-t)*(mx-tx)+2*t*(ex-mx), dy=2*(1-t)*(my-ty)+2*t*(ey-my), L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
        const ll = (1-t*.75)*len*.2; ctx.lineWidth = 2.2;
        for(const sgn of [1,-1]){ ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+nx*ll*sgn+dx/L*ll*.35, y+ny*ll*sgn+dy/L*ll*.35+ll*.45); ctx.stroke(); } }
    }
    ctx.beginPath(); ctx.arc(tx,ty,9,0,7); ctx.fill();
  }

  const S = {};
  S.sunset = (ctx, r) => {
    const P = pick(r, [
      {sky:['#24133f','#5d2a68','#c8506f','#ff8e5a','#ffd08a'],sea:['#5a2c58','#1a0b24'],sun:'#fff1c4',pal:'#170a1c'},
      {sky:['#151d48','#4a3b80','#d06b8c','#ffad7a','#ffe0a6'],sea:['#3d3970','#0c0c22'],sun:'#fff6d8',pal:'#0f0c22'},
      {sky:['#2d1b4f','#8f3f78','#f06c6c','#ffb36b','#ffe7b0'],sea:['#6a2c4c','#180915'],sun:'#fff8e0',pal:'#1c0816'},
    ]);
    const hz = H*rr(r,.6,.67); ctx.fillStyle = vgrad(ctx,0,hz,P.sky); ctx.fillRect(0,0,W,hz);
    const sx = W*rr(r,.3,.7), sr = W*rr(r,.07,.1), sy = hz - sr*rr(r,.1,.7);
    ctx.save(); ctx.globalCompositeOperation='screen'; glow(ctx,sx,sy,W*.75,'#ffb27a',.55); glow(ctx,sx,sy,sr*3,'#ffe6b0',.6); ctx.restore();
    for(let i=0;i<9;i++){ const y=rr(r,H*.12,hz-30), w=rr(r,W*.25,W*.8), x=rr(r,-W*.2,W), hh=rr(r,3,12); ctx.fillStyle = r()<.5? rgba('#ffb0a0',rr(r,.12,.3)) : rgba('#3a1a48',rr(r,.15,.3)); ctx.beginPath(); ctx.ellipse(x+w/2,y,w/2,hh,0,0,7); ctx.fill(); }
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,hz); ctx.clip(); ctx.fillStyle=P.sun; ctx.beginPath(); ctx.arc(sx,sy,sr,0,7); ctx.fill(); ctx.restore();
    ctx.fillStyle = vgrad(ctx,hz,H,P.sea); ctx.fillRect(0,hz,W,H-hz);
    for(let y=hz+1;y<H;y+=rr(r,2.5,5.5)){ const t=(y-hz)/(H-hz), w=sr*(1.2+t*4)*rr(r,.3,1.2), x=sx+rr(r,-6,6)*(1+t*3); ctx.fillStyle=rgba(P.sun,(1-t)*.75*rr(r,.4,1)); ctx.fillRect(x-w/2,y,w,rr(r,1,2.2)+t*2); }
    for(let i=0;i<180;i++){ const y=rr(r,hz,H), t=(y-hz)/(H-hz), w=rr(r,4,30)*(1+t*2); ctx.fillStyle=rgba('#ffc2a0',rr(r,.05,.18)*(1-t*.6)); ctx.fillRect(rr(r,0,W),y,w,1+t*1.5); }
    ctx.fillStyle = P.pal; ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H*.93); ctx.bezierCurveTo(W*.3,H*.9,W*.6,H*.96,W,H*.92); ctx.lineTo(W,H); ctx.fill();
    const side = r()<.5; palm(ctx,r, side? W*.1:W*.88, H*.97, H*rr(r,.62,.8), (side?1:-1)*W*rr(r,.08,.18), P.pal);
    if(r()<.75) palm(ctx,r, side? W*.93:W*.06, H*.98, H*rr(r,.35,.55), (side?-1:1)*W*rr(r,.04,.12), P.pal);
  };
  S.city = (ctx, r) => {
    const glowc = pick(r,['#a8574a','#7a3f6e','#3e5a8a','#a06a3a']);
    ctx.fillStyle = vgrad(ctx,0,H*.75,['#05071a','#120f33','#2a1d4a',glowc]); ctx.fillRect(0,0,W,H);
    stars(ctx,r,90,H*.35,.6);
    if(r()<.5){ const mx=rr(r,W*.15,W*.85), my=rr(r,H*.08,H*.22); glow(ctx,mx,my,70,'#fff4dc',.25); ctx.fillStyle='#fff6e2'; ctx.beginPath(); ctx.arc(mx,my,18,0,7); ctx.fill(); }
    const layers = [{c:'#2b2448',hmin:.38,hmax:.68,ws:[26,60],win:4,lit:.35},{c:'#17132c',hmin:.28,hmax:.52,ws:[40,90],win:5,lit:.3},{c:'#0a0814',hmin:.12,hmax:.3,ws:[60,120],win:7,lit:.22}];
    layers.forEach((L,li) => {
      let x = -20;
      while(x < W){ const bw = rr(r,L.ws[0],L.ws[1]), bh = H*rr(r,L.hmin,L.hmax), top = H-bh;
        ctx.fillStyle = L.c; ctx.fillRect(x,top,bw,bh);
        if(r()<.3){ ctx.fillRect(x+bw*.3,top-bh*.08,bw*.4,bh*.08); }
        if(r()<.25){ ctx.fillRect(x+bw*.48,top-bh*.2,2,bh*.2); glow(ctx,x+bw*.48+1,top-bh*.2,8,'#ff3030',.9); }
        const cw=L.win+2, ch=L.win+4;
        for(let wy=top+8; wy<H-6; wy+=ch) for(let wx=x+5; wx<x+bw-L.win-3; wx+=cw){ if(r()<L.lit){ ctx.fillStyle=rgba(pick(r,['#ffd89a','#ffe7bd','#bfe3ff','#ffb36b']),rr(r,.45,.95)); ctx.fillRect(wx,wy,L.win,L.win+1); } }
        x += bw + rr(r,0,6);
      }
      if(li===0){ ctx.fillStyle = vgrad(ctx,H*.5,H*.8,['rgba(255,140,120,0)',rgba(glowc,.35),'rgba(0,0,0,0)']); ctx.fillRect(0,H*.45,W,H*.4); }
    });
    ctx.save(); ctx.globalCompositeOperation='screen';
    for(let i=0;i<26;i++){ const x=rr(r,-40,W+40), y=rr(r,H*.55,H*1.02), rad=rr(r,18,70), c=pick(r,['#ffb347','#ff6b4a','#ffe3a3','#ff9fb3','#8fd3ff']); const a=rr(r,.12,.32);
      const g=ctx.createRadialGradient(x,y,0,x,y,rad); g.addColorStop(0,rgba(c,a*.7)); g.addColorStop(.85,rgba(c,a)); g.addColorStop(1,rgba(c,0)); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,rad,0,7); ctx.fill(); }
    ctx.restore();
  };
  S.mountains = (ctx, r) => {
    const P = pick(r,[
      {sky:['#9fb6da','#e9cfd2','#fbe3cf'],far:'#c9c4db',near:'#2d2a46',mist:'#f6e6e0',sun:'#fff2df'},
      {sky:['#2b2d5c','#a65d7f','#f4ab84'],far:'#a86d88',near:'#1a1430',mist:'#f0a58a',sun:'#ffd9a8'},
      {sky:['#b9cfd0','#e7ece5','#f4f1e6'],far:'#aebdb5',near:'#1d2e27',mist:'#f1f3ec',sun:'#fffbe8'},
      {sky:['#5a7fb0','#a7c1dd','#e4ecf2'],far:'#9fb0c8',near:'#202a3c',mist:'#e8eef5',sun:'#ffffff'},
    ]);
    ctx.fillStyle = vgrad(ctx,0,H*.7,P.sky); ctx.fillRect(0,0,W,H);
    const sx=rr(r,W*.2,W*.8), sy=H*rr(r,.25,.4); glow(ctx,sx,sy,W*.6,P.sun,.6); glow(ctx,sx,sy,40,P.sun,.9);
    birds(ctx,r,Math.floor(rr(r,2,6)),rgba(P.near,.7),H*.12,H*.3);
    const n=6; for(let i=0;i<n;i++){ const t=i/(n-1), base=H*(.42+i*.1), amp=H*(.13-i*.014);
      fillRidge(ctx,r,base,amp,mix(P.far,P.near,Math.pow(t,1.3)),.52+i*.02);
      if(i<n-1){ ctx.fillStyle = vgrad(ctx,base-amp*.3,base+H*.12,[rgba(P.mist,0),rgba(P.mist,.55-i*.05),rgba(P.mist,0)]); ctx.fillRect(0,base-amp*.3,W,amp*.3+H*.12); } }
  };
  S.stars = (ctx, r) => {
    ctx.fillStyle = vgrad(ctx,0,H,['#03040c','#0a0d2a','#1a1640','#3b2955']); ctx.fillRect(0,0,W,H);
    const ax=-W*.1, ay=H*rr(r,.75,.95), bx=W*1.1, by=H*rr(r,.0,.2), dx=bx-ax, dy=by-ay, L=Math.hypot(dx,dy), nx=-dy/L, ny=dx/L;
    ctx.save(); ctx.globalCompositeOperation='screen';
    for(let i=0;i<70;i++){ const t=r(), o=(r()+r()+r()-1.5)*110, x=ax+dx*t+nx*o, y=ay+dy*t+ny*o; glow(ctx,x,y,rr(r,60,170),pick(r,['#6b4c9a','#c77dae','#3f7f9a','#e8c8a0','#5a6fb8']),rr(r,.05,.13)); }
    ctx.restore();
    for(let i=0;i<10;i++){ const t=r(), o=(r()-.5)*40, x=ax+dx*t+nx*o, y=ay+dy*t+ny*o; ctx.save(); ctx.translate(x,y); ctx.rotate(Math.atan2(dy,dx)); ctx.scale(1,.18); const g=ctx.createRadialGradient(0,0,0,0,0,rr(r,50,120)); g.addColorStop(0,'rgba(4,4,14,.35)'); g.addColorStop(1,'rgba(4,4,14,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,120,0,7); ctx.fill(); ctx.restore(); }
    for(let i=0;i<2600;i++){ const t=r(), o=(r()+r()+r()+r()-2)*90, x=ax+dx*t+nx*o, y=ay+dy*t+ny*o; ctx.fillStyle=`rgba(255,255,255,${rr(r,.2,.85)})`; ctx.fillRect(x,y,rr(r,.6,1.5),rr(r,.6,1.5)); }
    stars(ctx,r,700,H*.9);
    const a = fillRidge(ctx,r,H*.86,H*.06,'#040409',.5,7); const N=a.length-1, ti=Math.floor(rr(r,.2,.8)*N), tx=ti/N*W, ty=H*.86-a[ti]*H*.06;
    glow(ctx,tx,ty-8,90,'#ff9a3c',.45); ctx.fillStyle='#ffb35c'; ctx.beginPath(); ctx.moveTo(tx-14,ty+2); ctx.lineTo(tx,ty-18); ctx.lineTo(tx+14,ty+2); ctx.fill();
  };
  S.neon = (ctx, r, o) => {
    ctx.fillStyle='#120e12'; ctx.fillRect(0,0,W,H);
    const bh=30, bw=68; for(let y=0,row=0;y<H;y+=bh,row++) for(let x=-(row%2)*bw/2;x<W;x+=bw){ const v=Math.floor(rr(r,28,48)); ctx.fillStyle=`rgb(${v+8},${v-6},${v-2})`; ctx.fillRect(x+2,y+2,bw-4,bh-4); }
    ctx.fillStyle='rgba(0,0,0,.35)'; ctx.fillRect(0,0,W,H);
    const col = pick(r,['#ff4fb4','#3ef0ff','#ffb347','#7dff8a','#b77bff','#ff4b4b']), col2 = pick(r,['#3ef0ff','#ff4fb4','#ffe066','#b77bff']);
    const text = (o && o.text) || 'open late', font = pick(r,['Pacifico','Yellowtail','Monoton']);
    const cy = H*rr(r,.38,.5);
    ctx.save(); ctx.globalCompositeOperation='screen'; glow(ctx,W/2,cy,W*.75,col,.42); ctx.restore();
    let size = font==='Monoton'?96:130; ctx.font = `${size}px "${font}", cursive`; while(ctx.measureText(text).width > W*.8 && size>30){ size-=4; ctx.font = `${size}px "${font}", cursive`; }
    ctx.textAlign='center'; ctx.textBaseline='middle';
    if(r()<.55){ const tw=ctx.measureText(text).width; ctx.save(); ctx.strokeStyle=col2; ctx.lineWidth=5; ctx.shadowColor=col2; ctx.shadowBlur=30; const x0=W/2-tw/2-36, y0=cy-size*.85, w0=tw+72, h0=size*1.75; ctx.beginPath(); ctx.roundRect?ctx.roundRect(x0,y0,w0,h0,28):ctx.rect(x0,y0,w0,h0); ctx.stroke(); ctx.shadowBlur=8; ctx.strokeStyle=mix(col2,'#ffffff',.6); ctx.lineWidth=2; ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.fillStyle=col; ctx.shadowColor=col; ctx.shadowBlur=60; ctx.fillText(text,W/2,cy); ctx.shadowBlur=24; ctx.fillText(text,W/2,cy); ctx.shadowBlur=6; ctx.fillStyle=mix(col,'#ffffff',.65); ctx.fillText(text,W/2,cy); ctx.restore();
    ctx.fillStyle='rgba(30,22,26,.9)'; ctx.fillRect(W*.2,cy-size*1.2-90,3,90); ctx.fillRect(W*.8,cy-size*1.2-90,3,90);
  };
  S.rain = (ctx, r) => {
    ctx.fillStyle = vgrad(ctx,0,H,['#0a0f22','#121834','#1c1a33']); ctx.fillRect(0,0,W,H);
    ctx.save(); ctx.globalCompositeOperation='screen';
    for(let i=0;i<46;i++){ const x=rr(r,-60,W+60), y=rr(r,H*.15,H*1.05), rad=rr(r,30,120), c=pick(r,['#ffb347','#ff5e5e','#3ee8d0','#ff7ac2','#fff1c9','#6fa8ff']), a=rr(r,.12,.4); const g=ctx.createRadialGradient(x,y,0,x,y,rad); g.addColorStop(0,rgba(c,a)); g.addColorStop(.7,rgba(c,a*.75)); g.addColorStop(1,rgba(c,0)); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,rad,0,7); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle='rgba(20,28,48,.25)'; ctx.fillRect(0,0,W,H);
    for(let i=0;i<12;i++){ let x=rr(r,0,W), y=rr(r,-50,H*.5); const len=rr(r,H*.2,H*.6), wdt=rr(r,2,4.5); ctx.strokeStyle=`rgba(200,220,255,${rr(r,.06,.14)})`; ctx.lineWidth=wdt; ctx.beginPath(); ctx.moveTo(x,y); for(let s=0;s<len;s+=12){ x+=rr(r,-2.5,2.5); ctx.lineTo(x,y+s); } ctx.stroke(); }
    for(let i=0;i<320;i++){ const x=rr(r,0,W), y=rr(r,0,H), rad=Math.pow(r(),2.2)*10+1.2; ctx.fillStyle='rgba(210,225,255,.07)'; ctx.beginPath(); ctx.ellipse(x,y,rad,rad*1.12,0,0,7); ctx.fill(); ctx.strokeStyle='rgba(0,0,10,.3)'; ctx.lineWidth=.8; ctx.stroke(); ctx.fillStyle='rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x-rad*.35,y-rad*.4,Math.max(.6,rad*.22),0,7); ctx.fill(); }
  };
  S.aurora = (ctx, r) => {
    const wl = H*rr(r,.66,.72), c = document.createElement('canvas'); c.width=W; c.height=Math.ceil(wl); const x = c.getContext('2d');
    x.fillStyle = (function(){ const g=x.createLinearGradient(0,0,0,wl); g.addColorStop(0,'#02060f'); g.addColorStop(.6,'#06192a'); g.addColorStop(1,'#0d2f3b'); return g; })(); x.fillRect(0,0,W,wl);
    for(let i=0;i<500;i++){ x.fillStyle=`rgba(255,255,255,${rr(r,.2,.9)})`; x.fillRect(r()*W,r()*wl*.8,rr(r,.6,1.6),rr(r,.6,1.6)); }
    x.globalCompositeOperation='lighter';
    const curtains = 3; for(let k=0;k<curtains;k++){ const base=wl*rr(r,.35,.6), amp=rr(r,40,110), f1=rr(r,.004,.012), f2=rr(r,.015,.03), ph=r()*7, hgt=rr(r,140,320), topc=pick(r,['#a15cff','#ff5fa8','#3dd6ff']);
      for(let px=0;px<W;px+=2){ const y = base + Math.sin(px*f1+ph)*amp + Math.sin(px*f2+ph*2)*amp*.3; const ray = Math.pow(Math.sin(px*.045+ph*3)*.5+.5,2)*.7+.3, hh = hgt*(.6+ray*.6);
        const g = x.createLinearGradient(0,y,0,y-hh); g.addColorStop(0,`rgba(61,255,156,${.24*ray})`); g.addColorStop(.3,`rgba(61,255,170,${.13*ray})`); g.addColorStop(1,rgba(topc,0)); x.fillStyle=g; x.fillRect(px,y-hh,2,hh+6); } }
    x.globalCompositeOperation='source-over';
    const a = ridge(r,8,.55), N=a.length-1; x.beginPath(); x.moveTo(0,wl); for(let i=0;i<=N;i++) x.lineTo(i/N*W, wl - H*.05 - Math.abs(a[i])*H*.1); x.lineTo(W,wl); x.fillStyle='#02050b'; x.fill();
    ctx.drawImage(c,0,0);
    ctx.save(); ctx.translate(0,wl*2); ctx.scale(1,-1); ctx.globalAlpha=.55; ctx.drawImage(c,0,0); ctx.restore();
    ctx.fillStyle = vgrad(ctx,wl,H,['rgba(2,8,16,.25)','rgba(2,6,12,.85)']); ctx.fillRect(0,wl,W,H-wl);
    for(let i=0;i<60;i++){ const y=rr(r,wl,H); ctx.fillStyle=`rgba(120,255,190,${rr(r,.02,.07)})`; ctx.fillRect(rr(r,0,W),y,rr(r,30,160),1); }
  };
  S.lights = (ctx, r) => {
    const hz = H*rr(r,.4,.46);
    ctx.fillStyle = vgrad(ctx,0,hz,['#12163a','#3f2e63','#a2587a','#f19a6e']); ctx.fillRect(0,0,W,hz);
    let x=-10; while(x<W){ const bw=rr(r,14,46), bh=rr(r,10,70); ctx.fillStyle='#1a1226'; ctx.fillRect(x,hz-bh,bw,bh); for(let k=0;k<4;k++) if(r()<.5){ ctx.fillStyle='rgba(255,210,150,.8)'; ctx.fillRect(x+rr(r,2,bw-4),hz-rr(r,4,bh-2),2,2); } x+=bw; }
    ctx.fillStyle = vgrad(ctx,hz,H,['#140f1e','#08070c']); ctx.fillRect(0,hz,W,H-hz);
    const vx = W*rr(r,.42,.58), vy = hz+4;
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    for(let i=0;i<30;i++){ const left = i%2===0, ex = left? rr(r,-W*.6,W*.45) : rr(r,W*.55,W*1.6), c = left? pick(r,['#ff3b30','#ff5a36','#ff2d55']) : pick(r,['#fff2d0','#ffd27a','#ffe9b8']);
      const sx = vx + (left?-1:1)*rr(r,2,14), cx=(sx+ex)/2 + rr(r,-40,40), cy = vy + (H-vy)*.35;
      ctx.strokeStyle=c; ctx.shadowColor=c; ctx.shadowBlur=14;
      for(let s=0;s<3;s++){ ctx.globalAlpha = [.18,.35,.8][s]; ctx.lineWidth=[9,5,1.6][s]*rr(r,.6,1.2); ctx.beginPath(); ctx.moveTo(sx,vy); ctx.quadraticCurveTo(cx,cy,ex,H+20); ctx.stroke(); } }
    ctx.restore();
    for(let i=1;i<9;i++){ const t=Math.pow(i/9,1.8); for(const sgn of [-1,1]){ const lx=vx+sgn*t*W*.9, ly=vy+(H-vy)*t*.75-30*t; glow(ctx,lx,ly,8+t*40,'#ffcf8a',.55); } }
  };
  S.ocean = (ctx, r) => {
    const ph = r()*7, flip = r()<.5, sh = y => W*(.18 + .42*(y/H)) + Math.sin(y*.008+ph)*W*.06 + Math.sin(y*.025+ph*2)*12;
    const g = ctx.createLinearGradient(0,0,W,0); g.addColorStop(0,'#7ee8d8'); g.addColorStop(.35,'#27bfc9'); g.addColorStop(.65,'#0f7fa8'); g.addColorStop(1,'#08497a'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    for(let i=0;i<200;i++){ ctx.fillStyle=`rgba(255,255,255,${rr(r,.02,.06)})`; ctx.fillRect(rr(r,0,W),rr(r,0,H),rr(r,20,80),1.2); }
    for(let k=0;k<7;k++){ const d = 18 + k*k*9 + rr(r,0,8); ctx.strokeStyle=`rgba(255,255,255,${.75-k*.09})`; ctx.lineWidth = 5-k*.5; ctx.beginPath(); let on=false;
      for(let y=-10;y<H+10;y+=6){ const xx = sh(y)+d+Math.sin(y*.05+k)*4; if(r()<.04){ on=false; continue; } if(!on){ ctx.moveTo(xx,y); on=true; } else ctx.lineTo(xx,y); } ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0,-10); for(let y=-10;y<=H+10;y+=6) ctx.lineTo(sh(y)-2,y); ctx.lineTo(0,H+10); ctx.closePath();
    const sg=ctx.createLinearGradient(0,0,W*.6,0); sg.addColorStop(0,'#f4e2bf'); sg.addColorStop(1,'#e2c393'); ctx.fillStyle=sg; ctx.fill();
    ctx.strokeStyle='rgba(170,140,95,.55)'; ctx.lineWidth=16; ctx.beginPath(); for(let y=-10;y<=H+10;y+=6) ctx.lineTo(sh(y)-10,y); ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.95)'; ctx.lineWidth=5; ctx.beginPath(); for(let y=-10;y<=H+10;y+=6) ctx.lineTo(sh(y)+3+Math.sin(y*.1)*3,y); ctx.stroke();
    for(let i=0;i<500;i++){ const y=rr(r,0,H), xx=sh(y)+rr(r,0,40); ctx.fillStyle='rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(xx,y,rr(r,.8,2.5),0,7); ctx.fill(); }
    for(let i=0;i<7;i++){ const y=rr(r,H*.1,H*.9), xx=sh(y)*rr(r,.3,.8); ctx.fillStyle='rgba(120,90,50,.25)'; ctx.beginPath(); ctx.ellipse(xx+6,y+5,12,10,0,0,7); ctx.fill(); ctx.fillStyle=pick(r,['#ff5a5a','#ffd23f','#3ec1ff','#ffffff','#ff8fd0']); ctx.beginPath(); ctx.arc(xx,y,11,0,7); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(xx-3,y-3,4,0,7); ctx.fill(); }
    if(flip){ const tmp=document.createElement('canvas'); tmp.width=W; tmp.height=H; tmp.getContext('2d').drawImage(ctx.canvas,0,0); ctx.save(); ctx.translate(W,0); ctx.scale(-1,1); ctx.drawImage(tmp,0,0); ctx.restore(); }
  };
  S.desert = (ctx, r) => {
    const P = pick(r,[
      {sky:['#5f86c0','#c9b4b2','#f6cfa2'],lit:'#efb27a',shade:'#a4563a',far:'#e8b48a',sun:'#fff2d2'},
      {sky:['#2f2453','#b0607a','#f6a576'],lit:'#f09a6a',shade:'#7a3446',far:'#d98a7a',sun:'#ffe1b0'},
      {sky:['#8fb4d6','#e9d3bb','#f8e2c4'],lit:'#f1c48c',shade:'#b8704a',far:'#ecd0a8',sun:'#ffffff'},
    ]);
    ctx.fillStyle = vgrad(ctx,0,H*.55,P.sky); ctx.fillRect(0,0,W,H);
    const sx=rr(r,W*.2,W*.8), sy=H*rr(r,.3,.42); glow(ctx,sx,sy,W*.7,P.sun,.5); glow(ctx,sx,sy,36,P.sun,.95);
    for(let k=0;k<4;k++){ const t=k/3, base=H*(.52+k*.13), amp=H*(.045+k*.025), lit=mix(P.far,P.lit,t), sh=mix(mix(P.far,P.shade,.5),P.shade,t);
      const pts=[]; let x=-80; let up=r()<.5; while(x<W+80){ pts.push([x, base - (up? amp*rr(r,.7,1.15) : amp*rr(r,-.25,.1))]); x+=rr(r,170,330); up=!up; }
      const path=()=>{ ctx.beginPath(); ctx.moveTo(-80,H); pts.forEach(([px,py],i)=>{ if(i===0) ctx.lineTo(px,py); else { const [qx,qy]=pts[i-1]; const crest=qy<py; ctx.bezierCurveTo(qx+(px-qx)*(crest?.15:.55),qy+(crest?(py-qy)*.15:0),qx+(px-qx)*(crest?.5:.85),py,px,py); } }); ctx.lineTo(W+80,H); ctx.closePath(); };
      path(); const lg=ctx.createLinearGradient(0,base-amp,0,H); lg.addColorStop(0,mix(lit,'#ffffff',.15)); lg.addColorStop(1,mix(lit,P.shade,.25)); ctx.fillStyle=lg; ctx.fill();
      ctx.save(); path(); ctx.clip();
      for(let i=1;i<pts.length;i++){ const [ax,ay]=pts[i-1],[bx,by]=pts[i]; if(ay<by){ ctx.beginPath(); ctx.moveTo(ax,ay); ctx.bezierCurveTo(ax+(bx-ax)*.15,ay+(by-ay)*.15,ax+(bx-ax)*.5,by,bx,by); ctx.lineTo(bx,H); ctx.lineTo(ax+(bx-ax)*.35,H); ctx.bezierCurveTo(ax+(bx-ax)*.3,ay+(H-ay)*.5,ax+(bx-ax)*.05,ay+(by-ay)*.4,ax,ay); ctx.closePath();
        const g=ctx.createLinearGradient(ax,0,bx,0); g.addColorStop(0,rgba(sh,.85)); g.addColorStop(.6,rgba(sh,.45)); g.addColorStop(1,rgba(sh,.05)); ctx.fillStyle=g; ctx.fill(); } }
      for(let i=0;i<70;i++){ ctx.strokeStyle=rgba('#ffffff',.07); ctx.lineWidth=1; const y=rr(r,base-amp*.5,H), xx=rr(r,0,W), l=rr(r,20,70); ctx.beginPath(); ctx.moveTo(xx,y); ctx.quadraticCurveTo(xx+l/2,y-3,xx+l,y+1); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle=vgrad(ctx,base-amp*1.2,base+amp,[rgba(P.sky[2],0),rgba(P.sky[2],k===0?.35:.12)]); ctx.fillRect(0,base-amp*1.2,W,amp*2.2);
    }
  };
  S.concert = (ctx, r) => {
    ctx.fillStyle='#050308'; ctx.fillRect(0,0,W,H);
    const cols = [pick(r,['#ff2bd6','#ff2a2a','#ffb02e']), pick(r,['#28e0ff','#3b5bff','#7dff8a']), pick(r,['#ffffff','#ff2bd6','#28e0ff'])];
    ctx.save(); ctx.globalCompositeOperation='lighter';
    glow(ctx,W/2,H*.6,W*.7,cols[0],.25); glow(ctx,W*.2,H*.4,W*.5,cols[1],.15);
    const nb = Math.floor(rr(r,5,9)); for(let i=0;i<nb;i++){ const sx = W*(i+.5)/nb + rr(r,-20,20), sy=-20, ang = Math.PI/2 + rr(r,-.55,.55), len = H*rr(r,.8,1.2), spread=rr(r,.05,.11), c=cols[i%3];
      const ex1 = sx+Math.cos(ang-spread)*len, ey1=sy+Math.sin(ang-spread)*len, ex2=sx+Math.cos(ang+spread)*len, ey2=sy+Math.sin(ang+spread)*len;
      const g=ctx.createLinearGradient(sx,sy,(ex1+ex2)/2,(ey1+ey2)/2); g.addColorStop(0,rgba(c,.6)); g.addColorStop(.6,rgba(c,.12)); g.addColorStop(1,rgba(c,0)); ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(ex1,ey1); ctx.lineTo(ex2,ey2); ctx.closePath(); ctx.fill(); glow(ctx,sx,10,40,c,.9); }
    glow(ctx,W/2,H*.66,W*.45,mix(cols[0],'#ffffff',.3),.35);
    for(let i=0;i<60;i++) glow(ctx,rr(r,0,W),rr(r,H*.2,H*.75),rr(r,40,120),pick(r,cols),.03);
    ctx.restore();
    const phones=[];
    for(let row=0;row<3;row++){ const y0=H*(.8+row*.07); for(let x=-30;x<W+30;x+=rr(r,38,62)){ const hr=rr(r,20,30)+row*5, y=y0+rr(r,-12,12);
      if(r()<.18){ const ax=x+rr(r,-20,20), ay=y-hr*rr(r,3,4.5); ctx.strokeStyle='#020103'; ctx.lineWidth=9+row*2; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x+hr*.6,y+hr); ctx.lineTo(ax,ay); ctx.stroke(); if(r()<.6) phones.push([ax,ay-12]); else { ctx.fillStyle='#020103'; ctx.beginPath(); ctx.arc(ax,ay-6,9+row,0,7); ctx.fill(); } }
      ctx.fillStyle='#020103'; ctx.beginPath(); ctx.ellipse(x,y+hr*1.9,hr*1.9,hr*1.2,0,0,7); ctx.fill(); ctx.beginPath(); ctx.arc(x,y,hr,0,7); ctx.fill();
      ctx.strokeStyle=rgba(pick(r,cols),.35); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,hr,Math.PI*1.1,Math.PI*1.9); ctx.stroke(); } }
    phones.forEach(([px,py])=>{ glow(ctx,px,py,40,'#cfe0ff',.45); ctx.fillStyle='#e6efff'; ctx.fillRect(px-9,py-15,18,30); ctx.fillStyle=rgba(cols[0],.5); ctx.fillRect(px-7,py-11,14,20); });
  };
  S.sky = (ctx, r) => {
    const P = pick(r,[['#8fb7ff','#d7b8e8','#ffc6cf','#ffdcc4'],['#7aa3e6','#b9c6f2','#f6c2d8','#ffe0c8'],['#9ec9ff','#c8d8ff','#ffd2e1','#fff0d6']]);
    ctx.fillStyle = vgrad(ctx,0,H,P); ctx.fillRect(0,0,W,H);
    if(r()<.4){ const mx=rr(r,W*.2,W*.8), my=rr(r,H*.1,H*.25); ctx.fillStyle='rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(mx,my,22,0,7); ctx.fill(); ctx.fillStyle=mix(P[0],P[1],.3); ctx.beginPath(); ctx.arc(mx+9,my-5,20,0,7); ctx.fill(); }
    const nc = Math.floor(rr(r,5,9)); for(let c=0;c<nc;c++){ const cx=rr(r,-W*.1,W*1.1), cy=rr(r,H*.15,H*.9), s=rr(r,.6,1.5), tint=pick(r,['#ffb3c7','#ffcfae','#d9c2ff']);
      for(let i=0;i<22;i++){ const x=cx+rr(r,-150,150)*s, y=cy+rr(r,-30,40)*s*Math.cos((x-cx)/(150*s)), rad=rr(r,30,80)*s; const g=ctx.createRadialGradient(x,y+rad*.35,0,x,y+rad*.35,rad); g.addColorStop(0,rgba(tint,.5)); g.addColorStop(1,rgba(tint,0)); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y+rad*.35,rad,0,7); ctx.fill(); }
      for(let i=0;i<26;i++){ const x=cx+rr(r,-150,150)*s, y=cy+rr(r,-40,30)*s*Math.cos((x-cx)/(150*s)), rad=rr(r,25,75)*s; const g=ctx.createRadialGradient(x,y,0,x,y,rad); g.addColorStop(0,'rgba(255,255,255,.75)'); g.addColorStop(.6,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,rad,0,7); ctx.fill(); } }
    if(r()<.5) birds(ctx,r,3,'rgba(60,50,90,.6)',H*.1,H*.35);
  };
  S.snow = (ctx, r) => {
    const P = pick(r,[{sky:['#c3ccd8','#e3e8ee','#f2f4f7'],far:'#b5c0cc',near:'#26322e',fog:'#eef1f5'},{sky:['#2e3d5c','#6d7fa3','#aebad0'],far:'#7d8aa6',near:'#141b26',fog:'#b9c4d8'}]);
    ctx.fillStyle = vgrad(ctx,0,H,P.sky); ctx.fillRect(0,0,W,H);
    function pine(x, base, h, color){ const tiers=4, w=h*.42; for(let t=0;t<tiers;t++){ const ty=base-h+t*h/tiers*.85, tw=w*(.35+t*.22), th=h/tiers*1.25; ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(x,ty); ctx.lineTo(x-tw,ty+th); ctx.lineTo(x+tw,ty+th); ctx.closePath(); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(x,ty); ctx.lineTo(x-tw*.8,ty+th*.82); ctx.quadraticCurveTo(x,ty+th*.6,x+tw*.6,ty+th*.75); ctx.closePath(); ctx.fill(); } ctx.fillStyle=color; ctx.fillRect(x-3,base-4,6,10); }
    for(let L=0;L<4;L++){ const t=L/3, base=H*(.55+L*.13), col=mix(P.far,P.near,t), hh=H*(.12+L*.08);
      ctx.fillStyle=mix(P.fog,'#ffffff',.4); ctx.fillRect(0,base,W,H-base);
      for(let x=rr(r,-20,20);x<W+30;x+=rr(r,22,50)*(1+L*.6)) pine(x, base+rr(r,-10,10), hh*rr(r,.7,1.2), col);
      ctx.fillStyle=vgrad(ctx,base-hh,base+30,[rgba(P.fog,0),rgba(P.fog,.45-L*.08)]); ctx.fillRect(0,base-hh,W,hh+30); }
    for(let i=0;i<420;i++){ const x=rr(r,0,W), y=rr(r,0,H), s=Math.pow(r(),3)*5+.8; ctx.fillStyle=`rgba(255,255,255,${rr(r,.5,.95)})`; ctx.beginPath(); ctx.arc(x,y,s,0,7); ctx.fill(); }
    for(let i=0;i<10;i++) glow(ctx,rr(r,0,W),rr(r,0,H),rr(r,8,20),'#ffffff',.5);
  };

  function render(kind, seed, o){
    const c = document.createElement('canvas'); c.width=W; c.height=H; const ctx=c.getContext('2d'); const r=rng(seed*7919+kind.length*131);
    (S[kind]||S.sky)(ctx, r, o);
    grain(ctx, kind==='desert'||kind==='sunset'?.22:.16); vignette(ctx, kind==='sky'||kind==='mountains'?.22:.4);
    return c;
  }
  // async queue → object URLs, cached
  const cache = new Map(), waiting = new Map(); let busy = false; const q = [];
  function key(kind, seed, text){ return kind+':'+seed+':'+(text||''); }
  function url(kind, seed, text){
    const k = key(kind, seed, text); if(cache.has(k)) return Promise.resolve(cache.get(k));
    if(waiting.has(k)) return waiting.get(k);
    const p = new Promise(res => { q.push({kind,seed,text,k,res}); pump(); }); waiting.set(k,p); return p;
  }
  async function pump(){ if(busy) return; busy=true;
    if(document.fonts && document.fonts.load){ try{ await Promise.race([Promise.all([document.fonts.load('80px "Pacifico"'),document.fonts.load('80px "Yellowtail"'),document.fonts.load('80px "Monoton"')]), new Promise(r=>setTimeout(r,2500))]); }catch(e){} }
    while(q.length){ const j=q.shift(); const c=render(j.kind,j.seed,{text:j.text});
      const u = await new Promise(res=>{ try{ c.toBlob(b=> res(b?URL.createObjectURL(b):c.toDataURL('image/jpeg',.86)),'image/jpeg',.86);}catch(e){ res(c.toDataURL('image/jpeg',.86)); } });
      cache.set(j.k,u); waiting.delete(j.k); j.res(u); await new Promise(r=>setTimeout(r,0)); }
    busy=false; }
  function blob(kind, seed, text){ return new Promise(res=>render(kind,seed,{text}).toBlob(res,'image/jpeg',.85)); }
  return { render, url, blob, W, H };
})();
