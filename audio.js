'use strict';
const Sound=(()=>{
  const C=window.CONFIG;
  const safe=C.AUDIO_MODE==='safe'||(C.AUDIO_MODE!=='mine'&&Ads.on);
  let AC=null,master,musicGain,noiseBuf,on=true,voiceOn=true;
  const voices={hit:[],hurt:[],kill:[],head:[],death:[]},tracks={};
  let voice=null,last={},music=null,wanted=null,synthTimer=null,loaded=0;
  const listener={x:0,y:0};
  async function load(url){
    const r=await fetch(url);if(!r.ok)throw new Error(url);
    const a=await r.arrayBuffer();return new Promise((ok,no)=>AC.decodeAudioData(a,ok,no));
  }
  function init(){
    if(AC){AC.resume();return}
    const K=window.AudioContext||window.webkitAudioContext;if(!K)return;
    AC=new K();master=AC.createDynamicsCompressor();master.connect(AC.destination);
    musicGain=AC.createGain();musicGain.gain.value=.8;musicGain.connect(master);
    noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    for(const k in window.VOICE_LIST)for(const[f,rude]of window.VOICE_LIST[k])
      if(!(safe&&rude))load('audio/voice/'+f).then(b=>{voices[k].push(b);loaded++}).catch(()=>{});
    if(!safe)for(const n of['drive1','drive2','boss','win'])
      load(`audio/music/${n}.mp3`).then(b=>{tracks[n]=b;loaded++;if(wanted===n){wanted=null;play(n)}}).catch(()=>{});
    AC.resume();
  }
  const PRIO={hit:1,hurt:2,kill:3,head:4,death:5},GAP={hit:7,hurt:5,kill:2,head:0,death:0},MAX={hit:4,hurt:3.5,kill:4.5,head:3,death:7};
  function say(k){
    if(!AC||!on||!voiceOn||music&&music.name!=='boss'||!voices[k].length)return;
    const t=AC.currentTime;
    if(voice&&t<voice.end&&PRIO[k]<=voice.p)return;
    if(t-(last[k]??-99)<GAP[k])return;
    stopVoice();last[k]=t;
    const b=voices[k][Math.random()*voices[k].length|0],s=AC.createBufferSource(),g=AC.createGain(),len=Math.min(b.duration,MAX[k]);
    s.buffer=b;s.connect(g);g.connect(master);
    g.gain.setValueAtTime(.9,t);g.gain.setValueAtTime(.9,t+Math.max(0,len-.35));g.gain.linearRampToValueAtTime(0,t+len);
    s.start(t);s.stop(t+len);voice={s,p:PRIO[k],end:t+len};
  }
  function stopVoice(){if(voice){try{voice.s.stop()}catch(e){}voice=null}}
  function out(vol,pan){const g=AC.createGain();g.gain.value=vol;if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(master)}else g.connect(master);return g}
  function spatial(x,y){if(x==null)return[1,0];const d=Math.hypot(x-listener.x,y-listener.y);return[Math.max(0,1-d/1100),Math.max(-.8,Math.min(.8,(x-listener.x)/600))]}
  function noise(dur,freq,type,vol,x,y,delay=0,dest){
    if(!AC||!on)return;const[a,p]=spatial(x,y);if(a*vol<.005)return;
    const t=AC.currentTime+delay,s=AC.createBufferSource(),f=AC.createBiquadFilter(),e=AC.createGain();
    s.buffer=noiseBuf;f.type=type;f.frequency.value=freq;
    e.gain.setValueAtTime(vol*a,t);e.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(e);e.connect(dest||out(1,p));s.start(t,Math.random()*.4,dur);
  }
  function tone(f1,f2,dur,type,vol,x,y,delay=0,dest){
    if(!AC||!on)return;const[a,p]=spatial(x,y);if(a*vol<.005)return;
    const t=AC.currentTime+delay,o=AC.createOscillator(),e=AC.createGain();o.type=type;
    o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    e.gain.setValueAtTime(vol*a,t);e.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(e);e.connect(dest||out(1,p));o.start(t);o.stop(t+dur+.02);
  }
  const bolt=(x,y,d)=>{noise(.05,2600,'highpass',.25,x,y,d);noise(.06,1900,'bandpass',.3,x,y,d+.18)};
  const FX={
    ak:(x,y)=>{noise(.13,1700,'lowpass',.55,x,y);tone(150,50,.1,'square',.18,x,y)},
    aug:(x,y)=>{noise(.09,2800,'lowpass',.45,x,y);tone(220,80,.07,'square',.13,x,y)},
    m24:(x,y)=>{noise(.5,1100,'lowpass',.8,x,y);tone(110,30,.35,'sawtooth',.35,x,y);bolt(x,y,.5)},
    kar:(x,y)=>{noise(.6,800,'lowpass',.85,x,y);tone(90,28,.4,'sawtooth',.4,x,y);bolt(x,y,.7)},
    rocket:(x,y)=>{noise(.6,700,'bandpass',.8,x,y);tone(300,60,.5,'sawtooth',.25,x,y)},
    boom:(x,y)=>{noise(1.1,500,'lowpass',1.2,x,y);tone(80,22,.8,'sine',.7,x,y)},
    step:(x,y)=>{noise(.07,420,'lowpass',.22,x,y);tone(95,55,.05,'sine',.06,x,y)},
    throw:(x,y)=>noise(.25,900,'bandpass',.35,x,y),
    bounce:(x,y)=>tone(900,600,.05,'triangle',.2,x,y),
    reload:(x,y)=>{noise(.05,2500,'highpass',.3,x,y);noise(.06,1800,'bandpass',.4,x,y,.35)},
    swap:(x,y)=>noise(.08,2000,'bandpass',.25,x,y),
    empty:(x,y)=>tone(1200,900,.03,'square',.1,x,y),
    mark:()=>tone(1400,1000,.06,'triangle',.22),
    head:()=>tone(1900,1500,.14,'triangle',.25),
    wall:(x,y)=>noise(.05,2200,'bandpass',.2,x,y),
    pick:()=>{tone(500,900,.1,'sine',.25);tone(900,1300,.1,'sine',.2,null,null,.08)},
    beep:(x,y)=>tone(1100,1100,.08,'square',.14,x,y),
    horn:()=>{tone(392,392,.35,'square',.14);tone(494,494,.35,'square',.14)},
    crash:(x,y)=>{noise(.4,1200,'lowpass',.8);tone(200,50,.3,'sawtooth',.3)},
    engine:()=>tone(70,90,.22,'sawtooth',.07),
    go:()=>{tone(440,440,.12,'square',.15);tone(880,880,.25,'square',.15,null,null,.15)},
    roar:()=>{tone(110,45,1.2,'sawtooth',.4);noise(1.2,300,'lowpass',.6)},
    win:()=>[523,659,784,1046].forEach((f,i)=>tone(f,f,.25,'triangle',.25,null,null,i*.14))
  };
  // built-in royalty-free beat, used in safe mode or if a song file fails to load
  function synth(){
    let step=0;const bass=[55,55,65,73,55,55,82,73];
    synthTimer=setInterval(()=>{
      if(!on)return;
      if(step%4===0)tone(120,40,.2,'sine',.5,null,null,0,musicGain);
      if(step%4===2)noise(.12,1800,'bandpass',.3,null,null,0,musicGain);
      noise(.03,7000,'highpass',.12,null,null,0,musicGain);
      if(step%2===0){const f=bass[(step/4|0)%8];tone(f*2,f*2,.22,'sawtooth',.09,null,null,0,musicGain)}
      if(step%8===6)tone(440,660,.18,'triangle',.1,null,null,0,musicGain);
      step++;
    },150);
  }
  function play(name){
    if(wanted===name||music&&music.name===name)return;
    stop();if(!AC||!on){wanted=name;return}
    stopVoice();
    if(tracks[name]){const s=AC.createBufferSource();s.buffer=tracks[name];s.loop=name!=='win';musicGain.gain.value=name==='boss'?.4:.8;s.connect(musicGain);s.start();music={name,s}}
    else{music={name};wanted=name;synth()}
  }
  function stop(){
    if(music&&music.s){try{music.s.stop()}catch(e){}}
    clearInterval(synthTimer);synthTimer=null;music=null;wanted=null;
  }
  return{init,say,play,stop,safe,listener,
    fx(k,x,y){if(AC&&on&&FX[k])FX[k](x,y)},
    get on(){return on},set on(v){on=v;if(!v){stop();stopVoice()}},
    get voiceOn(){return voiceOn},set voiceOn(v){voiceOn=v;if(!v)stopVoice()},
    suspend(){AC&&AC.suspend()},resume(){AC&&AC.resume()},
    get info(){return{loaded,music:music&&music.name,state:AC&&AC.state}}};
})();
