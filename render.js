'use strict';
// All canvas drawing. Reads the game state; never changes rules.
const cv=document.getElementById('c'),g=cv.getContext('2d');
let VW=0,VH=0,DPR=1,UI=1,ZS=1;
const View={cam:{x:W/2,y:H/2,z:1},shake:0,parts:[],shells:[],corpses:[],texts:[],feed:[],banner:null,hurt:[],rings:[],tracers:[],spawns:[],flash:0,t:0,marks:[]};
function resize(){DPR=Math.min(window.devicePixelRatio||1,2);VW=innerWidth;VH=innerHeight;cv.width=VW*DPR;cv.height=VH*DPR;UI=clamp(Math.min(VW,VH)/400,.8,1.5);ZS=clamp(Math.min(VW,VH)/520,.6,1.6)}
addEventListener('resize',resize);resize();
const circle=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,TAU);g.fill()};
function text(s,x,y,size,c,al='center',maxW){g.font=`800 ${size}px system-ui,sans-serif`;if(maxW){const m=g.measureText(s).width;if(m>maxW){size*=maxW/m;g.font=`800 ${size}px system-ui,sans-serif`}}g.textAlign=al;g.textBaseline='middle';g.lineJoin='round';g.lineWidth=Math.max(3,size*.14);g.strokeStyle='#000c';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)}
const burst=(x,y,n,colors,sp,life,r)=>{for(let i=0;i<n;i++){const a=rnd(0,TAU),s=rnd(sp*.2,sp);View.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:rnd(life*.4,life),c:colors[i%colors.length],r:rnd(r*.5,r)})}};
function resetView(){Object.assign(View,{parts:[],shells:[],corpses:[],texts:[],feed:[],banner:null,hurt:[],rings:[],tracers:[],spawns:[],marks:[],shake:0,flash:0})}

function tickFx(dt){
  View.t+=dt;View.shake=Math.max(0,View.shake-dt*35);View.flash=Math.max(0,View.flash-dt*2);
  for(const p of View.parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.92;p.vy*=.92;p.t-=dt}
  for(const s of View.shells){s.x+=s.vx*dt;s.y+=s.vy*dt;s.vx*=.86;s.vy*=.86;s.a+=s.spin*dt;s.spin*=.9;s.t-=dt}
  for(const c of View.corpses)c.age+=dt;
  for(const t of View.texts){t.t-=dt;t.y-=34*dt}
  for(const k of['feed','hurt','rings','tracers','spawns'])for(const o of View[k])o.t-=dt;
  for(const k of['parts','shells','texts','feed','hurt','rings','tracers','spawns'])View[k]=View[k].filter(o=>o.t>0);
  View.corpses=View.corpses.filter(c=>c.age<7);
  if(View.banner&&(View.banner.t-=dt)<=0)View.banner=null;
}

function soldier(e,body,hat,wk,opt={}){
  const w=WP[wk],s=(e.r||15)/15;g.save();g.translate(e.x,e.y);
  circle(3,5,16*s,'rgba(0,0,0,.3)');g.rotate(e.a);g.scale(s,s);
  const sw=e.moving?Math.sin(e.walk)*9:0,breathe=1+Math.sin(View.t*3+(e.id||e.i||0))*.025;g.scale(breathe,breathe);
  g.fillStyle='#232323';g.fillRect(-6+sw,-13,13,7);g.fillRect(-6-sw,6,13,7);
  const kick=e.flash>0?-4:0,reloading=e.rl>0?Math.sin(View.t*14)*3:0;
  if(w.nade)circle(16,8,6,w.col);
  else{g.fillStyle='#1b1b1b';g.fillRect(4+kick,3+reloading,w.len,w.rocket?9:5);g.fillStyle=w.col;g.fillRect(2+kick,2+reloading,w.len*.45,7);if(w.zoom<.8){g.fillStyle='#000';g.fillRect(14+kick,reloading,12,3)}}
  g.strokeStyle=body;g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(0,-10);g.lineTo(18+kick,4+reloading);g.moveTo(0,10);g.lineTo(9+kick,6+reloading);g.stroke();
  if(opt.vest){g.fillStyle='#3d3d44';g.fillRect(-13,-14,18,28)}
  circle(0,0,12,body);circle(1,0,8,'#d9a06b');circle(-1,0,7,hat);
  if(opt.boss){g.fillStyle='#ffd23f';g.beginPath();g.moveTo(-8,-8);g.lineTo(4,-9);g.lineTo(-3,-4);g.lineTo(6,0);g.lineTo(-3,4);g.lineTo(4,9);g.lineTo(-8,8);g.fill()}
  if(opt.bomb){circle(-9,0,7,'#111');circle(-9,0,3,(View.t*8|0)%2?'#f33':'#ff0')}
  if(e.flash>0&&!w.nade){const f=w.len+10+kick;g.fillStyle='#ffd23f';g.beginPath();g.moveTo(f+14,5);g.lineTo(f,0);g.lineTo(f-4,5);g.lineTo(f,11);g.fill();circle(f,5,5,'#fff')}
  g.restore();
}
const LOOK={soldier:['#b5473a','#6b2d2d'],sniper:['#7b6a2e','#3f3512'],bomber:['#d96a1f','#222'],heavy:['#55566b','#23242f'],boss:['#7a1fa0','#2a0638']};
const PCOL=[['#3a79c9','#1f3d6e'],['#2fa866','#145c36']];
function hpbar(x,y,w,f,c){g.fillStyle='#000a';g.fillRect(x-w/2,y,w,5);g.fillStyle=c;g.fillRect(x-w/2,y,w*clamp(f,0,1),5)}

function updateCamera(dt,S,me,aim){
  const p=S.players[me]||S.players[0],w=WP[p.wpn],k=Math.min(1,dt*6),c=View.cam;
  c.z+=(ZS*w.zoom-c.z)*k;
  const look=aim&&aim.on&&!aim.mouse?(w.zoom<.8?260:80):0;
  c.x+=(p.x+Math.cos(p.a)*look-c.x)*k;c.y+=(p.y+Math.sin(p.a)*look-c.y)*k;
}
function drawWorld(S,L,me,aim){
  const c=View.cam,p=S.players[me],sh=View.shake;
  g.fillStyle='#14120f';g.fillRect(0,0,VW,VH);
  g.save();g.translate(VW/2+(sh?rnd(-sh,sh)*.5:0),VH/2+(sh?rnd(-sh,sh)*.5:0));g.scale(c.z,c.z);g.translate(-c.x,-c.y);
  g.fillStyle=L.ground;g.fillRect(0,0,W,H);
  g.fillStyle=L.alt;for(let i=0;i<W;i+=100)for(let j=(i/100%2)*100;j<H;j+=200)g.fillRect(i,j,100,100);
  g.strokeStyle='#c8b37a';g.lineWidth=8;g.strokeRect(0,0,W,H);
  for(const l of L.lava){circle(l.x,l.y,l.r+8,'#5a1c08');circle(l.x,l.y,l.r,'#e8530e');circle(l.x+Math.sin(View.t*1.3+l.x)*8,l.y,l.r*.65,'#ff8a1f');for(let i=0;i<4;i++){const a=i*1.7+View.t*.6,q=(View.t*.7+i*.31)%1;circle(l.x+Math.cos(a)*l.r*.55,l.y+Math.sin(a*1.3)*l.r*.55,9*q,`rgba(255,220,90,${1-q})`)}}
  for(const m of S.mines){circle(m.x,m.y,10,'#222');circle(m.x,m.y,4,m.t||(View.t*2+m.x|0)%3===0?'#ff3030':'#5a1010');if(m.t){g.strokeStyle='#f44';g.lineWidth=2;g.beginPath();g.arc(m.x,m.y,110,0,TAU);g.stroke()}}
  for(const q of View.corpses){const k=clamp(q.age*4,0,1);g.globalAlpha=clamp(7-q.age,0,1);circle(q.x,q.y,(q.r||15)*(.6+k),'#6b1c14aa');g.save();g.translate(q.x,q.y);g.rotate(q.a+k*1.4);g.fillStyle=q.who!=null?PCOL[q.who][0]:'#8d3a30';g.fillRect(-18*k-6,-9,26+12*k,18);circle(14*k+4,0,8,'#d9a06b');g.restore();g.globalAlpha=1}
  for(const s of View.shells){g.save();g.translate(s.x,s.y);g.rotate(s.a);g.fillStyle='#d9a93a';g.fillRect(-3,-1.5,6,3);g.restore()}
  for(const q of S.pickups){if(q.off>0)continue;const b=Math.sin(View.t*4+q.x)*3;circle(q.x,q.y+4,13,'#0004');g.save();g.translate(q.x,q.y-b);g.fillStyle=q.type==='med'?'#eee':'#b8912f';g.fillRect(-11,-11,22,22);
    if(q.type==='med'){g.fillStyle='#d33';g.fillRect(-3,-8,6,16);g.fillRect(-8,-3,16,6)}else{g.fillStyle='#333';for(let i=-6;i<7;i+=6)g.fillRect(i-2,-6,4,12)}g.restore()}
  for(const o of S.barrels){circle(o.x+3,o.y+4,15,'#0005');circle(o.x,o.y,15,'#b3261e');circle(o.x,o.y,10,'#d8453c');text('🔥',o.x,o.y,11,'#fff')}
  for(const s of View.spawns){g.strokeStyle=`rgba(255,80,60,${s.t*1.6})`;g.lineWidth=3;g.beginPath();g.arc(s.x,s.y,15+s.t*60,0,TAU);g.stroke()}
  const w=WP[p.wpn];
  if(p.hp>0&&aim.on){
    if(w.nade){const d=clamp(aim.power,.15,1)*w.range*.93,tx=p.x+Math.cos(p.a)*d,ty=p.y+Math.sin(p.a)*d;g.strokeStyle='#ffdd55';g.lineWidth=2;g.setLineDash([8,8]);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(tx,ty);g.stroke();g.setLineDash([]);circle(tx,ty,150,'#ff550033')}
    else{let l=0;while(l<w.range&&!Sim.inWall(p.x+Math.cos(p.a)*l,p.y+Math.sin(p.a)*l,1))l+=12;g.strokeStyle=w.zoom<.8?'#ff3030aa':'#ffffff55';g.lineWidth=2;g.beginPath();g.moveTo(p.x+Math.cos(p.a)*30,p.y+Math.sin(p.a)*30);g.lineTo(p.x+Math.cos(p.a)*l,p.y+Math.sin(p.a)*l);g.stroke()}
  }
  const hidden=b=>Sim.inBush(b)&&dist(b,p)>170&&!(b.flash>0)&&b.type!=='boss';
  for(const b of S.bots){
    if(hidden(b))continue;
    if(b.type==='sniper'&&b.see>0&&b.cd<.5&&p.hp>0){const t=S.players.filter(o=>o.hp>0).reduce((m,o)=>dist(b,o)<dist(b,m)?o:m,p);g.strokeStyle='#ff2222bb';g.lineWidth=1.5;g.beginPath();g.moveTo(b.x,b.y);g.lineTo(t.x,t.y);g.stroke()}
    const[bc,hc]=LOOK[b.type];soldier(b,bc,hc,b.wpn,{vest:b.type==='heavy',boss:b.type==='boss',bomb:b.type==='bomber'});
    if(b.type!=='boss'){hpbar(b.x,b.y-30,36,b.hp/b.max,'#e74c3c');text(b.name,b.x,b.y-40,11,'#fcc')}
  }
  for(const q of S.players){
    if(q.hp>0){g.globalAlpha=q.inv>0?.55+.25*Math.sin(View.t*20):1;soldier(q,...PCOL[q.i],q.wpn);g.globalAlpha=1;hpbar(q.x,q.y-30,36,q.hp/q.max,'#4ad66d');if(S.players.length>1)text(q.i===me?'YOU':'PARTNER',q.x,q.y-40,11,'#bfe0ff')}
    else{circle(q.x,q.y,20+Math.sin(View.t*6)*2,'#7a1f18cc');text(q.down>0?'🚑':'✖',q.x,q.y,20,'#fff');if(q.down>0){hpbar(q.x,q.y-32,44,q.revive/2.5,'#4dff9a');text(`${Math.ceil(q.down)}s`,q.x,q.y+32,12,'#fff')}}
  }
  g.lineWidth=3;for(const u of S.bullets){
    if(u.key==='rocket'){circle(u.x,u.y,8,'#ffb020');circle(u.x,u.y,4,'#fff');if(Math.random()<.7)View.parts.push({x:u.x,y:u.y,vx:rnd(-30,30),vy:rnd(-30,30),t:.35,c:'#8886',r:6})}
    else{g.strokeStyle=u.own>=0?'#ffe27a':'#ff8a65';g.beginPath();g.moveTo(u.x-u.vx*.018,u.y-u.vy*.018);g.lineTo(u.x,u.y);g.stroke()}
  }
  for(const n of S.nades){circle(n.x,n.y,7,'#24401f');circle(n.x,n.y,3,(n.t*8|0)%2?'#f33':'#fc3');g.strokeStyle='#ff443366';g.lineWidth=2;g.beginPath();g.arc(n.x,n.y,150,0,TAU);g.stroke()}
  for(const r of L.walls){g.fillStyle='#0004';g.fillRect(r.x+9,r.y+9,r.w,r.h);g.fillStyle=L.wall;g.fillRect(r.x,r.y,r.w,r.h);g.strokeStyle=L.edge;g.lineWidth=3;g.strokeRect(r.x+1.5,r.y+1.5,r.w-3,r.h-3);g.fillStyle='#ffffff14';g.fillRect(r.x+3,r.y+3,r.w-6,6)}
  for(const b of L.bushes){g.globalAlpha=Math.hypot(p.x-b.x,p.y-b.y)<b.r?.45:.93;const sway=Math.sin(View.t*1.6+b.x)*3;circle(b.x,b.y,b.r,L.bush);for(let i=0;i<6;i++)circle(b.x+Math.cos(i*1.05)*b.r*.55+sway,b.y+Math.sin(i*1.05)*b.r*.55,b.r*.38,i%2?'#ffffff12':'#00000018');g.globalAlpha=1}
  for(const o of View.rings){const k=1-o.t/.45;g.strokeStyle=`rgba(255,200,90,${1-k})`;g.lineWidth=10*(1-k)+1;g.beginPath();g.arc(o.x,o.y,o.r*k,0,TAU);g.stroke();circle(o.x,o.y,o.r*.6*(1-k),`rgba(255,160,40,${.6*(1-k)})`)}
  for(const q of View.parts)circle(q.x,q.y,q.r,q.c);
  for(const t of View.texts)text(t.s,t.x,t.y,t.big?20:15,t.c);
  g.restore();
  if(L.night){ // darkness with a torch around the local player
    const sx=VW/2+(p.x-c.x)*c.z,sy=VH/2+(p.y-c.y)*c.z,r=(w.zoom<.8?560:380)*c.z;
    const gr=g.createRadialGradient(sx,sy,r*.3,sx,sy,r);gr.addColorStop(0,'rgba(5,8,30,0)');gr.addColorStop(1,'rgba(5,8,30,.88)');g.fillStyle=gr;g.fillRect(0,0,VW,VH);
  }
  if(S.storm>0){g.fillStyle=`rgba(190,150,90,${S.storm*.42})`;g.fillRect(0,0,VW,VH);g.strokeStyle=`rgba(240,215,160,${S.storm*.55})`;g.lineWidth=2;for(let i=0;i<70;i++){const x=(i*173+View.t*(700+i%5*90))%(VW+100)-50,y=(i*97+Math.sin(View.t+i)*14)%VH;g.beginPath();g.moveTo(x,y);g.lineTo(x+26,y+5);g.stroke()}}
  if(View.flash>0){g.fillStyle=`rgba(255,220,150,${View.flash*.5})`;g.fillRect(0,0,VW,VH)}
}
function drawHud(S,L,me,aim,stick,buttons){
  const p=S.players[me],w=WP[p.wpn],portrait=VW<VH;
  if(p.since<.4&&p.hp>0){g.fillStyle=`rgba(200,0,0,${(.4-p.since)*.6})`;g.fillRect(0,0,VW,VH)}
  for(const h of View.hurt){g.strokeStyle=`rgba(255,40,40,${clamp(h.t,0,1)})`;g.lineWidth=8;g.beginPath();g.arc(VW/2,VH/2,Math.min(VW,VH)*.22,h.a-.35,h.a+.35);g.stroke()}
  g.fillStyle='#0009';g.fillRect(8,8,160*UI,17*UI);g.fillStyle=p.hp>35?'#4ad66d':'#e74c3c';g.fillRect(8,8,160*UI*clamp(p.hp/p.max,0,1),17*UI);
  text(`HP ${Math.ceil(p.hp)}`,8+80*UI,8+9*UI,11*UI,'#fff');
  text(`☠ ${Math.min(S.kills,L.goal)}/${L.goal}   ❤ ${Math.max(0,S.lives)}   ★ ${S.score}`,8,8+31*UI,13*UI,'#ffe08a','left');
  text(L.name,8,8+48*UI,10*UI,'#cfe','left');
  if(S.players.length>1){const o=S.players[1-me];text(`👥 ${o.hp>0?Math.ceil(o.hp)+' HP':'DOWN!'}`,8,8+64*UI,11*UI,o.hp>0?'#8f8':'#f77','left')}
  View.feed.forEach((f,i)=>text(f.s,8,8+(S.players.length>1?82:66)*UI+i*15*UI,10*UI,'#fff','left'));
  const mw=(portrait?96:116)*UI,mh=mw*H/W,mx=VW-mw-50*UI-6,my=8,k=mw/W;
  g.fillStyle='#000b';g.fillRect(mx,my,mw,mh);g.fillStyle='#a89878';for(const r of L.walls)g.fillRect(mx+r.x*k,my+r.y*k,Math.max(2,r.w*k),Math.max(2,r.h*k));
  for(const q of S.players)circle(mx+q.x*k,my+q.y*k,3,PCOL[q.i][0]);
  for(const b of S.bots)if(b.type==='boss'||b.flash>0||dist(b,p)<450&&!Sim.inBush(b))circle(mx+b.x*k,my+b.y*k,b.type==='boss'?4:2.5,'#f44');
  const boss=S.bots.find(b=>b.type==='boss');
  if(boss){const bw=Math.min(VW*.5,360),y=portrait?mh+26:14;g.fillStyle='#000c';g.fillRect(VW/2-bw/2,y,bw,14);g.fillStyle='#c22bd6';g.fillRect(VW/2-bw/2,y,bw*boss.hp/boss.max,14);text('👑 DON DHAMAKA',VW/2,y+7,11,'#fff')}
  const near=Math.min(...S.bots.filter(b=>Sim.los(p,b)&&dist(p,b)<900).map(b=>dist(p,b)));
  const tip=near<280?'ak':near<520?'aug':near<Infinity?'m24':S.bots.some(b=>dist(p,b)<360)&&p.ammo.nade.r>0?'nade':null;
  for(const b of buttons){
    const wp=WP[b.id],sel=b.id===p.wpn,cx=b.x+b.w/2;
    g.fillStyle=sel?'#ffc94ae6':'#000a';g.fillRect(b.x,b.y,b.w,b.h);
    if(wp){const am=p.ammo[b.id];if(tip===b.id&&!sel){g.strokeStyle='#4ad66d';g.lineWidth=3;g.strokeRect(b.x,b.y,b.w,b.h)}
      text(b.id==='nade'?'NADE':wp.name,cx,b.y+b.h*.3,11*UI,'#fff');text(wp.nade?`${am.r}`:`${am.m}/${am.r}`,cx,b.y+b.h*.73,11*UI,am.m+am.r===0||wp.nade&&!am.r?'#f66':'#fff');
    }else text(b.id==='reload'?'⟳':b.id==='med'?`✚${p.med}`:'❚❚',cx,b.y+b.h/2,(b.id==='pause'?14:b.id==='med'?17:24)*UI,b.id==='med'?'#7f7':'#fff');
  }
  const by=VH-(portrait?64:60)*UI;
  if(p.rl>0||p.heal>0){const f=p.rl>0?1-p.rl/w.reload:1-p.heal/1.8;g.fillStyle='#000a';g.fillRect(VW/2-60,by,120,8);g.fillStyle='#ffc94a';g.fillRect(VW/2-60,by,120*clamp(f,0,1),8);text(p.rl>0?'Reload...':'Healing...',VW/2,by-11,12,'#fff')}
  if(!aim.mouse){const R=55*UI,y=VH-(portrait?150:106)*UI;
    const ring=(x,y,kx,ky,l)=>{g.strokeStyle='#fff5';g.lineWidth=3;g.beginPath();g.arc(x,y,R,0,TAU);g.stroke();circle(x+kx,y+ky,23*UI,'#fff5');l&&text(l,x,y,11*UI,'#fff')};
    if(stick.id!==null)ring(stick.ox,stick.oy,stick.x*R,stick.y*R);else ring(84*UI,y,0,0,'MOVE');
    if(aim.id!==null){const dx=aim.cx-aim.ox,dy=aim.cy-aim.oy,l=Math.max(1,Math.hypot(dx,dy)/R);ring(aim.ox,aim.oy,dx/l,dy/l)}else ring(VW-100*UI,y,0,0,w.auto?'AIM/FIRE':w.nade?'THROW':'AIM');
  }
  if(p.hp<=0)text(p.down>0?'Waiting for your partner...':S.lives>0?`Respawn: ${Math.max(1,Math.ceil(p.dead))}`:'...',VW/2,VH*.36,22*UI,'#fff','center',VW-20);
  text('Creator: MD.Hasim',VW/2,VH-(44*UI)-14,9*UI,'#ffffff99');
}
function drawBanner(){const b=View.banner;if(!b)return;const k=clamp((b.d-b.t)*6,0,1),pop=1+(1-k)*.8;g.globalAlpha=clamp(b.t*3,0,1);text(b.s,VW/2,VH*.23,24*UI*pop,'#ffd23f','center',VW-20);g.globalAlpha=1}
function drawCard(S,L){
  const t=S.t,k=clamp(t*2.5,0,1),out=clamp((t-2.6)/.4,0,1),e=1-(1-k)**3;
  g.globalAlpha=1-out;g.fillStyle='#000b';g.fillRect(0,VH*.28,VW*e,VH*.44);g.fillStyle='#ffc94a';g.fillRect(VW*(1-e),VH*.28,VW,5);g.fillRect(0,VH*.72,VW*e,5);
  text(L.name,VW/2+(1-e)*VW,VH*.42,30*UI,'#ffc94a','center',VW-24);
  text(L.tip,VW/2-(1-e)*VW,VH*.54,15*UI,'#fff','center',VW-24);
  text(t>2?'GO!':String(Math.ceil(2-t)),VW/2,VH*.65,22*UI,'#4dff9a');g.globalAlpha=1;
}
/* ---------- CAR ---------- */
function car(x,y,color,t,shooter,driverCol){
  g.save();g.translate(x,y);const bob=Math.sin(t*22)*1.5;
  g.fillStyle='#0006';g.beginPath();g.ellipse(0,6,95,14,0,0,TAU);g.fill();g.translate(0,bob);
  g.fillStyle=color;g.beginPath();g.moveTo(-90,-8);g.lineTo(-86,-36);g.lineTo(-45,-40);g.lineTo(-25,-66);g.lineTo(32,-64);g.lineTo(55,-40);g.lineTo(92,-30);g.lineTo(94,-8);g.closePath();g.fill();
  g.fillStyle='#bfe8ff';g.beginPath();g.moveTo(-18,-60);g.lineTo(2,-60);g.lineTo(2,-42);g.lineTo(-32,-42);g.fill();g.beginPath();g.moveTo(9,-59);g.lineTo(29,-58);g.lineTo(46,-42);g.lineTo(9,-42);g.fill();
  circle(24,-49,8,'#d9a06b');circle(24,-53,8,driverCol||'#1f3d6e');
  if(shooter){circle(-52,-55,9,'#d9a06b');circle(-52,-59,9,shooter);g.strokeStyle=shooter;g.lineWidth=10;g.beginPath();g.moveTo(-52,-46);g.lineTo(-52,-36);g.stroke();g.fillStyle='#151515';g.fillRect(-48,-50,42,6)}
  g.fillStyle='#ffd23f';g.fillRect(84,-28,10,8);g.fillStyle='#d33';g.fillRect(-90,-30,6,10);
  g.font='900 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(shooter||!driverCol||driverCol!=='#400'?'MD 01':'GUNDA',-10,-24);
  for(const wx of[-55,58]){circle(wx,-6,18,'#111');circle(wx,-6,8,'#bbb');g.strokeStyle='#333';g.lineWidth=2;for(let i=0;i<3;i++){const a=t*16+i*2.1;g.beginPath();g.moveTo(wx,-6);g.lineTo(wx+Math.cos(a)*8,-6+Math.sin(a)*8);g.stroke()}}
  g.restore();
}
function bikeE(o,t){
  const x=o.x,y=o.y,big=o.type==='jeep';
  if(big){car(x,y,'#6b2a2a',t,null,'#400');text('☠',x,y-82,14,'#f66');return}
  g.save();g.translate(x,y);circle(-24,-8,12,'#111');circle(24,-8,12,'#111');circle(-24,-8,5,'#999');circle(24,-8,5,'#999');
  g.strokeStyle='#8a1f1f';g.lineWidth=9;g.lineCap='round';g.beginPath();g.moveTo(-24,-10);g.lineTo(0,-22);g.lineTo(24,-10);g.stroke();
  g.strokeStyle='#b5473a';g.lineWidth=11;g.beginPath();g.moveTo(2,-24);g.lineTo(8,-45);g.stroke();circle(8,-54,9,'#d9a06b');circle(8,-58,9,'#6b2d2d');
  g.fillStyle='#111';g.fillRect(-26,-44,32,5);g.restore();
}
// road coordinates are 1000 x 500; map them to the screen
function roadTransform(){const s=Math.max(VW/1000,0)*1,s2=Math.min(s,VH/430);const k=VW<VH?VW/720:s2;return{s:k,ox:0,oy:VH*.66-333*k}}
function scenery(n,dist_,t,top,k){
  const night=n===1,H0=VH;
  const sky=g.createLinearGradient(0,0,0,H0*.6);
  if(night){sky.addColorStop(0,'#070a22');sky.addColorStop(1,'#31265a')}else{sky.addColorStop(0,'#4aa8ef');sky.addColorStop(1,'#ffd9a0')}
  g.fillStyle=sky;g.fillRect(0,0,VW,VH);
  circle(VW*.8,VH*.16,30*UI,night?'#eef':'#ffe27a');
  if(night)for(let i=0;i<60;i++)circle((i*157)%VW,(i*71)%(VH*.4),1+Math.sin(t*3+i)*.6,'#fff');
  const horizon=top;
  for(const[spd,col,h,wd]of[[.08,night?'#1c1840':'#7f9bb0',110,260],[.22,night?'#27204a':'#5f8a55',70,180]]){
    g.fillStyle=col;const off=(dist_*spd)%wd;for(let x=-off-wd;x<VW+wd;x+=wd){g.beginPath();g.moveTo(x,horizon);g.quadraticCurveTo(x+wd/2,horizon-h*UI*(1+.4*Math.sin((x+dist_*spd)/wd*2.3)),x+wd,horizon);g.fill()}
  }
  g.fillStyle=night?'#4d3d28':'#7a9a4a';g.fillRect(0,horizon-2,VW,VH-horizon+2);
  const off=(dist_*.6)%240;for(let x=-off;x<VW+240;x+=240){g.fillStyle=night?'#2d4a2a':'#2f6a2a';if(night){g.fillRect(x,horizon-46,12,46);g.fillRect(x-14,horizon-34,14,8);g.fillRect(x+12,horizon-24,14,8)}else{g.fillStyle='#6b4a2a';g.fillRect(x,horizon-36,8,36);circle(x+4,horizon-44,22,'#2f6a2a')}}
}
function drawDrive(S,me){
  const D=S.drive,T=roadTransform(),k=T.s,sy=v=>T.oy+v*k;
  const shake=D.crash>0?rnd(-6,6):0;
  scenery(D.n,D.dist,D.t,sy(190));
  g.save();g.translate(shake,T.oy);g.scale(k,k);
  const vw=VW/k;
  g.fillStyle='#3b3b40';g.fillRect(-20,200,vw+40,270);g.fillStyle='#eee';g.fillRect(-20,200,vw+40,5);g.fillRect(-20,466,vw+40,5);
  g.fillStyle='#ffd23f';const off=D.dist%130;for(let x=-off;x<vw+130;x+=130){g.fillRect(x,284,70,6);g.fillRect(x,372,70,6)}
  const list=[...D.obj,{type:'me',x:215,y:D.y}].sort((a,b)=>a.y-b.y);
  for(const o of list){
    if(o.type==='me')car(215,D.y,'#1f6fd1',D.t,S.players.length>1?PCOL[1][0]:'#2fa866',PCOL[0][0]);
    else if(o.type==='rock'){circle(o.x,o.y-16,24,'#6d6458');circle(o.x-8,o.y-22,12,'#8b8174')}
    else if(o.type==='barrel'){g.fillStyle='#b3261e';g.fillRect(o.x-18,o.y-48,36,48);g.fillStyle='#222';g.fillRect(o.x-18,o.y-36,36,4);g.fillRect(o.x-18,o.y-14,36,4);text('🔥',o.x,o.y-25,16,'#fff')}
    else if(o.type==='coin'){const w=Math.abs(Math.cos(D.t*6+o.id));g.fillStyle='#ffd23f';g.beginPath();g.ellipse(o.x,o.y-26,16*w+3,18,0,0,TAU);g.fill();text('★',o.x,o.y-26,14*w+4,'#a66d00')}
    else if(o.type==='med'){g.fillStyle='#eee';g.fillRect(o.x-18,o.y-42,36,36);g.fillStyle='#d33';g.fillRect(o.x-5,o.y-37,10,26);g.fillRect(o.x-13,o.y-29,26,10)}
    else bikeE(o,D.t);
  }
  for(const q of View.tracers){g.strokeStyle=`rgba(255,230,120,${q.t*7})`;g.lineWidth=4;g.beginPath();g.moveTo(170,D.y-48);g.lineTo(q.x,q.y);g.stroke();g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,14*(1-q.t*5)+8,0,TAU);g.stroke()}
  for(const q of View.parts)circle(q.x,q.y,q.r,q.c);
  for(const q of View.texts)text(q.s,q.x,q.y,18,q.c);
  g.restore();
  // HUD
  const bw=Math.min(240,VW*.34);g.fillStyle='#000b';g.fillRect(8,8,bw,18);g.fillStyle=D.hp>35?'#4ad66d':'#e74c3c';g.fillRect(8,8,bw*D.hp/100,18);text(`🚗 ${Math.ceil(D.hp)}`,8+bw/2,17,12,'#fff');
  text(`★ ${S.score}   💥 ${D.kills}`,8,40,13,'#ffe08a','left');
  const pw=Math.min(VW*.34,320);g.fillStyle='#000b';g.fillRect(VW/2-pw/2+30,10,pw,8);g.fillStyle='#ffc94a';g.fillRect(VW/2-pw/2+30,10,pw*clamp(D.t/D.len,0,1),8);text('🚗',VW/2-pw/2+30+pw*D.t/D.len,14,15,'#fff');text('🏁',VW/2+pw/2+44,14,14,'#fff');
  text(D.n===0?'♪ Road Trip → Map 2':'⚠ CHASE! → The Don\'s Fort',VW/2+30,32,12,'#fff');
  if(D.t<6){const role=S.players.length<2?'Left: steer up/down • Right: TAP enemies to shoot':me===0?'YOU DRIVE: steer on the left, ram the enemies':'YOU SHOOT: TAP on enemies to fire';text(role,VW/2,VH*.2,14*UI,'#fff','center',VW-20)}
  text('Creator: MD.Hasim',VW-10,VH-12,10,'#fffc','right');
}
// short movie between a map and the car ride
function drawClear(S){
  const t=S.t,y=VH*.72,k=clamp(t/1.2,0,1),x=lerp(-160,VW*.45,1-(1-k)**3)+(t>2.2?(t-2.2)**2*VW*.8:0),a=clamp(t*1.5,0,1);
  g.globalAlpha=a*.92;g.fillStyle='#1c2430';g.fillRect(0,y-VH*.2,VW,VH*.34);g.globalAlpha=a;g.fillStyle='#ffd23f';for(let i=0;i<VW;i+=90)g.fillRect(i,y+VH*.06,45,4);
  car(x,y,'#1f6fd1',t,t>1.6?(S.players.length>1?PCOL[1][0]:'#2fa866'):null,PCOL[0][0]);
  if(t>1.2&&t<1.8){g.fillStyle='#d9a06b';const px=lerp(VW*.45-160,VW*.45-52,(t-1.2)/.6);circle(px,y-30,10,'#d9a06b');g.fillStyle=PCOL[S.players.length>1?1:0][0];g.fillRect(px-8,y-20,16,24)}
  g.globalAlpha=1;
  text(S.level<2?(S.level===0?'Hop in! The next map is far away...':'Enemies on your tail! Get ready...'):'🏆 ALL CHALLENGES COMPLETE! 🏆',VW/2,VH*.38,20*UI,'#fff','center',VW-20);
}
function drawArrive(S){
  const t=S.t,D=S.drive,T=roadTransform();drawDrive(S,0);
  g.globalAlpha=clamp((t-1.2)/1,0,1);g.fillStyle='#000';g.fillRect(0,0,VW,VH);g.globalAlpha=1;
  text(D.n===0?'Night falls... welcome to the desert 🌵':'THE DON\'S FORT... the final challenge 🔥',VW/2,VH/2,22*UI,'#ffd23f','center',VW-20);
}
/* ---------- TROPHY ---------- */
const trophyImg=new Image(),devImg=new Image();trophyImg.src='img/trophy.webp';devImg.src='img/dev.jpg';
function drawWin(S,t){
  const gr=g.createRadialGradient(VW/2,VH*.45,10,VW/2,VH*.45,Math.max(VW,VH)*.7);gr.addColorStop(0,'#3a2a08');gr.addColorStop(1,'#07060c');g.fillStyle=gr;g.fillRect(0,0,VW,VH);
  g.save();g.translate(VW/2,VH*.48);g.rotate(t*.18);g.fillStyle='#ffd23f14';for(let i=0;i<12;i++){g.rotate(TAU/12);g.beginPath();g.moveTo(0,0);g.lineTo(-60,-Math.max(VW,VH));g.lineTo(60,-Math.max(VW,VH));g.fill()}g.restore();
  const k=clamp(t/1.4,0,1),e=1+2.2*(k-1)**3+1.2*(k-1)**2,h=Math.min(VH*.56,VW*.8)*e;
  if(trophyImg.width){const w=h*trophyImg.width/trophyImg.height;g.drawImage(trophyImg,VW/2-w/2,VH*.48-h/2+Math.sin(t*2)*5,w,h)}
  for(let i=0;i<120;i++){const x=(i*137.5)%VW+Math.sin(t*2+i)*16,y=((i*53+t*(60+i%7*22))%(VH+40))-20;g.save();g.translate(x,y);g.rotate(t*3+i);g.fillStyle=['#ffd23f','#fff2b0','#ff5a5a','#4dc3ff','#6dff9a'][i%5];g.fillRect(-5,-2,10,4);g.restore()}
  text('🏆 WINNER WINNER! 🏆',VW/2,VH*.09,28*UI,'#ffd23f','center',VW-20);
  if(t>1.5)text(S.players.length>1?'You are both CHAMPIONS!':'You are the CHAMPION!',VW/2,VH*.17,16*UI,'#fff','center',VW-20);
  if(t>2.5)text(`★ ${S.score}  •  Kills ${S.players.map(p=>p.kills).join(' + ')}  •  ${Math.round(S.time)}s`,VW/2,VH*.79,13*UI,'#cfe','center',VW-20);
  if(devImg.width&&t>2){const r=Math.min(VW,VH)*.085,x=r+12,y=VH*.6;g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip();g.drawImage(devImg,150,0,340,340,x-r,y-r,r*2,r*2);g.restore();g.strokeStyle='#ffd23f';g.lineWidth=3;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();text('Creator',x,y+r+12,11*UI,'#4dff9a');text('MD.Hasim',x,y+r+28,13*UI,'#ffd23f')}
}
// idle background behind the menus
function drawIdle(t){g.fillStyle='#0c0f0c';g.fillRect(0,0,VW,VH)}
