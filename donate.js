// A small "support us" button. Put your payment link in config.js (donateUrl); while it is empty, visitors see nothing.
(()=>{
  const url=window.CONFIG?.donateUrl||'',preview=!!window.DONATE_PREVIEW;
  if(!url&&!preview)return;
  const box=document.createElement('aside');box.id='donate';
  box.innerHTML='<div id="donateCard" role="dialog" aria-labelledby="donateHead" hidden><button type="button" id="donateShut" aria-label="Close">×</button><h2 id="donateHead">Enjoying E-Library?</h2><p>It is free to use. If it has helped you, drop a token to help keep it running.</p><a id="donateGo" target="_blank" rel="noopener">Give with Paystack</a><a id="donateAlt" target="_blank" rel="noopener" hidden>Show Love</a><p id="donateNote" hidden>Your payment link goes here once you have one.</p></div>';
  document.body.append(box);
  // the button sits in the header so it never covers the library controls
  const signin=document.getElementById('signin')||document.getElementById('account'),tag=document.createElement('button');
  tag.type='button';tag.id='donateBtn';tag.innerHTML='<span aria-hidden="true">♥</span> <span class="d-word">Support us</span>';
  tag.setAttribute('aria-label','Support us');tag.setAttribute('aria-expanded','false');tag.setAttribute('aria-controls','donateCard');
  const right=document.createElement('div');right.className='d-right';
  signin.before(right);right.append(tag,signin);
  const $=id=>box.querySelector('#'+id),card=$('donateCard'),btn=tag;
  const seen=()=>{try{return localStorage.getItem('donateSeen')}catch(e){return null}};
  const show=on=>{card.hidden=!on;btn.setAttribute('aria-expanded',on);if(!on)try{localStorage.setItem('donateSeen','1')}catch(e){}};
  if(/^https:\/\//.test(url))$('donateGo').href=url;else{$('donateGo').setAttribute('aria-disabled','true');$('donateNote').hidden=false}
  const alt=window.CONFIG?.selarUrl||'';
  if(/^https:\/\//.test(alt)){$('donateAlt').href=alt;$('donateAlt').hidden=false}
  btn.onclick=()=>show(card.hidden);$('donateShut').onclick=()=>show(false);
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);btn.focus()}});
  // it offers itself once, after someone has had time to look around
  if(!seen())setTimeout(()=>{if(!seen()&&!document.body.classList.contains('join')&&document.getElementById('reader')?.hidden!==false)show(true)},30000);
})();
