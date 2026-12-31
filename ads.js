'use strict';
const Ads=(()=>{
  const C=window.CONFIG, on=/^ca-pub-\d{6,}$/.test(C.ADSENSE_CLIENT);
  if(on){
    const s=document.createElement('script');
    s.async=true;s.crossOrigin='anonymous';
    s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+C.ADSENSE_CLIENT;
    if(C.H5_GAME_ADS&&C.AD_TEST)s.setAttribute('data-adbreak-test','on');
    document.head.appendChild(s);
    window.adsbygoogle=window.adsbygoogle||[];
    if(C.H5_GAME_ADS){
      window.adBreak=window.adConfig=o=>window.adsbygoogle.push(o);
      window.adConfig({preloadAdBreaks:'on',sound:'on'});
    }
  }
  // Banner: only on menu / end screens, never over gameplay (accidental clicks = ban)
  function banner(box){
    if(!on||!C.BANNER_SLOT||!box||box.dataset.done)return;
    box.dataset.done=1;box.classList.add('on');
    const i=document.createElement('ins');i.className='adsbygoogle';i.style.display='block';
    i.dataset.adClient=C.ADSENSE_CLIENT;i.dataset.adSlot=C.BANNER_SLOT;i.dataset.adFormat='auto';i.dataset.fullWidthResponsive='true';
    box.appendChild(i);try{window.adsbygoogle.push({})}catch(e){}
  }
  // Full-screen ad at a natural break. `next` always runs exactly once, ad or no ad.
  function breakThen(name,next,mute,unmute){
    if(!on||!C.H5_GAME_ADS||!window.adBreak)return next();
    let done=false,showing=false;const go=()=>{if(!done){done=true;next()}};
    const t=setTimeout(()=>{if(!showing)go()},1800);
    try{window.adBreak({type:'next',name,
      beforeAd:()=>{showing=true;mute&&mute()},afterAd:()=>{unmute&&unmute()},
      adBreakDone:()=>{clearTimeout(t);go()}})}catch(e){clearTimeout(t);go()}
  }
  return{on,banner,breakThen};
})();
