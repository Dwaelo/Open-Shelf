const $=id=>document.getElementById(id);
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const cfg=window.CONFIG||{};
const ready=cfg.url&&!cfg.url.includes('YOUR-');
const sb=ready?supabase.createClient(cfg.url,cfg.anonKey):null;
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const fileUrl=(bucket,path,opts)=>sb.storage.from(bucket).getPublicUrl(path,opts).data.publicUrl;
const check=r=>{if(r.error)throw r.error;return r.data};
let isAdmin=false,book=null,limit=24,requests=[],me=null,saved={},tab="liked",shelfError="",books=[],loaded=false,editing=null,reading=null,pdf=null,pageNo=1,zoom=1,token=0,busy=false,armed=null;
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};

function render(){
  const cats=[...new Set(books.map(b=>b.category).filter(Boolean))].sort(),sel=$('cat').value;
  $('cat').replaceChildren(new Option('All categories',''),...cats.map(c=>new Option(c,c)));
  $('cat').value=cats.includes(sel)?sel:'';
  $('cats').replaceChildren(...cats.map(c=>new Option(c,c)));
  const langs=[...new Set(books.map(b=>b.language).filter(Boolean))].sort(),ls=$('lang').value;
  $('lang').replaceChildren(new Option('All languages',''),...langs.map(x=>new Option(x,x)));
  $('lang').value=langs.includes(ls)?ls:'';
  const q=$('q').value.trim().toLowerCase(),c=$('cat').value,lg=$('lang').value;
  const list=books.filter(b=>(!c||b.category===c)&&(!lg||b.language===lg)&&(b.title+' '+b.author).toLowerCase().includes(q));
  if($('sort').value==='az')list.sort((a,b)=>a.title.localeCompare(b.title));
  $('more').hidden=list.length<=limit;
  $('chips').replaceChildren(...cats.map(x=>{const t=el('button','',x);t.setAttribute('aria-pressed',x===c);t.onclick=()=>{$('cat').value=x===c?'':x;limit=24;render()};return t}));
  $('status').textContent=!loaded?'Loading your books…':!books.length?(isAdmin?'Your shelf is empty. Open Upload to add your first book.':'No books here yet.'):!list.length?'No books match that search.':'';
  $('shelf').replaceChildren(...list.slice(0,limit).map(makeCard));
}
function makeCard(b){
    const card=el('div','book'),a=el('a'),cov=el('div','cover');
    a.href='#book-'+b.id;
    if(b.cover_path){cov.classList.add('img');const i=el('img');i.src=fileUrl('covers',b.cover_path);i.alt='';i.loading='lazy';cov.append(i)}else cov.textContent=b.title;
    a.append(cov,el('h3','',b.title),el('p','',b.author||'Unknown author'),el('p','',[b.category,String(b.kind||'').toUpperCase()].filter(Boolean).join(' · ')));
    card.append(a,mark(b,'liked','♡ Favourite','♥ Favourite','heart'));
    if(isAdmin){
      const row=el('div','row'),ed=el('button','','Edit'),del=el('button','danger',armed===b.id?'Tap to delete':'Delete');
      ed.onclick=()=>{startEdit(b);location.hash='upload'};
      del.onclick=()=>{if(armed!==b.id){armed=b.id;render();return}armed=null;remove(b)};
      row.append(ed,del);card.append(row);
    }
    return card;
}
function mark(b,k,off,on,cls){
  const has=!!saved[b.id]?.[k],x=el('button',cls||'',has?on:off);x.setAttribute('aria-pressed',has);
  x.onclick=async()=>{
    if(!me){location.hash='signin';return}
    x.disabled=true;
    const next={liked:false,later:false,done:false,...saved[b.id],[k]:!has};
    try{
      if(next.liked||next.later||next.done){check(await sb.from('shelf').upsert({user_id:me,book_id:b.id,liked:next.liked,later:next.later,done:next.done}));saved[b.id]=next}
      else{check(await sb.from('shelf').delete().eq('user_id',me).eq('book_id',b.id));delete saved[b.id]}
      shelfError='';refresh()}
    catch(e){x.disabled=false;x.textContent='Could not save'}
  };
  return x;
}
function showMine(){
  for(const t of $('tabs').children)t.setAttribute('aria-pressed',t.dataset.k===tab);
  const list=books.filter(b=>saved[b.id]?.[tab]);
  $('mineMsg').textContent=shelfError||(!loaded?'Loading…':!me?'Sign in to keep your own shelf.':list.length?'':{liked:'Tap the heart on any book to keep it here.',later:'Open a book and choose Read later.',done:'Open a book and mark it finished.'}[tab]);
  $('mine').replaceChildren(...list.map(makeCard));
}
function refresh(){render();route()}
for(const t of $('tabs').children)t.onclick=()=>{tab=t.dataset.k;showMine()};
async function remove(b){
  try{check(await sb.from('books').delete().eq('id',b.id))}catch(e){$('status').textContent='Could not delete that book. Try again.';return}
  await sb.storage.from('books').remove([b.file_path]);
  if(b.cover_path)await sb.storage.from('covers').remove([b.cover_path]);
  await load();
}
function startEdit(b){
  editing=b;
  $('formTitle').textContent=b?'Edit book':'Add a book';$('save').textContent=b?'Save changes':'Upload book';
  $('fileLabel').hidden=!!b;$('coverLabel').hidden=!!b;
  $('form').reset();$('msg').textContent='';
  if(b){$('title').value=b.title;$('author').value=b.author||'';$('category').value=b.category||'';$('desc').value=b.description||'';$('language').value=b.language||'';$('rights').checked=true}
}
$('file').onchange=()=>{const f=$('file').files[0];if(f&&!$('title').value)$('title').value=f.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ')};
$('form').onsubmit=async ev=>{
  ev.preventDefault();if(busy)return;
  const say=t=>$('msg').textContent=t,title=$('title').value.trim(),file=$('file').files[0],cov=$('cover').files[0];
  if(!isAdmin)return say('Only the library owner can upload.');
  if(!editing&&!file)return say('Choose a book file.');
  if(!title)return say('Add a title.');
  if(!$('rights').checked)return say('Tick the box to confirm you can share this book.');
  const meta={title,author:$('author').value.trim(),category:$('category').value.trim(),description:$('desc').value.trim(),language:$('language').value.trim()};
  let kind,type;
  if(!editing){
    kind=(file.name.split('.').pop()||'').toLowerCase();
    type={epub:'application/epub+zip',pdf:'application/pdf',txt:'text/plain',md:'text/markdown'}[kind];
    if(!type)return say('Only EPUB, PDF, TXT and Markdown files work here.');
    if(file.size>50*1024*1024)return say('That file is over 50 MB.');
  }
  busy=true;$('save').disabled=true;const up=[];
  try{
    if(editing)check(await sb.from('books').update(meta).eq('id',editing.id));
    else{
      const id=crypto.randomUUID(),path=id+'.'+kind;
      say('Uploading book…');check(await sb.storage.from('books').upload(path,file,{contentType:type}));up.push(['books',path]);
      let cover_path=null;
      if(cov){say('Uploading cover…');cover_path=id+'.'+cov.type.split('/')[1];check(await sb.storage.from('covers').upload(cover_path,cov));up.push(['covers',cover_path])}
      check(await sb.from('books').insert({...meta,id,kind,file_path:path,cover_path}));
    }
    await load();startEdit(null);location.hash='library';
  }catch(e){
    for(const [bk,path] of up)await sb.storage.from(bk).remove([path]);
    say('Upload failed: '+((e&&e.message)||'please try again'));
  }finally{busy=false;$('save').disabled=false}
};
function showBook(b){
  const v=$('bookView');
  if(!b){v.replaceChildren(el('p','note',loaded?'That book is no longer on the shelf.':'Loading…'));return}
  const box=el('div','detail'),cov=el('div','cover'),info=el('div'),acts=el('div','acts');
  if(b.cover_path){cov.classList.add('img');const i=el('img');i.src=fileUrl('covers',b.cover_path);i.alt='Cover of '+b.title;cov.append(i)}else cov.textContent=b.title;
  const read=el('a','btn primary','Read now');read.href='#read-'+b.id;acts.append(read,mark(b,'liked','♡ Favourite','♥ Favourite'),mark(b,'later','+ Read later','✓ Read later'),mark(b,'done','Mark finished','✓ Finished'));
  const msg=el('p','note');msg.setAttribute('role','status');
  const dl=el('a','btn','Download'),name=(b.title.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,80)||'book')+'.'+b.kind;
  dl.href=fileUrl('books',b.file_path,{download:name});dl.style.color='inherit';acts.append(dl);
  info.append(el('h1','',b.title),el('p','',b.author||'Unknown author'),el('p','note',[b.category,b.language,String(b.kind||'').toUpperCase()].filter(Boolean).join(' · ')),acts,msg,el('p','',b.description||''));
  box.append(cov,info);
  const back=el('a','','← Library');back.href='#library';back.style.cssText='display:inline-block;margin-top:16px;color:var(--accent)';
  v.replaceChildren(back,box);
}
function showAuthors(){
  const n=new Map();for(const b of books)if(b.author)n.set(b.author,(n.get(b.author)||0)+1);
  $('auMsg').textContent=!loaded?'Loading…':n.size?'':'Authors appear here once books are added.';
  $('authorsList').replaceChildren(...[...n].sort((a,b)=>a[0].localeCompare(b[0])).map(([name,c])=>{
    const li=el('li'),x=el('button','',name+' ('+c+')');x.onclick=()=>{$('q').value=name;$('cat').value=$('lang').value='';limit=24;render();location.hash='library'};li.append(x);return li}));
}
function showInbox(){
  $('inbox').hidden=!isAdmin;
  $('messages').replaceChildren(...(requests.length?requests.map(m=>{
    const d=el('div');d.style.cssText='border-top:1px solid var(--line);padding:12px 0;overflow-wrap:anywhere';
    d.append(el('strong','',({request:'Request',copyright:'Copyright',problem:'Broken book'}[m.type]||'Message')+': '+String(m.title||'')),el('p','note',String(m.text||'')));return d
  }):[el('p','note','No messages.')]));
}
$('reqForm').onsubmit=async e=>{
  e.preventDefault();const say=t=>$('reqMsg').textContent=t,title=$('reqTitle').value.trim();
  if(!title)return say('Add the book title.');
  if(!sb)return say('The library is not connected yet.');
  $('reqSend').disabled=true;
  try{check(await sb.from('messages').insert({type:$('reqType').value,title,text:$('reqText').value.trim()}));$('reqForm').reset();say('Sent. Thank you.')}
  catch(x){say('Your message was not sent. Try again.')}
  $('reqSend').disabled=false;
};
function closeBook(){token++;reading=null;pdf=null;if(book){book.destroy();book=null}$('epub').replaceChildren()}
async function openBook(b){
  closeBook();const t=token;reading=b.id;zoom=1;
  $('rTitle').textContent=b.title;$('rMsg').textContent='Opening…';$('page').hidden=$('text').hidden=$('epub').hidden=$('pdfCtl').hidden=true;
  try{
    const url=fileUrl('books',b.file_path);
    if(b.kind==='pdf'){
      const doc=await pdfjsLib.getDocument({url,isEvalSupported:false}).promise;
      if(t!==token)return;pdf=doc;pageNo=Math.min(Number(store.get('page-'+b.id))||1,pdf.numPages);
      $('pdfCtl').hidden=$('page').hidden=false;await draw();
    }else{
      const res=await fetch(url);if(!res.ok)throw 0;
      if(b.kind==='epub'){
        const data=await res.arrayBuffer();if(t!==token)return;
        $('epub').hidden=$('pdfCtl').hidden=false;$('count').textContent='';$('prev').disabled=$('next').disabled=false;
        book=ePub(data);const view=book.renderTo('epub',{width:'100%',height:'100%'});
        view.on('relocated',loc=>store.set('cfi-'+b.id,loc.start.cfi));
        await view.display(store.get('cfi-'+b.id)||undefined);
      }else{
        const txt=await res.text();if(t!==token)return;
        $('text').textContent=txt;$('text').hidden=false;$('text').style.fontSize='';
        scrollTo(0,(Number(store.get('pos-'+b.id))||0)*document.body.scrollHeight);
      }
    }
    $('rMsg').textContent='';
  }catch(e){if(t===token)$('rMsg').textContent='This book could not be opened. Go back and try again.'}
}
let task=null;
async function draw(){
  if(!pdf)return;const doc=pdf,n=pageNo,p=await doc.getPage(n);if(doc!==pdf||n!==pageNo)return;
  const cv=$('page'),base=p.getViewport({scale:1}),w=Math.min($('readView').clientWidth,800)*zoom,scale=w/base.width,r=Math.min(devicePixelRatio||1,2),v=p.getViewport({scale:scale*r});
  if(task){task.cancel();await task.promise.catch(()=>{})}
  if(doc!==pdf||n!==pageNo)return;
  cv.width=v.width;cv.height=v.height;cv.style.width=w+'px';cv.style.maxWidth=zoom>1?'none':'100%';
  task=p.render({canvasContext:cv.getContext('2d'),viewport:v});task.promise.catch(()=>{});
  $('count').textContent=n+' / '+doc.numPages;$('prev').disabled=n<=1;$('next').disabled=n>=doc.numPages;store.set('page-'+reading,n);
}
const turn=d=>{if(book){d<0?book.rendition.prev():book.rendition.next();return}if(!pdf)return;const n=pageNo+d;if(n<1||n>pdf.numPages)return;pageNo=n;draw()};
$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
const size=d=>{zoom=Math.min(2,Math.max(.7,zoom+d));if(book)book.rendition.themes.fontSize(Math.round(zoom*100)+'%');else if(pdf)draw();else $('text').style.fontSize=zoom+'rem'};
$('smaller').onclick=()=>size(-.15);$('bigger').onclick=()=>size(.15);
addEventListener('keydown',e=>{if(!$('readView').hidden){if(e.key==='ArrowLeft')turn(-1);if(e.key==='ArrowRight')turn(1)}});
addEventListener('scroll',()=>{if(!$('readView').hidden&&!$('text').hidden&&reading)store.set('pos-'+reading,scrollY/document.body.scrollHeight)},{passive:true});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(draw,200)});

function route(){
  const h=location.hash.slice(1),read=h.startsWith('read-'),bk=h.startsWith('book-'),up=h==='upload',au=h==='authors',req=h==='request',mine=h==='shelfme',sign=h==='signin';
  $('signView').hidden=!sign;
  $('mineView').hidden=!mine;
  $('libView').hidden=read||up||bk||au||req||mine||sign;$('upView').hidden=!up;$('readView').hidden=!read;$('bookView').hidden=!bk;$('auView').hidden=!au;$('reqView').hidden=!req;
  document.body.classList.toggle('reading',read);
  for(const [id,on] of [['navLib',!up&&!read&&!au&&!req&&!mine&&!sign],['navMine',mine],['navAu',au],['navReq',req],['navUp',up]])$(id).toggleAttribute('aria-current',on);
  $('hero').hidden=read||up||bk||au||req||mine||sign;
  if(read){const id=h.slice(5),b=books.find(x=>x.id===id);if(b){if(reading!==id)openBook(b)}else{$('rTitle').textContent='';$('rMsg').textContent=loaded?'That book is no longer on the shelf.':'Loading…'}}
  else closeBook();
  if(bk)showBook(books.find(x=>x.id===h.slice(5)));
  if(au)showAuthors();
  if(mine)showMine();
  if(up&&loaded&&!isAdmin)$('msg').textContent='Only the library owner can upload.';
}
addEventListener('hashchange',route);
$('navUp').onclick=()=>startEdit(null);
$('q').oninput=$('cat').onchange=$('lang').onchange=$('sort').onchange=()=>{limit=24;render()};
$('more').onclick=()=>{limit+=24;render()};
$('account').onclick=()=>{if(me)sb.auth.signOut();else location.hash='signin'};
$('signForm').onsubmit=async e=>{
  e.preventDefault();if(!sb)return $('signMsg').textContent='The library is not connected yet.';
  const {error}=await sb.auth.signInWithOtp({email:$('email').value.trim(),options:{emailRedirectTo:location.origin+location.pathname}});
  $('signMsg').textContent=error?'Could not send the link: '+error.message:'Check your email for the sign-in link.';
};
async function load(){
  try{books=check(await sb.from('books').select('*').order('created_at',{ascending:false}));loaded=true;refresh()}
  catch(e){loaded=true;render();$('status').textContent='The library could not load. Refresh to try again.'}
}
async function loadUser(session){
  me=session?.user?.id||null;isAdmin=false;saved={};requests=[];shelfError='';
  $('account').textContent=me?'Sign out':'Sign in';
  if(me){
    const [admin,shelf]=await Promise.all([sb.rpc('is_admin'),sb.from('shelf').select('*')]);
    isAdmin=admin.data===true;
    if(shelf.error)shelfError='Your shelf could not load. Refresh the page.';
    else saved=Object.fromEntries(shelf.data.map(x=>[x.book_id,x]));
    if(isAdmin){const m=await sb.from('messages').select('*').order('created_at',{ascending:false});requests=m.data||[]}
    if(location.hash==='#signin')location.hash='shelfme';
  }
  $('navUp').hidden=!isAdmin;showInbox();refresh();
}
route();
if(!sb){loaded=true;render();$('status').textContent='Add your Supabase details to config.js to open the library.'}
else{
  load();
  sb.auth.onAuthStateChange((event,session)=>setTimeout(()=>{if(event!=='TOKEN_REFRESHED')loadUser(session)},0));
}
