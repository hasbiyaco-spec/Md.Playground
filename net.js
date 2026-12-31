'use strict';
// 2-player online link over WebRTC (PeerJS free cloud server only introduces the two phones)
const Net=(()=>{
  const LIB='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',PREFIX='mdplayground-v1-';
  let peer=null,conn=null,cb={},timer=null;
  function lib(){
    if(window.Peer)return Promise.resolve();
    return new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('Could not load the online library. Check your internet.'))};document.head.appendChild(s)});
  }
  const why=e=>({'peer-unavailable':'Room code not found. Ask your friend for a new one.','network':'Could not reach the server. Check your internet.','browser-incompatible':'This browser does not support online play. Use Chrome.'}[e.type]||'Connection error: '+(e.type||e.message));
  function wire(c){
    conn=c;
    c.on('open',()=>{clearTimeout(timer);cb.open&&cb.open()});
    c.on('data',d=>cb.data&&cb.data(d));
    c.on('close',()=>{if(conn===c){conn=null;cb.close&&cb.close()}});
    c.on('error',e=>cb.error&&cb.error(why(e)));
  }
  async function host(handlers){
    close();cb=handlers;await lib();
    const code=String(1000+Math.random()*9000|0);
    peer=new window.Peer(PREFIX+code);
    peer.on('open',()=>cb.code&&cb.code(code));
    peer.on('connection',c=>{if(conn){c.on('open',()=>{c.send({t:'full'});setTimeout(()=>c.close(),300)});return}wire(c)});
    peer.on('error',e=>{if(e.type==='unavailable-id')return host(handlers);cb.error&&cb.error(why(e))});
  }
  async function join(code,handlers){
    close();cb=handlers;await lib();
    peer=new window.Peer();
    peer.on('open',()=>wire(peer.connect(PREFIX+code,{reliable:true})));
    peer.on('error',e=>{clearTimeout(timer);cb.error&&cb.error(why(e))});
    timer=setTimeout(()=>cb.error&&cb.error('Could not connect. Try with both players on WiFi (some mobile networks block it).'),15000);
  }
  function close(){clearTimeout(timer);const p=peer;conn=null;peer=null;cb={};p&&p.destroy()}
  return{host,join,close,
    send(d){if(conn&&conn.open){if(conn.dataChannel&&conn.dataChannel.bufferedAmount>200000&&d.t==='s'&&!d.ev.length)return;conn.send(d)}},
    get connected(){return!!(conn&&conn.open)}};
})();
