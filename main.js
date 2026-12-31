'use strict';
const $=id=>document.getElementById(id);
const SCREENS=['splash','menu','howto','lobby','pause','over','win'];
let mode='none',me=0,app='splash',diff=.6,winT=0,sendT=0,guestLast=0,netEv=[],curPhase='',adBusy=false,winShown=false;
const show=id=>{for(const s of SCREENS)$(s).classList.toggle('hide',s!==id);if(id==='menu'||id==='over'||id==='win')Ads.banner($(id).querySelector('.ad'))};
const stick={id:null,ox:0,oy:0,x:0,y:0},aim={id:null,ox:0,oy:0,cx:0,cy:0,a:0,power:0,on:false,held:false,mouse:false},keys={};
let inp=Sim.emptyInput();   // this device's controls
function resetControls(){stick.id=aim.id=null;stick.x=stick.y=0;aim.on=aim.held=false;for(const k in keys)keys[k]=false}

/* ---------- events from the simulation ---------- */
function handle(e){
  const S=Sim.S,mine=e.who==null||e.who===me;
  switch(e.t){
    case'sfx':if(mine||!['reload','swap','empty','pick'].includes(e.k))Sound.fx(e.k,e.x,e.y);break;
    case'say':if(e.who===me||e.k==='death'||e.who===-2)Sound.say(e.k);break;
    case'mark':if(mine)Sound.fx('mark');break;
    case'headmark':if(mine)Sound.fx('head');break;
    case'banner':if(e.who==null||e.who===me)View.banner={s:e.s,t:e.d,d:e.d};break;
    case'feed':View.feed.unshift({s:e.s,t:4});View.feed.length=Math.min(View.feed.length,4);break;
    case'blood':burst(e.x,e.y,e.n,['#c0392b','#8e2b20'],190,.45,3.5);break;
    case'dust':burst(e.x,e.y,4,['#ddd','#aaa'],120,.3,3);break;
    case'shell':{const a=e.a+Math.PI/2+rnd(-.4,.4),s=rnd(90,190);View.shells.push({x:e.x,y:e.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,a:rnd(0,6),spin:rnd(-20,20),t:2.5});if(e.who===me)View.shake=Math.max(View.shake,WP[S.players[me].wpn].zoom<.8?9:2.5);break}
    case'dmg':if(mine)View.texts.push({x:e.x+rnd(-8,8),y:e.y,s:String(e.n),c:e.head?'#ffd23f':'#fff',t:.7,big:e.head});break;
    case'text':View.texts.push({x:e.x,y:e.y,s:e.s,c:'#8f8',t:1});break;
    case'hurt':if(mine){View.shake=Math.max(View.shake,8);if(e.a!=null)View.hurt.push({a:e.a,t:1})}break;
    case'corpse':View.corpses.push({x:e.x,y:e.y,a:e.a,r:e.r,who:e.who,age:0});burst(e.x,e.y,18,['#8e2b20','#c0392b'],240,.6,4);break;
    case'boom':burst(e.x,e.y,46,['#ffcf40','#ff7a20','#666','#999'],430,.75,8);View.rings.push({x:e.x,y:e.y,r:e.r*1.15,t:.45});if(Math.hypot(e.x-View.cam.x,e.y-View.cam.y)<520){View.shake=16;View.flash=.6}break;
    case'spawn':View.spawns.push({x:e.x,y:e.y,t:.6});break;
    case'boss':View.shake=18;View.flash=1;Sound.play('boss');break;
    case'card':resetView();{const p=S.players[me];View.cam.x=p.x;View.cam.y=p.y}inp.w='ak';Sound.stop();break;
    case'drive':resetView();resetControls();Sound.play(e.n?'drive2':'drive1');Sound.fx('horn');break;
    case'eshot':burst(e.x-20,e.y-45,4,['#ff8a40'],90,.2,4);burst(215,e.ty-30,3,['#fff','#ff8'],120,.2,3);break;
    case'tracer':View.tracers.push({x:e.x,y:e.y,t:.14});if(mine)View.shake=2;break;
    case'spark':burst(e.x,e.y-30,8,['#ffd23f','#fff'],160,.3,4);break;
    case'dboom':burst(e.x,e.y-25,34,['#ffcf40','#ff7a20','#555'],380,.7,9);break;
    case'over':Sound.stop();resetControls();break;
    case'win':resetControls();winT=0;Sound.play('win');Sound.fx('win');break;
    case'adbreak':if(mode==='solo'){adBusy=true;Ads.breakThen('map_'+(e.n+2),()=>{adBusy=false},()=>Sound.suspend(),()=>Sound.resume())}break;
  }
}
// show the right overlay whenever the game phase changes
function syncPhase(){
  const S=Sim.S;if(!S||S.phase===curPhase)return;curPhase=S.phase;
  if(S.phase==='over'){
    $('os').innerHTML=`Score: <b>${S.score}</b> • ${S.drive?'Your car was destroyed!':LEVELS[S.level].name}`;
    $('retry').classList.toggle('hide',mode==='guest');if(mode==='guest')$('os').innerHTML+='<br>Waiting for the host to restart...';
    setTimeout(()=>{if(Sim.S&&Sim.S.phase==='over'){app='over';show('over')}},1200);
  }else if(S.phase==='win'){app='game';show(null);setTimeout(()=>{if(Sim.S&&Sim.S.phase==='win'){show('win');$('again').classList.toggle('hide',mode==='guest')}},5000)}
  else{app='game';show(null)}
}
function startGame(n){
  resetControls();resetView();inp=Sim.emptyInput();curPhase='';adBusy=false;
  Sim.newGame(n,diff);app='game';show(null);drain();
}
function drain(){const S=Sim.S;if(!S||!S.ev.length)return;const ev=S.ev;S.ev=[];for(const e of ev)handle(e);if(mode==='host')netEv.push(...ev)}
function toMenu(msg){
  Net.close();Sound.stop();mode='none';me=0;Sim.S=null;app='menu';resetControls();resetView();show('menu');
  if(msg){app='menu';show('lobby');$('netmsg').textContent=msg;$('roombox').classList.add('hide')}
}

/* ---------- ONLINE ---------- */
const r1=v=>Math.round(v*10)/10;
function snapshot(){
  const S=Sim.S,o={...S,ev:undefined};
  o.bots=S.bots.map(b=>({id:b.id,type:b.type,name:b.name,x:r1(b.x),y:r1(b.y),a:r1(b.a),r:b.r,hp:Math.ceil(b.hp),max:b.max,wpn:b.wpn,walk:r1(b.walk),moving:b.moving,flash:b.flash>0?.05:0,see:b.see>0?1:0,cd:r1(b.cd),rl:b.rl>0?1:0}));
  o.bullets=S.bullets.map(u=>({x:Math.round(u.x),y:Math.round(u.y),vx:Math.round(u.vx),vy:Math.round(u.vy),own:u.own,key:u.key}));
  o.players=S.players.map(p=>({...p,in:undefined,seen:undefined}));
  return o;
}
function applySnapshot(s){
  const old=Sim.S;
  if(!old||old.level!==s.level||!Sim.L){Sim.setMap(s.level)}
  const mine=old&&old.level===s.level&&old.phase===s.phase&&old.players[me],nb=new Map((old?old.bots:[]).map(b=>[b.id,b]));
  for(const b of s.bots){const o=nb.get(b.id);b.tx=b.x;b.ty=b.y;if(o){b.x=o.x;b.y=o.y}}
  s.players.forEach((p,i)=>{p.tx=p.x;p.ty=p.y;const o=old&&old.players[i];
    if(o&&old.level===s.level&&Math.hypot(o.x-p.x,o.y-p.y)<120&&p.hp>0){p.x=o.x;p.y=o.y}
    if(i===me&&mine&&s.phase==='fight'){p.a=mine.a;if(p.wpn!==inp.w&&p.hp>0)p.wpn=inp.w}
  });
  s.ev=[];Sim.S=s;
}
function guestStep(dt){
  const S=Sim.S;if(!S)return;
  if(S.phase==='fight'){
    const p=S.players[me];
    if(p&&p.hp>0){ // predict own movement so the controls feel instant
      let{mx,my}=inp;const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
      if(l>.1){const sp=(p.heal>0?90:210)*dt;if(!Sim.inWall(p.x+mx*sp,p.y,p.r))p.x+=mx*sp;if(!Sim.inWall(p.x,p.y+my*sp,p.r))p.y+=my*sp;p.moving=true;p.walk+=sp*.09}
      p.a=inp.aim!=null?inp.aim:l>.1?Math.atan2(my,mx):p.a;
    }
    const k=Math.min(1,dt*12);
    for(const p of S.players){const own=p.i===me;const f=own?Math.min(1,dt*3):k;p.x+=(p.tx-p.x)*f;p.y+=(p.ty-p.y)*f}
    for(const b of S.bots){b.x+=(b.tx-b.x)*k;b.y+=(b.ty-b.y)*k;if(b.moving)b.walk+=dt*12}
    for(const u of S.bullets){u.x+=u.vx*dt;u.y+=u.vy*dt}
  }else if(S.phase==='drive'){const D=S.drive;D.t+=dt;D.dist+=dt*520;for(const o of D.obj)o.x-=((o.type==='bike'||o.type==='jeep')&&o.x<700&&o.x>320?60:o.v)*dt}
  S.t+=dt;
}
function hostHandlers(){
  return{
    code:c=>{$('code').textContent=c;$('roombox').classList.remove('hide');$('netmsg').textContent='Waiting for your friend to join...';
      $('share').onclick=()=>{const u=location.origin+location.pathname+'?join='+c;if(navigator.share)navigator.share({title:'MD.PlayGround',text:'Play with me! Code '+c,url:u}).catch(()=>{});else navigator.clipboard?.writeText(u).then(()=>$('netmsg').textContent='Link copied!')}},
    open:()=>{mode='host';me=0;netEv=[];startGame(2)},
    data:d=>{if(d.t==='i'&&Sim.S&&Sim.S.players[1])Sim.S.players[1].in=d.in},
    close:()=>{if(mode!=='host'||!Sim.S)return;Sim.S.players.length=1;mode='solo';View.banner={s:'Your partner left — keep going solo',t:3,d:3};if(Sim.S.lives<=0)Sim.S.lives=1},
    error:m=>{$('netmsg').textContent=m}
  };
}
function joinRoom(code){
  if(!/^\d{4}$/.test(code)){$('netmsg').textContent='Enter the 4-digit code';return}
  $('netmsg').textContent='Connecting...';
  Net.join(code,{
    open:()=>{mode='guest';me=1;Sim.S=null;curPhase='';inp=Sim.emptyInput();guestLast=performance.now();$('netmsg').textContent='Connected! Starting the game...'},
    data:d=>{
      if(d.t==='full'){toMenu('This room is already full.');return}
      if(d.t!=='s'||mode!=='guest')return;
      guestLast=performance.now();applySnapshot(d.s);for(const e of d.ev)handle(e);syncPhase();
    },
    close:()=>toMenu('Lost connection to the host.'),
    error:m=>{$('netmsg').textContent=m;if(mode==='guest')toMenu(m)}
  }).catch(e=>$('netmsg').textContent=e.message);
}

/* ---------- INPUT ---------- */
function buttons(){
  const bw=Math.min(64*UI,(VW-16)/5-4),bh=40*UI,total=5*bw+16,portrait=VW<VH,s=46*UI;
  const list=ORDER.map((k,i)=>({id:k,x:(VW-total)/2+i*(bw+4),y:VH-bh-6,w:bw,h:bh}));
  const ry=portrait?VH-bh-270*UI:VH*.38;
  list.push({id:'reload',x:VW-s-10,y:ry,w:s,h:s},{id:'med',x:VW-s-10,y:ry-s-8,w:s,h:s},{id:'pause',x:VW-s*.8-8,y:8,w:s*.8,h:s*.8});
  return list;
}
const hitBtn=(x,y)=>buttons().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
function press(id){if(id==='reload')inp.rl++;else if(id==='med')inp.med++;else if(id==='pause')openPause();else inp.w=id}
function openPause(){if(app!=='game')return;app='pause';resetControls();$('ptitle').textContent=mode==='solo'?'PAUSE':'MENU (game is still running)';show('pause')}
function drivePoint(x,y){const T=roadTransform();return{x:x/T.s,y:(y-T.oy)/T.s}}
function tapShot(x,y){const p=drivePoint(x,y);inp.tap++;inp.tx=Math.round(p.x);inp.ty=Math.round(p.y)}
cv.addEventListener('pointerdown',e=>{
  e.preventDefault();const S=Sim.S;if(app!=='game'||!S)return;Sound.init();
  const x=e.clientX,y=e.clientY,mouse=e.pointerType==='mouse';aim.mouse=mouse;
  if(S.phase==='drive'){
    if(!mouse&&me===0&&x<VW*.4&&stick.id===null){stick.id=e.pointerId;stick.ox=x;stick.oy=y;stick.x=stick.y=0}else tapShot(x,y);return}
  if(S.phase!=='fight')return;
  const b=hitBtn(x,y);if(b)return press(b.id);
  const p=S.players[me],w=WP[p.wpn];
  if(mouse){mouseAim(x,y);aim.held=true;if(!w.auto)inp.fire++;return}
  try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(x<VW/2&&stick.id===null){stick.id=e.pointerId;stick.ox=x;stick.oy=y;stick.x=stick.y=0}
  else if(x>=VW/2&&aim.id===null){aim.id=e.pointerId;aim.ox=aim.cx=x;aim.oy=aim.cy=y;aim.power=0;aim.held=true;aim.on=false}
});
function mouseAim(x,y){
  const c=View.cam,p=Sim.S.players[me],wx=(x-VW/2)/c.z+c.x,wy=(y-VH/2)/c.z+c.y;
  aim.a=Math.atan2(wy-p.y,wx-p.x);aim.on=true;aim.power=clamp(Math.hypot(wx-p.x,wy-p.y)/WP.nade.range,0,1);
}
cv.addEventListener('pointermove',e=>{
  if(app!=='game'||!Sim.S)return;const x=e.clientX,y=e.clientY,R=55*UI;
  if(e.pointerType==='mouse'){aim.mouse=true;if(Sim.S.phase==='fight')mouseAim(x,y);return}
  if(e.pointerId===stick.id){stick.x=(x-stick.ox)/R;stick.y=(y-stick.oy)/R;const l=Math.hypot(stick.x,stick.y);if(l>1){stick.x/=l;stick.y/=l}}
  if(e.pointerId===aim.id){aim.cx=x;aim.cy=y;const d=Math.hypot(x-aim.ox,y-aim.oy);aim.power=clamp(d/(R*1.4),0,1);if(d>12){aim.a=Math.atan2(y-aim.oy,x-aim.ox);aim.on=true}else aim.on=false}
});
function up(e){
  if(e.pointerType==='mouse'){aim.held=false;return}
  if(e.pointerId===stick.id){stick.id=null;stick.x=stick.y=0}
  if(e.pointerId===aim.id){
    const p=Sim.S&&Sim.S.players[me];
    if(app==='game'&&p&&e.type==='pointerup'&&aim.on&&!WP[p.wpn].auto&&aim.power>.15){inp.aim=aim.a;inp.power=aim.power;inp.fire++}
    aim.id=null;aim.held=false;aim.on=false;
  }
}
addEventListener('pointerup',up);addEventListener('pointercancel',up);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(app!=='game')return;keys[k]=true;if(k>='1'&&k<='5')inp.w=ORDER[k-1];if(k==='r')inp.rl++;if(k==='h')inp.med++;if(k===' '&&Sim.S&&Sim.S.phase==='drive'){const t=Sim.S.drive.obj.filter(o=>o.type!=='coin'&&o.type!=='med'&&o.x>260).sort((a,b)=>a.x-b.x)[0];if(t){inp.tap++;inp.tx=t.x;inp.ty=t.y-30}}if(k==='escape'||k==='p')openPause()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('contextmenu',e=>e.preventDefault());
// turn the sticks and keys into this frame's input
function readInput(){
  let mx=stick.x,my=stick.y;if(keys.a||keys.arrowleft)mx=-1;if(keys.d||keys.arrowright)mx=1;if(keys.w||keys.arrowup)my=-1;if(keys.s||keys.arrowdown)my=1;
  inp.mx=r1(mx);inp.my=r1(my);
  const S=Sim.S,p=S&&S.players[me];
  if(!p||app!=='game'){inp.aim=null;inp.held=false;inp.mx=inp.my=0;return}
  if(aim.on){
    let a=aim.a;
    if(!aim.mouse&&!WP[p.wpn].nade){let best=.16;for(const b of S.bots){const to=Math.atan2(b.y-p.y,b.x-p.x),df=Math.abs(angDiff(to,aim.a));if(df<best&&dist(b,p)<WP[p.wpn].range&&Sim.los(p,b)){best=df;a=to}}}
    inp.aim=a;inp.power=aim.power;
  }else if(inp.fire===lastFire&&performance.now()-firedAt>200)inp.aim=null;
  if(inp.fire!==lastFire)firedAt=performance.now();
  lastFire=inp.fire;
  inp.held=aim.held&&(aim.mouse||aim.on&&aim.power>.35);
}
let lastFire=0,firedAt=0;

/* ---------- UI ---------- */
function goFull(){if(!matchMedia('(pointer:coarse)').matches)return;try{const p=document.documentElement.requestFullscreen?.();p&&p.then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{})}catch(e){}}
$('splash').onclick=()=>{Sound.init();goFull();const j=new URLSearchParams(location.search).get('join');if(j&&/^\d{4}$/.test(j)){app='menu';show('lobby');$('joincode').value=j;joinRoom(j)}else{app='menu';show('menu')}};
$('diff').oninput=e=>{diff=e.target.value/100;$('dv').textContent=e.target.value+'%'};
$('solo').onclick=()=>{goFull();mode='solo';me=0;startGame(1)};
$('online').onclick=()=>{app='menu';show('lobby');$('netmsg').textContent='';$('roombox').classList.add('hide')};
$('mkroom').onclick=()=>{goFull();$('netmsg').textContent='Creating room...';Net.host(hostHandlers()).catch(e=>$('netmsg').textContent=e.message)};
$('join').onclick=()=>{goFull();joinRoom($('joincode').value.trim())};
$('lobback').onclick=()=>toMenu();
$('help').onclick=()=>show('howto');$('howback').onclick=()=>show('menu');
$('resume').onclick=()=>{Sound.init();app='game';show(null);if(Sim.S&&Sim.S.phase==='over'){app='over';show('over')}else if(Sim.S&&Sim.S.phase==='win')show('win')};
$('quit').onclick=$('ohome').onclick=$('whome').onclick=()=>toMenu();
$('retry').onclick=()=>{if(mode==='guest')return;resetControls();resetView();curPhase='';Sim.retry();app='game';show(null);drain()};
$('again').onclick=()=>{if(mode!=='guest')startGame(Sim.S.players.length)};
$('vbtn').onclick=e=>{Sound.voiceOn=!Sound.voiceOn;e.target.textContent='Meme voice: '+(Sound.voiceOn?'ON':'OFF')};
$('sbtn').onclick=e=>{Sound.on=!Sound.on;e.target.textContent='Sound: '+(Sound.on?'ON':'OFF')};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='solo')openPause();Sound.suspend()}else Sound.resume()});

/* ---------- LOOP ---------- */
let last=performance.now();
function tick(dt){
  const S=Sim.S;
  if(S){
    readInput();
    if(mode==='guest'){
      guestStep(dt);
      if((sendT+=dt)>1/30){sendT=0;Net.send({t:'i',in:inp})}
    }else{
      const paused=mode==='solo'&&app==='pause'||adBusy;
      if(!paused){S.players[me].in=inp;Sim.step(dt);drain();syncPhase()}
      if(mode==='host'&&(sendT+=dt)>1/20){sendT=0;Net.send({t:'s',s:snapshot(),ev:netEv});netEv=[]}
    }
  }
  tickFx(dt);
}
function draw(dt){
  g.setTransform(DPR,0,0,DPR,0,0);
  const S=Sim.S;if(!S)return drawIdle();
  const L=LEVELS[S.level];
  if(S.phase==='drive')drawDrive(S,me);
  else if(S.phase==='arrive')drawArrive(S);
  else if(S.phase==='win'){winT+=dt;drawWin(S,winT);return}
  else{
    const p=S.players[me];Sound.listener.x=p.x;Sound.listener.y=p.y;
    updateCamera(dt,S,me,aim);drawWorld(S,L,me,aim);
    if(S.phase==='fight'||S.phase==='over')drawHud(S,L,me,aim,stick,buttons());
    if(S.phase==='card')drawCard(S,L);
    if(S.phase==='clear')drawClear(S);
  }
  if(S.phase!=='clear'&&S.phase!=='arrive')drawBanner();
  if(mode==='guest'&&performance.now()-guestLast>2000)text('Waiting for host... (is their game in the background?)',VW/2,VH*.5,15,'#ff9','center',VW-20);
}
let frozen=false;
function loop(t){const dt=Math.min(.05,Math.max(0,(t-last)/1000));last=t;if(!frozen){tick(dt);draw(dt)}requestAnimationFrame(loop)}
requestAnimationFrame(loop);
// used by automated tests
window.MDPG={get S(){return Sim.S},get mode(){return mode},get app(){return app},get inp(){return inp},me:()=>me,Sim,Sound,tick,draw,drain,syncPhase,freeze:v=>frozen=v,startGame,buttons};
