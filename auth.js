// Open Shelf accounts: email and password. A pop-up to sign in, a full page to sign up.
// Email is only used to confirm a new account and to reset a forgotten password.
(()=>{
const $=id=>document.getElementById(id);
const make=html=>{const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild};
const email=id=>`<label>Email<input id="${id}" type="email" autocomplete="email" placeholder="you@example.com" required></label>`;
const secret=(id,auto,hint)=>`<div class="a-pass" id="${id}Box"><label for="${id}">Password${hint?' <small>'+hint+'</small>':''}</label><div><input id="${id}" type="password" autocomplete="${auto}" ${auto==='new-password'?'minlength="8" ':''}required><button type="button" data-show="${id}" aria-pressed="false">Show</button></div></div>`;

const pop=make(`<div id="auth" role="dialog" aria-modal="true" aria-labelledby="authTitle" hidden><div class="a-card">
<button class="a-x" type="button" aria-label="Close">×</button>
<h2 id="authTitle"></h2><p class="a-sub" id="authSub"></p>
<form id="signForm"><div id="emailBox">${email('email')}</div>${secret('password','current-password')}
<p class="a-forgot" id="forgotBox"><button type="button" id="forgot">Forgot password?</button></p>
<p id="signMsg" class="a-msg" role="status"></p><button class="primary" type="submit" id="signGo"></button></form>
<p class="a-alt" id="altNew">New to Open Shelf? <a href="#signup">Create an account</a></p>
<p class="a-alt" id="altBack"><button type="button" id="toSignIn">Back to sign in</button></p></div></div>`);
const page=make(`<section id="joinView" aria-labelledby="joinTitle" hidden>
<div class="j-art"><video id="joinArt" muted loop playsinline preload="none" aria-label="A bright library seen from above and up close, with other readers shown as named pointers, and a book being taken off the shelf and opened"></video><button type="button" id="joinPlay" class="j-play"></button><p>Old questions. New ways to read.</p></div>
<div class="j-side"><div class="j-box"><h1 id="joinTitle">Create your account</h1><p class="a-sub">Keep a shelf of your own: favourites, books to read later and the ones you've finished.</p>
<form id="joinForm"><label>Your name<input id="joinName" autocomplete="name" maxlength="60" required></label>${email('joinEmail')}${secret('joinPass','new-password','At least 8 characters')}
<p id="joinMsg" class="a-msg" role="status"></p><button class="primary" type="submit">Create account</button></form>
<p class="a-alt">Already have an account? <button type="button" id="joinSignIn">Sign in</button></p>
<p class="a-alt"><a href="#library">Keep browsing without an account</a></p></div></div></section>`);
document.body.append(pop);
document.querySelector('main').before(page);

const behind=()=>[...document.body.children].filter(e=>e!==pop&&e.tagName!=='SCRIPT');
let back=null,mode='in';
const MODES={
  in:['Welcome back','Sign in with your email and password.','Sign in'],
  forgot:['Reset your password',"Enter your email and we'll send you a link to choose a new password.",'Send reset link'],
  new:['Choose a new password','Use at least 8 characters.','Save password']};
function set(m){
  mode=m;const[title,sub,go]=MODES[m];$('authTitle').textContent=title;$('authSub').textContent=sub;$('signGo').textContent=go;$('signMsg').textContent='';
  const show=(id,on)=>{const box=$(id);box.hidden=!on;box.querySelectorAll('input').forEach(i=>i.disabled=!on)};
  show('emailBox',m!=='new');show('passwordBox',m!=='forgot');show('forgotBox',m==='in');show('altNew',m==='in');show('altBack',m==='forgot');
  const p=$('password');p.value='';p.autocomplete=m==='new'?'new-password':'current-password';if(m==='new')p.minLength=8;else p.removeAttribute('minlength');
}
function open(m){
  if(pop.hidden){back=document.activeElement;pop.hidden=false;behind().forEach(e=>e.inert=true);document.body.classList.add('asking')}
  set(typeof m==='string'?m:'in');$(mode==='new'?'password':'email').focus();
}
function close(){
  if(pop.hidden)return;pop.hidden=true;behind().forEach(e=>e.inert=false);document.body.classList.remove('asking');back?.focus?.();
}
pop.querySelector('.a-x').onclick=close;
pop.onclick=e=>{if(e.target===pop)close()};
// keys typed here must not turn pages or close the book underneath
addEventListener('keydown',e=>{if(pop.hidden)return;e.stopImmediatePropagation();if(e.key==='Escape')close()},true);
$('joinSignIn').onclick=()=>open('in');
let held=false;
const playLabel=()=>{const off=$('joinArt').paused;$('joinPlay').textContent=off?'▶':'❚❚';$('joinPlay').setAttribute('aria-label',off?'Play the clip':'Pause the clip')};
$('joinArt').onplay=$('joinArt').onpause=playLabel;
$('joinPlay').onclick=()=>{const film=$('joinArt');held=!film.paused;held?film.pause():film.play().catch(()=>{})};
$('forgot').onclick=()=>{open('forgot')};
$('toSignIn').onclick=()=>open('in');
for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>{const i=$(b.dataset.show),on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'Hide':'Show';b.setAttribute('aria-pressed',on)};

const here=()=>location.origin+location.pathname;
const plainly=error=>/invalid login/i.test(error.message)?"That email and password don't match.":
  /not confirmed/i.test(error.message)?'Confirm your email first: open the link we sent you.':
  /rate limit/i.test(error.message)?'Too many tries just now. Wait a while and try again.':error.message;
async function send(form,msg,work){
  const button=form.querySelector('[type=submit]');
  if(typeof sb==='undefined'||!sb){msg.textContent=window.CONFIG?'The library is not connected yet.':'Accounts work on your live website, not in this preview.';return}
  button.disabled=true;msg.textContent='One moment…';
  try{await work()}catch(e){msg.textContent=e&&e.message?plainly(e):'Something went wrong. Check your connection and try again.'}
  button.disabled=false;
}
const check=r=>{if(r.error)throw r.error;return r.data};
$('signForm').onsubmit=e=>{
  e.preventDefault();const address=$('email').value.trim(),password=$('password').value,msg=$('signMsg');
  send(e.target,msg,async()=>{
    if(mode==='forgot'){check(await sb.auth.resetPasswordForEmail(address,{redirectTo:here()}));msg.textContent='If that email has an account, a reset link is on its way.'}
    else if(mode==='new'){check(await sb.auth.updateUser({password}));$('password').value='';msg.textContent='';close();location.hash='shelfme'}
    else{check(await sb.auth.signInWithPassword({email:address,password}));$('password').value='';msg.textContent='';close()}
  });
};
$('joinForm').onsubmit=e=>{
  e.preventDefault();const msg=$('joinMsg');
  send(e.target,msg,async()=>{
    const data=check(await sb.auth.signUp({email:$('joinEmail').value.trim(),password:$('joinPass').value,options:{emailRedirectTo:here(),data:{name:$('joinName').value.trim()}}}));
    $('joinPass').value='';
    if(data.session){msg.textContent='';location.hash='shelfme'}
    else msg.textContent='Check your email and open the link to confirm your account. After that, sign in with your password. Already registered? Just sign in.';
  });
};
// signing in closes the pop-up, except while a new password is being chosen
const signedIn=()=>{if(mode!=='new')close()};
// an old or used email link comes back with an error in the address
if(/error_description=/.test(location.hash)){
  history.replaceState(null,'',location.pathname+'#library');
  queueMicrotask(()=>{open('forgot');$('signMsg').textContent='That email link has expired or was already used. Ask for a new one.'});
}

function route(){
  // old links to #signin open the pop-up over the library
  if(location.hash==='#signin'){history.replaceState(null,'','#library');dispatchEvent(new HashChangeEvent('hashchange'));open();return}
  const join=location.hash==='#signup';
  if(join){close();window.Reader?.close()}
  const film=$('joinArt');
  if(join&&!film.src){
    // the clip is only fetched on this page; people who turn motion off or save data get a still until they press play
    film.muted=true;film.poster=window.JOIN_POSTER||'join-poster.jpg';film.src=window.JOIN_CLIP||'join.mp4';
    held=matchMedia('(prefers-reduced-motion: reduce)').matches||!!navigator.connection?.saveData;
  }
  if(join&&!held)film.play().catch(()=>playLabel());else if(!join)film.pause();
  page.hidden=!join;document.body.classList.toggle('join',join);
  playLabel();
  if(join)scrollTo(0,0);
}
addEventListener('hashchange',route);
// run once the page's own router has had its turn
queueMicrotask(route);
window.Auth={open,close,signedIn,newPassword:()=>open('new')};
})();
