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
  const words=q.split(/\s+/).filter(w=>w&&w!=='by');
  const list=books.filter(b=>(!c||b.category===c)&&(!lg||b.language===lg)&&words.every(w=>(Finder.mode==='author'?String(b.author):b.title+' '+b.author).toLowerCase().includes(w)));
  if($('sort').value==='az')list.sort((a,b)=>a.title.localeCompare(b.title));
  $('more').hidden=list.length<=limit;
  // category buttons only appear once someone is searching or filtering
  $('chips').hidden=!q&&!c&&!lg;
  $('chips').replaceChildren(...cats.map(x=>{const t=el('button','',x);t.setAttribute('aria-pressed',x===c);t.onclick=()=>{$('cat').value=x===c?'':x;limit=24;render()};return t}));
  $('status').textContent=!loaded?'Loading your books…':!books.length?(isAdmin?'Your shelf is empty. Open Upload to add your first book.':''):!list.length&&(c||lg||!q)?'No books match that search.':'';
  searchEverywhere(c||lg?'':q);
  showComics(!q&&!c&&!lg);
  $('shelf').replaceChildren(...list.slice(0,limit).map(makeCard));
  // the books stay on the library shelves until someone searches or filters
  $('shelf').classList.toggle('idle',!q&&!c&&!lg&&$('sort').value==='new');
}
// the comics shelf: your own uploads marked Comics first, then the free series
let allComics=false;
function showComics(on){
  const list=[...books.filter(b=>/^comics?$/i.test(b.category||'')),...(window.COMICS||[])];
  $('comics').hidden=!on||!list.length;
  if($('comics').hidden)return;
  $('comicShelf').replaceChildren(...list.slice(0,allComics?list.length:6).map(makeCard));
  $('moreComics').textContent=allComics?'Show fewer comics':'Show all comics';
  $('moreComics').onclick=()=>{allComics=!allComics;render()};
}
// while someone is searching, also show what the rest of the library has
function searchEverywhere(q){
  const box=$('found');
  if(!q){box.replaceChildren();return}
  const local=window.hall&&window.hall.books?window.hall.books().filter(b=>!books.some(x=>x.id===b.id)):[];
  Finder.find('page',q,local,r=>{
    if($('q').value.trim().toLowerCase()!==q)return;
    const parts=r.groups.flatMap(g=>{const s=el('div','shelf');s.append(...g.books.map(b=>outsideCard(b)));return[el('h3','group',g.title),s]});
    const msg=r.short?(parts.length?'':'Keep typing…'):!r.done?'Searching more books…':r.failed?'Some of the search is not available right now.':parts.length||$('shelf').childElementCount?'':'No books match that search. You can ask for it on the Request page.';
    if(msg)parts.push(el('p','note',msg));
    box.replaceChildren(...parts);
  });
}
// books that are not uploaded here (Gutenberg, textbooks, Open Library) keep their details with the saved entry
const keyOf=b=>String(b.id).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,100);
const outside=b=>!books.some(x=>x.id===b.id);
const details=b=>JSON.parse(JSON.stringify({id:b.id,title:b.title,author:b.author,pg:b.pg,ox:b.ox,ol:b.ol,sample:b.sample,ia:b.ia,comic:b.comic,official:b.official,url:b.url,pages:b.pages,img:b.img,cover:b.cover,year:b.year,access:b.access,license:b.license,language:b.language}));
const shelved=()=>[...books,...Object.values(saved).map(s=>s.info).filter(i=>i&&outside(i))];
function outsideCard(b){
  const card=el('div','book'),a=el('a'),cov=el('div','cover',b.title);
  a.href='#shelfme';a.onclick=e=>{e.preventDefault();b.official||b.comic&&a.closest('#found')?toShelf(b):Reader.open(b)};
  const art=coverArt(b);
  if(art){const i=el('img');i.alt='';i.onload=()=>{cov.classList.add('img');cov.replaceChildren(i)};i.src=art}
  a.append(cov,el('h3','',b.title),el('p','',b.author||'Unknown author'),el('p','',b.official?'Official site':b.comic?'Comic':b.ox?'Textbook':b.ia&&!b.ol?'Internet Archive':b.ol?(b.access==='public'||!b.access?'Open Library':b.access==='borrowable'?'Borrow only':'Not free to read'):'Project Gutenberg'));
  card.append(a,mark(b,'liked','♡ Favourite','♥ Favourite','heart'));
  return card;
}
function makeCard(b){
    if(outside(b))return outsideCard(b);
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
  const id=keyOf(b),has=!!saved[id]?.[k],x=el('button',cls||'',has?on:off);x.setAttribute('aria-pressed',has);
  x.onclick=async()=>{
    if(!me){Auth.open();return}
    x.disabled=true;
    const next={liked:false,later:false,done:false,...saved[id],[k]:!has};
    if(outside(b))next.info=details(b);
    try{
      const out=outside(b),table=out?'saved_books':'shelf',column=out?'key':'book_id';
      if(next.liked||next.later||next.done){check(await sb.from(table).upsert({user_id:me,[column]:id,liked:next.liked,later:next.later,done:next.done,...(out&&{info:next.info})}));saved[id]=next}
      else{check(await sb.from(table).delete().eq('user_id',me).eq(column,id));delete saved[id]}
      shelfError='';refresh()}
    catch(e){x.disabled=false;x.textContent='Could not save'}
  };
  return x;
}
function showMine(){
  for(const t of $('tabs').children)t.setAttribute('aria-pressed',t.dataset.k===tab);
  const list=shelved().filter(b=>saved[keyOf(b)]?.[tab]),none=!shelved().some(b=>{const s=saved[keyOf(b)];return s?.liked||s?.later||s?.done});
  const how={liked:'Open a book and choose Add to shelf.',later:'Open a book and choose Read later.',done:'Open a book and mark it finished.'}[tab];
  $('mineMsg').textContent=shelfError||(!loaded?'Loading…':'');
  $('mine').replaceChildren(...list.map(makeCard));
  // say what an empty shelf is, and what to do about it
  let box=$('mineEmpty');if(!box){box=el('div','empty');box.id='mineEmpty';$('mine').before(box)}
  box.hidden=!!(shelfError||!loaded||(me&&list.length));
  if(box.hidden)return;
  const act=el(me?'a':'button','btn primary',me?'Browse the library':'Sign in');
  if(me)act.href='#library';else{act.type='button';act.onclick=()=>Auth.open()}
  box.replaceChildren(el('h2','',!me?'Sign in to keep your own shelf':none?"You don't have any books on your shelf yet":'Nothing in this list yet'),
    el('p','',!me?'Save favourites, mark books to read later and track what you have finished.':how),act);
}
function refresh(){render();route();dispatchEvent(new Event('shelfchange'))}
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
function route(){
  const h=location.hash.slice(1),read=false,bk=h.startsWith('book-'),up=h==='upload',au=h==='authors',req=h==='request',mine=h==='shelfme',sign=h==='signup';
  $('mineView').hidden=!mine;
  $('libView').hidden=read||up||bk||au||req||mine||sign;$('upView').hidden=!up;$('bookView').hidden=!bk;$('auView').hidden=!au;$('reqView').hidden=!req;
  document.body.classList.toggle('reading',read);
  for(const [id,on] of [['navLib',!up&&!read&&!au&&!req&&!mine&&!sign],['navMine',mine],['navAu',au],['navReq',req],['navUp',up]])$(id).toggleAttribute('aria-current',on);
  $('hero').hidden=read||up||bk||au||req||mine||sign;
  if(h.startsWith('read-')){const b=books.find(x=>x.id===h.slice(5));if(b&&window.Reader&&Reader.current!==b.id)Reader.open(b,{onClose:()=>{if(location.hash.startsWith('#read-'))location.hash='library'}})}
  if(bk)showBook(books.find(x=>x.id===h.slice(5)));
  if(au)showAuthors();
  if(mine)showMine();
  if(up&&loaded&&!isAdmin)$('msg').textContent='Only the library owner can upload.';
}
addEventListener('hashchange',route);
$('navUp').onclick=()=>startEdit(null);
$('q').oninput=$('cat').onchange=$('lang').onchange=$('sort').onchange=()=>{limit=24;render()};
$('q').before(Finder.toggle());
// comics are fetched from the shelf, the same as walking up to one
function toShelf(b){if(!window.hall||!window.hall.add)return Reader.open(b);$('hall').scrollIntoView({behavior:'smooth'});window.hall.add(b)}
$('q').onkeydown=e=>{if(e.key==='Enter')$('found').querySelector('.book a')?.click()};
Finder.onMode(()=>{$('q').placeholder=$('find').placeholder=Finder.hint();limit=24;render()});
$('q').placeholder=$('find').placeholder=Finder.hint();
$('more').onclick=()=>{limit+=24;render()};
$('account').onclick=()=>{if(me)sb.auth.signOut();else Auth.open()};
async function load(){
  try{books=check(await sb.from('books').select('*').order('created_at',{ascending:false})).filter(b=>!(window.CONFIG.hidden||[]).includes(b.id));loaded=true;refresh()}
  catch(e){loaded=true;render();$('status').textContent='The library could not load. Refresh to try again.'}
}
async function loadUser(session){
  me=session?.user?.id||null;isAdmin=false;saved={};requests=[];shelfError='';
  $('account').textContent=me?'Sign out':'Sign in';
  if(me){
    const [admin,shelf,others]=await Promise.all([sb.rpc('is_admin'),sb.from('shelf').select('*'),sb.from('saved_books').select('*')]);
    isAdmin=admin.data===true;
    if(shelf.error)shelfError='Your shelf could not load. Refresh the page.';
    else saved=Object.fromEntries([...shelf.data.map(x=>[x.book_id,x]),...(others.data||[]).filter(x=>x.info).map(x=>[x.key,x])]);
    if(isAdmin){const m=await sb.from('messages').select('*').order('created_at',{ascending:false});requests=m.data||[]}
    Auth.signedIn();if(location.hash==='#signup')location.hash='shelfme';
  }
  $('navUp').hidden=!isAdmin;showInbox();refresh();
}
route();
showComics(true);
if(!sb){loaded=true;render();$('status').textContent='Add your Supabase details to config.js to open the library.'}
else{
  load();
  sb.auth.onAuthStateChange((event,session)=>setTimeout(()=>{if(event==='PASSWORD_RECOVERY')Auth.newPassword();if(event!=='TOKEN_REFRESHED')loadUser(session)},0));
}
