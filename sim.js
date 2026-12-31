'use strict';
// Game rules only (no drawing). Runs on the host / solo player.
const TAU=Math.PI*2,W=2000,H=1400,CELL=40;
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const WP={
  ak:{name:'AK74',dmg:21,rate:.11,mag:30,res:150,spread:.065,speed:1500,range:650,reload:2.3,auto:true,zoom:1,len:30,col:'#8a5a2b'},
  aug:{name:'AUG',dmg:17,rate:.095,mag:30,res:150,spread:.028,speed:1800,range:850,reload:2,auto:true,zoom:.88,len:28,col:'#5d6b4a'},
  m24:{name:'M24',dmg:75,rate:1.2,mag:5,res:30,spread:.004,speed:2800,range:1300,reload:2.8,zoom:.68,len:42,col:'#3d4438'},
  kar:{name:'KAR98',dmg:92,rate:1.6,mag:5,res:25,spread:.003,speed:2600,range:1400,reload:3.3,zoom:.72,len:44,col:'#6b3f1d'},
  nade:{name:'GRENADE',dmg:140,rate:1,mag:1,res:4,range:430,reload:.6,zoom:.9,len:8,col:'#3f6b35',nade:true},
  rocket:{name:'ROCKET',dmg:60,rate:2.4,mag:1,res:99,spread:.04,speed:520,range:900,reload:1,zoom:1,len:40,col:'#444',rocket:true}
};
const ORDER=['ak','aug','m24','kar','nade'];
const R=a=>a.map(([x,y,w,h])=>({x,y,w,h})),C=a=>a.map(([x,y,r])=>({x,y,r}));
const LEVELS=[
 {name:'MAP 1 — HARIPUR VILLAGE',goal:10,alive:4,tip:'Take down 10 bots, then your ride arrives!',
  ground:'#5a7040',alt:'#536839',wall:'#8d7b63',edge:'#4e4233',bush:'#2f5223',
  walls:R([[300,250,220,40],[300,250,40,200],[760,160,40,260],[1100,300,260,40],[1600,200,40,240],[1480,440,200,40],[160,700,260,40],[620,600,160,160],[960,640,40,220],[1000,640,220,40],[1420,720,160,160],[1780,640,40,260],[330,1000,40,240],[370,1000,200,40],[760,1060,280,40],[1240,1000,40,240],[1520,1120,260,40],[880,380,90,90],[1200,500,80,80],[520,860,90,90]]),
  bushes:C([[180,160,70],[620,330,80],[1350,170,70],[1850,420,80],[140,900,80],[800,880,90],[1340,620,70],[1650,950,90],[620,1220,80],[1080,1200,70],[480,600,60],[1100,150,60]]),
  barrels:[],mines:0,lava:[],types:['soldier','soldier','soldier','sniper']},
 {name:'MAP 2 — DESERT NIGHT',goal:12,alive:4,tip:'Darkness and sandstorms! Blow up red barrels, avoid mines.',
  ground:'#8b7146',alt:'#846a41',wall:'#6d5a48',edge:'#2e241c',bush:'#5c5a2a',night:true,storm:true,
  walls:R([[240,200,300,60],[240,200,60,240],[700,420,240,60],[1080,140,60,300],[1360,360,320,60],[1700,160,60,200],[140,760,200,60],[480,660,60,260],[840,700,120,120],[1140,640,60,260],[1200,840,240,60],[1600,640,200,60],[300,1140,300,60],[760,1040,60,220],[1040,1120,260,60],[1520,1020,60,240],[1580,1020,200,60]]),
  bushes:C([[620,200,60],[1500,200,70],[200,1000,70],[1000,500,60],[1850,900,70],[1400,1220,60]]),
  barrels:[[600,380],[960,260],[1280,520],[420,840],[900,940],[1350,720],[1700,460],[680,1180],[1450,940],[180,420]],mines:14,lava:[],types:['soldier','soldier','bomber','heavy','sniper']},
 {name:'MAP 3 — THE DON\'S FORT',goal:8,alive:4,boss:true,tip:'Beat 8 guards, then the DON arrives. Stay off the lava!',
  ground:'#3b3440',alt:'#35303a',wall:'#5b4b55',edge:'#1c141a',bush:'#3d2a35',
  walls:R([[360,280,200,60],[900,180,60,240],[1440,280,200,60],[200,660,240,60],[660,560,100,100],[1240,560,100,100],[1560,660,240,60],[660,900,100,100],[1240,900,100,100],[360,1060,200,60],[900,1000,60,240],[1440,1060,200,60]]),
  bushes:C([[150,150,70],[1850,150,70],[150,1250,70],[1850,1250,70]]),
  barrels:[[560,480],[1440,480],[560,940],[1440,940],[1000,500]],mines:6,
  lava:C([[520,780,80],[1480,780,80],[1140,300,70],[860,1100,70],[1000,780,90]]),types:['soldier','heavy','bomber','sniper','soldier']}
];
const Sim=(()=>{
  let S=null,L=null,blocked=null,diff=.6;
  const GW=W/CELL,GH=H/CELL;
  const inWall=(x,y,r)=>x<r||y<r||x>W-r||y>H-r||L.walls.some(w=>{const cx=clamp(x,w.x,w.x+w.w),cy=clamp(y,w.y,w.y+w.h);return(x-cx)**2+(y-cy)**2<r*r});
  const inBush=e=>L.bushes.some(b=>Math.hypot(e.x-b.x,e.y-b.y)<b.r);
  const inLava=(x,y,p=0)=>L.lava.some(c=>Math.hypot(x-c.x,y-c.y)<c.r+p);
  function segRect(x1,y1,x2,y2,w){let t0=0,t1=1;const dx=x2-x1,dy=y2-y1;
    for(const[p,q]of[[-dx,x1-w.x],[dx,w.x+w.w-x1],[-dy,y1-w.y],[dy,w.y+w.h-y1]]){if(p===0){if(q<0)return false}else{const t=q/p;if(p<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}}return true}
  const los=(a,b)=>!L.walls.some(w=>segRect(a.x,a.y,b.x,b.y,w));
  function setMap(i){
    L=LEVELS[i];blocked=new Uint8Array(GW*GH);
    for(let j=0;j<GH;j++)for(let k=0;k<GW;k++)blocked[j*GW+k]=inWall(k*CELL+20,j*CELL+20,17)||inLava(k*CELL+20,j*CELL+20,16)?1:0;
  }
  const free=(i,j)=>i>=0&&j>=0&&i<GW&&j<GH&&!blocked[j*GW+i];
  function path(a,b){
    const s=clamp(a.y/CELL|0,0,GH-1)*GW+clamp(a.x/CELL|0,0,GW-1),t=clamp(b.y/CELL|0,0,GH-1)*GW+clamp(b.x/CELL|0,0,GW-1);
    const prev=new Int32Array(GW*GH).fill(-1),q=[s];prev[s]=s;let best=s,bd=1e9;
    for(let h=0;h<q.length;h++){const c=q[h],i=c%GW,j=c/GW|0,d=Math.hypot(i-t%GW,j-(t/GW|0));if(d<bd){bd=d;best=c}if(c===t)break;
      for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const ni=i+di,nj=j+dj,n=nj*GW+ni;if(free(ni,nj)&&prev[n]<0&&(!di||!dj||free(i+di,j)&&free(i,j+dj))){prev[n]=c;q.push(n)}}}
    const p=[];for(let c=best;c!==s&&c>=0;c=prev[c])p.push({x:(c%GW)*CELL+20,y:(c/GW|0)*CELL+20});return p.reverse();
  }
  function spot(far,minD=0){
    let best={x:100,y:100};
    for(let k=0;k<300;k++){const p={x:rnd(50,W-50),y:rnd(50,H-50)};if(inWall(p.x,p.y,30)||inLava(p.x,p.y,40))continue;if(!far||far.every(f=>dist(p,f)>minD&&(k>150||!los(p,f))))return p;best=p}
    return best;
  }
  const ev=(t,o={})=>S.ev.push({t,...o});
  const sfx=(k,x,y,who)=>ev('sfx',{k,x:x&&Math.round(x),y:y&&Math.round(y),who});
  const banner=(s,d=1.6)=>ev('banner',{s,d});
  const emptyInput=()=>({mx:0,my:0,aim:null,held:false,power:0,w:'ak',rl:0,med:0,fire:0,tap:0,tx:0,ty:0});

  function makePlayer(i,old){
    const p={i,x:0,y:0,a:0,r:15,hp:100,max:100,walk:0,step:0,flash:0,moving:false,wpn:'ak',ammo:{},cd:0,rl:0,med:2,heal:0,since:9,inv:3,down:0,revive:0,dead:0,lavaT:0,
      in:old?old.in:emptyInput(),seen:old?old.seen:{rl:0,med:0,fire:0,tap:0},kills:old?old.kills:0,heads:old?old.heads:0};
    for(const k of ORDER)p.ammo[k]={m:WP[k].mag,r:WP[k].res};return p;
  }
  function placePlayers(){
    const a=spot();S.players.forEach((p,i)=>{let q=a;if(i)for(const[dx,dy]of[[50,0],[-50,0],[0,50],[0,-50]])if(!inWall(a.x+dx,a.y+dy,16)){q={x:a.x+dx,y:a.y+dy};break}p.x=q.x;p.y=q.y});
  }
  function newGame(n,d){
    diff=d;S={phase:'card',level:0,t:0,time:0,players:[],bots:[],bullets:[],nades:[],pickups:[],barrels:[],mines:[],kills:0,lives:3,boss:0,drive:null,storm:0,ev:[],score:0,uid:1};
    for(let i=0;i<n;i++)S.players.push(makePlayer(i));
    startLevel(0);return S;
  }
  function startLevel(i){
    S.level=i;setMap(i);
    Object.assign(S,{phase:'card',t:0,bots:[],bullets:[],nades:[],kills:0,lives:3+S.players.length,boss:0,drive:null,storm:0,spawnT:0});
    S.players=S.players.map(p=>makePlayer(p.i,p));placePlayers();
    S.barrels=L.barrels.map(([x,y])=>({x,y,hp:30}));
    S.mines=[];for(let k=0;k<L.mines;k++){const q=spot(S.players,350);S.mines.push({x:q.x,y:q.y,t:0})}
    S.pickups=[];for(let k=0;k<8;k++)S.pickups.push({...spot(),type:k%2?'med':'ammo',t:0,off:0});
    while(S.bots.length<aliveCap())S.bots.push(makeBot(true));
    ev('card');
  }
  const aliveCap=()=>L.alive+(S.players.length>1?1:0);
  function makeBot(first,type,at){
    const p=at||spot(S.players,first?620:500);
    type=type||L.types[Math.random()*L.types.length|0];
    if(type==='sniper'&&S.bots.some(b=>b.type==='sniper'))type='soldier';
    if(type==='heavy'&&S.bots.filter(b=>b.type==='heavy').length>1)type='soldier';
    const hp={soldier:100,sniper:80,bomber:60,heavy:220,boss:(1100+600*(S.players.length-1))*lerp(.7,1.3,diff)}[type];
    const wpn=type==='sniper'?'kar':type==='heavy'?'aug':type==='boss'?'ak':type==='bomber'?'nade':Math.random()<.5?'ak':'aug';
    return{id:S.uid++,type,x:p.x,y:p.y,a:rnd(0,TAU),r:type==='boss'?30:type==='heavy'?19:15,hp,max:hp,wpn,m:WP[wpn].mag,cd:1.2,rl:0,see:0,last:null,lastT:0,path:[],repath:0,strafe:1,strafeT:0,burst:0,nadeCd:rnd(8,15),rocketCd:4,summon:9,walk:0,step:0,flash:0,moving:false,born:S.time,
      name:type==='boss'?'DON DHAMAKA':type==='heavy'?'Tank':type==='bomber'?'Bomber':['Pappu','Bunty','Chintu','Guddu','Raju','Sonu','Munna','Tinku','Lallu'][Math.random()*9|0]};
  }
  const alive=p=>p.hp>0;
  function move(e,dx,dy,dt){
    const ox=e.x,oy=e.y;
    if(!inWall(e.x+dx*dt,e.y,e.r))e.x+=dx*dt;
    if(!inWall(e.x,e.y+dy*dt,e.r))e.y+=dy*dt;
    const m=Math.hypot(e.x-ox,e.y-oy);e.moving=m>.3;
    if(e.moving){e.walk+=m*.09;e.step+=m;if(e.step>60){e.step=0;sfx('step',e.x,e.y)}}
  }
  function shoot(sh,key,ang,power,isP){
    const w=WP[key];
    if(w.nade){const d=clamp(power,.15,1)*w.range;S.nades.push({x:sh.x,y:sh.y,vx:Math.cos(ang)*d*1.9,vy:Math.sin(ang)*d*1.9,t:1.5,own:isP?sh.i:-1});sfx('throw',sh.x,sh.y);return}
    let sp=w.spread*(sh.moving?1.5:1);if(!isP)sp+=lerp(.17,.035,diff)*(w.zoom<.8?.35:1);
    const a=ang+rnd(-sp,sp);
    S.bullets.push({x:sh.x+Math.cos(ang)*(sh.r-6),y:sh.y+Math.sin(ang)*(sh.r-6),vx:Math.cos(a)*w.speed,vy:Math.sin(a)*w.speed,left:w.range*1.15,range:w.range,dmg:w.dmg,own:isP?sh.i:-1,key});
    sfx(key,sh.x,sh.y);sh.flash=.07;ev('shell',{x:Math.round(sh.x),y:Math.round(sh.y),a:+ang.toFixed(2),who:isP?sh.i:-1});
    if(isP)for(const b of S.bots)if(dist(b,sh)<700){b.last={x:sh.x,y:sh.y};b.lastT=S.time}
  }
  function playerFire(p,power){
    const w=WP[p.wpn],a=p.ammo[p.wpn];if(!alive(p)||p.cd>0||p.rl>0)return;
    if(w.nade){if(a.r<=0){sfx('empty',p.x,p.y,p.i);p.cd=.3;return}a.r--}
    else{if(a.m<=0){if(a.r>0)reload(p);else{sfx('empty',p.x,p.y,p.i);p.cd=.3}return}a.m--}
    p.heal=0;p.inv=0;shoot(p,p.wpn,p.a,power,true);p.cd=w.rate;if(!w.nade&&a.m===0)reload(p);
  }
  function reload(p){const w=WP[p.wpn],a=p.ammo[p.wpn];if(p.rl>0||w.nade||a.m>=w.mag||a.r<=0)return;p.rl=w.reload;sfx('reload',p.x,p.y,p.i)}
  const PHURT=()=>lerp(.18,.54,diff)*(L.boss?.85:L.night?.9:1);
  function hurtPlayer(p,dmg,src){
    if(!alive(p)||p.inv>0||S.phase!=='fight')return;
    p.hp-=dmg*PHURT();p.since=0;
    ev('hurt',{who:p.i,a:src?+Math.atan2(src.y-p.y,src.x-p.x).toFixed(2):null});ev('blood',{x:Math.round(p.x),y:Math.round(p.y),n:6});
    if(p.hp<=0){
      p.hp=0;p.in.held=false;ev('say',{k:'death',who:p.i});ev('corpse',{x:Math.round(p.x),y:Math.round(p.y),a:p.a,who:p.i});
      const mate=S.players.find(o=>o!==p&&alive(o));
      if(mate){p.down=12;p.revive=0;banner('Partner down! Get close to revive 🚑',2.5)}
      else{S.lives--;for(const o of S.players){o.down=0;o.dead=3.5}}
    }else ev('say',{k:'hurt',who:p.i});
  }
  function hurtBot(b,dmg,own,head){
    if(b.hp<=0)return;
    b.hp-=dmg;ev('blood',{x:Math.round(b.x),y:Math.round(b.y),n:head?12:5});
    const p=S.players[own];
    if(p){ev('dmg',{x:Math.round(b.x),y:Math.round(b.y-24),n:Math.round(dmg),head,who:own});b.last={x:p.x,y:p.y};b.lastT=S.time}
    if(b.hp<=0){
      b.hp=0;ev('corpse',{x:Math.round(b.x),y:Math.round(b.y),a:+b.a.toFixed(2),r:b.r});
      if(b.type==='boss'){S.boss=2;banner('THE DON IS DOWN! 👑',3);sfx('win');return}
      S.kills++;S.score+=head?150:100;
      if(p){p.kills++;if(head)p.heads++;ev('say',{k:head?'head':'kill',who:own});ev('banner',{s:head?'HEADSHOT!':'KILL!',d:head?1.5:.9,who:own})}
      ev('feed',{s:`${p?'P'+(own+1):'💥'} ➜ ${b.name}${head?' 🎯':''}`});
      if(Math.random()<.6)S.pickups.push({x:b.x,y:b.y,type:Math.random()<.45?'med':'ammo',t:15,off:0});
      if(b.type==='bomber')explode(b.x,b.y,70,own,130);
    }else if(p)ev('say',{k:'hit',who:own});
  }
  function explode(x,y,dmg,own,rad=150){
    sfx('boom',x,y);ev('boom',{x:Math.round(x),y:Math.round(y),r:rad});
    const n={x,y},hit=e=>{const d=dist(e,n);return d<rad+e.r-15&&los(n,e)?Math.max(.2,1-d/(rad*1.25)):0};
    for(const b of S.bots){const k=hit(b);if(k&&b.hp>0)hurtBot(b,dmg*k*(b.type==='boss'&&own<0?0:1),own,false)}
    for(const p of S.players){const k=hit(p);if(k)hurtPlayer(p,(own<0?dmg:dmg*(own===p.i?.6:0))*k,n)}
    for(const o of S.barrels)if(o.hp>0&&hit({x:o.x,y:o.y,r:15})){o.hp=0;explode(o.x,o.y,130,own)}
    for(const m of S.mines)if(!m.gone&&dist(m,n)<rad){m.gone=true}
  }
  function botAI(b,dt){
    const targets=S.players.filter(alive);if(!targets.length){b.moving=false;return}
    const p=targets.reduce((m,o)=>dist(b,o)<dist(b,m)?o:m),d=dist(b,p),boss=b.type==='boss';
    const sniper=b.type==='sniper',range=L.night&&!sniper&&p.flash<=0?470:sniper?850:boss?900:620;
    const vis=(!inBush(p)||d<170||p.flash>0)&&d<range&&los(b,p);
    b.cd-=dt;b.nadeCd-=dt;b.repath-=dt;b.strafeT-=dt;
    if(vis){b.see+=dt;b.last={x:p.x,y:p.y};b.lastT=S.time}else b.see=Math.max(0,b.see-dt*2);
    if(b.strafeT<=0){b.strafe=Math.random()<.5?-1:1;b.strafeT=rnd(.5,1.6)}
    let speed=lerp(95,170,diff)*(b.type==='heavy'?.65:b.type==='bomber'?1.35:boss?(b.hp<b.max*.4?.95:.7):1),dx=0,dy=0;
    const to=Math.atan2(p.y-b.y,p.x-b.x),turn=lerp(3,8,diff)*dt;
    if(b.type==='bomber'&&d<55&&vis){b.hp=0;S.bots.indexOf(b)>=0&&explode(b.x,b.y,75,-1,120);ev('corpse',{x:Math.round(b.x),y:Math.round(b.y),a:0,r:15});return}
    if(boss){
      b.rocketCd-=dt;b.summon-=dt;
      if(vis&&b.rocketCd<=0){b.rocketCd=b.hp<b.max*.4?2.6:4.2;for(const off of b.hp<b.max*.4?[-.25,0,.25]:[0]){S.bullets.push({x:b.x,y:b.y,vx:Math.cos(to+off)*430,vy:Math.sin(to+off)*430,left:900,range:900,dmg:45,own:-1,key:'rocket'})}sfx('rocket',b.x,b.y)}
      if(b.summon<=0){b.summon=14;if(S.bots.length<5){banner('The Don called his goons!',1.5);sfx('roar');for(let k=0;k<2;k++)S.bots.push(makeBot(false,k?'bomber':'soldier'))}}
    }
    if(vis&&b.type!=='bomber'){
      b.a+=clamp(angDiff(to,b.a),-turn,turn);
      const want=sniper?520:b.wpn==='ak'?220:340,fwd=d>want+60?1:d<want-80||b.hp<b.max*.3&&!boss?-1:0;
      dx=Math.cos(to)*fwd-Math.sin(to)*b.strafe*.7;dy=Math.sin(to)*fwd+Math.cos(to)*b.strafe*.7;b.path=[];
      const w=WP[b.wpn],react=lerp(1,.2,diff)*(sniper?1.8:1);
      if(b.rl<=0&&b.see>react&&b.cd<=0&&d<w.range&&Math.abs(angDiff(to,b.a))<.25&&p.inv<=0){
        shoot(b,b.wpn,b.a,1,false);b.m--;
        if(w.auto){b.burst++;b.cd=w.rate*1.3;if(b.burst>=(boss?9:b.type==='heavy'?7:4)){b.burst=0;b.cd=lerp(1.2,.4,diff)}}else b.cd=w.rate+lerp(1.4,.4,diff);
      }
    }else{
      if(b.last&&S.time-b.lastT>7)b.last=null;
      if(b.type!=='bomber'&&b.last&&S.time-b.lastT<2&&b.nadeCd<=0&&d<380&&d>190){
        const a=Math.atan2(b.last.y-b.y,b.last.x-b.x),err=lerp(.3,.05,diff);shoot(b,'nade',a+rnd(-err,err),dist(b,b.last)/WP.nade.range,false);b.nadeCd=lerp(20,10,diff);
      }
      if(b.repath<=0){
        b.repath=b.type==='bomber'?.5:rnd(.8,1.4);
        const hunt=b.type==='bomber'||boss;
        const goal=hunt?p:b.last||(!b.path.length?(Math.random()<lerp(.35,.9,diff)?{x:p.x+rnd(-220,220),y:p.y+rnd(-220,220)}:spot()):null);
        if(goal)b.path=path(b,goal);
      }
      const n=b.path[0];
      if(b.type==='bomber'&&vis){dx=Math.cos(to);dy=Math.sin(to);b.a=to;b.see>0&&b.cd<=0&&(sfx('beep',b.x,b.y),b.cd=.35)}
      else if(n){const a=Math.atan2(n.y-b.y,n.x-b.x);dx=Math.cos(a);dy=Math.sin(a);b.a+=clamp(angDiff(a,b.a),-6*dt,6*dt);if(dist(b,n)<14)b.path.shift()}
      else b.last=null;
    }
    for(const o of S.bots)if(o!==b){const k=dist(o,b);if(k<40&&k>0){dx+=(b.x-o.x)/k;dy+=(b.y-o.y)/k}}
    const l=Math.hypot(dx,dy);
    if(l>0){const nx=b.x+dx/l*30,ny=b.y+dy/l*30;if(inLava(nx,ny,8)){b.path=path(b,p);b.moving=false}else move(b,dx/l*speed,dy/l*speed,dt)}else b.moving=false;
    if(b.rl>0){b.rl-=dt;if(b.rl<=0)b.m=WP[b.wpn].mag}else if(b.wpn!=='nade'&&b.m<=0)b.rl=WP[b.wpn].reload;
  }
  function stepPlayer(p,dt){
    const n=p.in;p.cd-=dt;p.since+=dt;p.inv-=dt;p.flash-=dt;
    if(!alive(p)){
      p.moving=false;
      if(p.down>0){
        const mate=S.players.find(o=>o!==p&&alive(o)&&dist(o,p)<55);
        p.revive=mate?p.revive+dt:Math.max(0,p.revive-dt);
        if(p.revive>=2.5){p.hp=50;p.down=0;p.inv=2;sfx('pick',p.x,p.y);banner('Partner is back up! 💪')}
        else if(!mate&&(p.down-=dt)<=0){S.lives--;p.dead=.1;p.down=0}
      }else if(p.dead>0&&(p.dead-=dt)<=0&&S.lives>0){
        const q=spot(S.bots,480);Object.assign(p,makePlayer(p.i,p),{x:q.x,y:q.y});for(const b of S.bots){b.see=0;b.last=null;b.path=[]}
      }
      p.seen={rl:n.rl,med:n.med,fire:n.fire,tap:n.tap};return;
    }
    if(n.w!==p.wpn&&WP[n.w]&&ORDER.includes(n.w)){p.wpn=n.w;p.rl=0;p.cd=.25;sfx('swap',p.x,p.y,p.i);if(!WP[n.w].nade&&p.ammo[n.w].m===0)reload(p)}
    let mx=clamp(n.mx,-1,1),my=clamp(n.my,-1,1);const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
    if(l>.1)move(p,mx*(p.heal>0?90:210),my*(p.heal>0?90:210),dt);else p.moving=false;
    if(n.aim!=null)p.a=n.aim;else if(l>.1)p.a=Math.atan2(my,mx);
    if(n.rl!==p.seen.rl)reload(p);
    if(n.med!==p.seen.med&&p.med>0&&p.hp<p.max&&p.heal<=0){p.heal=1.8;sfx('reload',p.x,p.y,p.i)}
    if(n.fire!==p.seen.fire)playerFire(p,n.power);
    if(n.held&&WP[p.wpn].auto)playerFire(p,1);
    p.seen={rl:n.rl,med:n.med,fire:n.fire,tap:n.tap};
    if(p.rl>0){p.rl-=dt;if(p.rl<=0){const a=p.ammo[p.wpn],k=Math.min(WP[p.wpn].mag-a.m,a.r);a.m+=k;a.r-=k}}
    if(p.heal>0){p.heal-=dt;if(p.heal<=0){p.med--;p.hp=Math.min(p.max,p.hp+60);sfx('pick',p.x,p.y,p.i)}}
    if(p.since>5&&p.hp<50)p.hp=Math.min(50,p.hp+7*dt);
    if(inLava(p.x,p.y)){p.lavaT-=dt;if(p.lavaT<=0){p.lavaT=.35;p.inv=0;hurtPlayer(p,16)}}
  }
  function fight(dt){
    S.time+=dt;
    if(L.storm)S.storm=(S.time%26)>17?Math.min(1,((S.time%26)-17)/1.5,(26-(S.time%26))/1.5):0;
    for(const p of S.players)stepPlayer(p,dt);
    for(const b of S.bots){b.flash-=dt;if(b.hp>0)botAI(b,dt)}
    for(const u of S.bullets){
      const n=Math.ceil(Math.hypot(u.vx,u.vy)*dt/10);
      for(let i=0;i<n&&u.left>0;i++){
        const sx=u.vx*dt/n,sy=u.vy*dt/n;u.x+=sx;u.y+=sy;u.left-=Math.hypot(sx,sy);
        const rocket=u.key==='rocket';
        if(inWall(u.x,u.y,1)){u.left=0;if(rocket)explode(u.x,u.y,u.dmg,-1,110);else{sfx('wall',u.x,u.y);ev('dust',{x:Math.round(u.x),y:Math.round(u.y)})}break}
        const o=S.barrels.find(o=>o.hp>0&&Math.hypot(u.x-o.x,u.y-o.y)<17);
        if(o){u.left=0;o.hp-=u.dmg;if(o.hp<=0)explode(o.x,o.y,130,u.own);break}
        for(const v of u.own>=0?S.bots:S.players){
          if(v.hp>0&&Math.hypot(u.x-v.x,u.y-v.y)<v.r+2){
            const perp=Math.abs((v.x-u.x)*u.vy-(v.y-u.y)*u.vx)/Math.hypot(u.vx,u.vy),head=perp<(u.own>=0?4.5:1.5);
            const w=WP[u.key],fall=w.zoom<.8?1:clamp(1.3-(u.range-u.left+u.range*.15)/u.range*.6,.6,1),dmg=u.dmg*fall*(head?(u.own>=0?1.7:1.25):1);
            u.left=0;
            if(rocket)explode(u.x,u.y,u.dmg,-1,110);
            else if(u.own>=0){ev(head?'headmark':'mark',{who:u.own});hurtBot(v,dmg*(v.type==='heavy'&&!head?.75:1),u.own,head)}
            else hurtPlayer(v,dmg,{x:u.x-u.vx,y:u.y-u.vy});
            break;
          }
        }
        if(rocket&&u.left<=0)explode(u.x,u.y,u.dmg,-1,110);
      }
    }
    S.bullets=S.bullets.filter(u=>u.left>0);
    for(const n of S.nades){
      n.t-=dt;const nx=n.x+n.vx*dt,ny=n.y+n.vy*dt;
      if(inWall(nx,n.y,5)){n.vx*=-.5;sfx('bounce',n.x,n.y)}else n.x=nx;
      if(inWall(n.x,ny,5)){n.vy*=-.5;sfx('bounce',n.x,n.y)}else n.y=ny;
      const f=Math.exp(-2*dt);n.vx*=f;n.vy*=f;
      if(n.t<=0)explode(n.x,n.y,WP.nade.dmg,n.own);
    }
    S.nades=S.nades.filter(n=>n.t>0);
    for(const m of S.mines){
      if(!m.t&&S.players.some(p=>alive(p)&&dist(p,m)<34)){m.t=.7;sfx('beep',m.x,m.y)}
      if(m.t&&(m.t-=dt)<=0){m.gone=true;explode(m.x,m.y,75,-1,110)}
    }
    S.mines=S.mines.filter(m=>!m.gone);S.barrels=S.barrels.filter(o=>o.hp>0);
    S.bots=S.bots.filter(b=>b.hp>0);
    for(const q of S.pickups){
      if(q.t>0&&(q.t-=dt)<=0)q.gone=true;
      if(q.off>0){q.off-=dt;continue}
      const p=S.players.find(p=>alive(p)&&dist(p,q)<30&&(q.type!=='med'||p.med<4));if(!p)continue;
      if(q.type==='med')p.med++;
      else for(const k of ORDER){const a=p.ammo[k],w=WP[k];a.r=Math.min(w.res,a.r+(w.nade?1:w.mag*(w.mag>5?2:1)))}
      if(q.type==='ammo'&&p.rl<=0&&!WP[p.wpn].nade&&p.ammo[p.wpn].m===0)reload(p);
      sfx('pick',p.x,p.y,p.i);ev('text',{x:Math.round(q.x),y:Math.round(q.y),s:q.type==='med'?'+MEDKIT':'+AMMO'});
      if(q.static||q.t===0)q.off=18;else q.gone=true;
    }
    S.pickups=S.pickups.filter(q=>!q.gone);
    if(S.lives<=0&&!S.players.some(alive)){S.phase='over';S.t=0;ev('over');return}
    if(!S.boss){
      if(S.kills>=L.goal){
        if(L.boss){S.boss=1;S.bots=S.bots.filter((b,i)=>i<2);const b=makeBot(false,'boss');S.bots.push(b);banner('⚠ DON DHAMAKA IS HERE ⚠',3);sfx('roar');ev('boss')}
        else{S.phase='clear';S.t=0;banner('MAP CLEAR! 🚗 Your ride is coming...',3);sfx('horn');return}
      }else if(S.bots.length<aliveCap()&&(S.spawnT-=dt)<=0){const b=makeBot(false);S.bots.push(b);S.spawnT=lerp(2.4,.9,diff);ev('spawn',{x:Math.round(b.x),y:Math.round(b.y)})}
    }else if(S.boss===2){S.phase='clear';S.t=0;S.bots=[];S.bullets=[];return}
  }
  /* ---------- DRIVE LEVELS (side view) ---------- */
  function startDrive(n){
    S.phase='drive';S.t=0;S.bullets=[];S.nades=[];
    S.drive={n,len:n===0?28:34,t:0,y:330,hp:100,obj:[],spawn:1.5,dist:0,gun:0,kills:0,coins:0,shotT:0,crash:0};
    for(const p of S.players)p.seen.tap=p.in.tap;
    ev('drive',{n});
  }
  function driveStep(dt){
    const D=S.drive;D.t+=dt;D.dist+=dt*520;D.crash-=dt;
    const drv=S.players[0].in;D.y=clamp(D.y+drv.my*270*dt,215,455);
    if((D.shotT-=dt)<=0){D.shotT=.22;sfx('engine')}
    D.spawn-=dt;
    if(D.spawn<=0&&D.t<D.len-3){
      D.spawn=lerp(1.15,.6,diff)*(D.n?.8:1);
      const r=Math.random(),type=D.n?(r<.45?'bike':r<.6?'jeep':r<.75?'barrel':r<.88?'coin':'med'):(r<.34?'rock':r<.52?'barrel':r<.66?'bike':r<.92?'coin':'med');
      D.obj.push({id:S.uid++,type,x:1500,y:rnd(225,450),hp:type==='jeep'?3:1,v:type==='bike'?rnd(380,520):type==='jeep'?rnd(350,420):520,cd:rnd(.8,1.8),lane:rnd(-40,40)});
    }
    const hit=(o,dmg)=>{
      o.hp-=dmg;
      if(o.hp>0){ev('spark',{x:Math.round(o.x),y:Math.round(o.y)});return}
      o.gone=true;ev('dboom',{x:Math.round(o.x),y:Math.round(o.y)});sfx('boom');
      if(o.type==='bike'||o.type==='jeep'){D.kills++;S.score+=o.type==='jeep'?250:100;if(Math.random()<.35)ev('say',{k:'kill',who:-2})}
    };
    for(const o of D.obj){
      o.x-=o.v*dt;
      if(o.type==='bike'||o.type==='jeep'){
        o.y=clamp(o.y+Math.sign(D.y+o.lane-o.y)*40*dt,225,450);
        if(o.x<700&&o.x>320){o.x+=(o.v-60)*dt}            // enemies hang around and shoot
        if((o.cd-=dt)<=0&&o.x<900&&o.x>280){o.cd=lerp(2.6,1.3,diff);if(D.n){D.hp-=lerp(1.5,4.5,diff)*(o.type==='jeep'?1.6:1);ev('eshot',{x:Math.round(o.x),y:Math.round(o.y),ty:Math.round(D.y)});sfx('aug')}}
      }
      if(!o.gone&&Math.abs(o.x-215)<(o.type==='jeep'?120:85)&&Math.abs(o.y-D.y)<42){
        if(o.type==='coin'){o.gone=true;D.coins++;S.score+=50;sfx('pick')}
        else if(o.type==='med'){o.gone=true;D.hp=Math.min(100,D.hp+25);sfx('pick')}
        else{const rammed=o.type==='bike'||o.type==='jeep';D.hp-=rammed?(o.type==='jeep'?12:4):o.type==='barrel'?18:15;D.crash=.35;sfx('crash');hit(o,9);if(rammed)ev('banner',{s:'ROADKILL! 🚗💥',d:1})}
      }
    }
    // gunner: every new tap is a shot; an AI partner also helps when playing alone
    for(const p of S.players){
      if(p.in.tap!==p.seen.tap){
        p.seen.tap=p.in.tap;const t={x:p.in.tx,y:p.in.ty};
        ev('tracer',{x:Math.round(t.x),y:Math.round(t.y),who:p.i});sfx(p.i?'aug':'ak');
        const o=D.obj.filter(o=>!o.gone&&o.type!=='coin'&&o.type!=='med'&&Math.hypot(o.x-t.x,o.y-30-t.y)<75).sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y))[0];
        if(o)hit(o,1);
      }
    }
    if(S.players.length===1&&(D.gun-=dt)<=0){
      D.gun=D.n?1.3:2.2;const o=D.obj.filter(o=>!o.gone&&(o.type==='bike'||o.type==='jeep')&&o.x<900&&o.x>240).sort((a,b)=>a.x-b.x)[0];
      if(o){ev('tracer',{x:Math.round(o.x),y:Math.round(o.y-30),who:1});sfx('aug');hit(o,1)}
    }
    D.obj=D.obj.filter(o=>!o.gone&&o.x>-150);
    if(D.hp<=0){D.hp=0;S.phase='over';S.t=0;ev('over');return}
    if(D.t>=D.len){S.phase='arrive';S.t=0;ev('arrive',{n:D.n})}
  }
  function step(dt){
    S.t+=dt;
    if(S.phase==='card'){for(const p of S.players)p.seen={rl:p.in.rl,med:p.in.med,fire:p.in.fire,tap:p.in.tap};if(S.t>3){S.phase='fight';S.t=0;sfx('go')}}
    else if(S.phase==='fight')fight(dt);
    else if(S.phase==='clear'){if(S.t>3.2){if(S.level<2)startDrive(S.level);else{S.phase='win';S.t=0;ev('win')}}}
    else if(S.phase==='drive')driveStep(dt);
    else if(S.phase==='arrive'){if(S.t>2.5){ev('adbreak',{n:S.level});startLevel(S.level+1)}}
  }
  // retry the map you lost on
  function retry(){const i=S.phase==='over'&&S.drive?S.drive.n:S.level;if(S.drive){S.level=i;startDrive(i)}else startLevel(i)}
  return{newGame,step,retry,startLevel,startDrive,setMap,inWall,inBush,los,path,emptyInput,
    hurtBot:(b,d)=>hurtBot(b,d,0,false),
    get S(){return S},set S(v){S=v},get L(){return L},get diff(){return diff}};
})();
