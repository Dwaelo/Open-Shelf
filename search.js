// One search for the whole library: titles, authors, or both together.
(()=>{
const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const wordsOf=q=>{const w=plain(q).split(' ').filter(Boolean),rest=w.filter(x=>x!=='by');return rest.length?rest:w};
const has=(text,word)=>(' '+text).includes(' '+word);
const lastName=a=>plain(a).split(' ').pop();
// where a book's cover picture lives, whichever library it comes from
window.coverArt=b=>b.img||(b.pg?'https://gutenberg.pglaf.org/cache/epub/'+Number(b.pg)+'/pg'+Number(b.pg)+'.cover.medium.jpg':b.ia?'https://archive.org/services/img/'+encodeURIComponent(b.ia):b.cover?'https://covers.openlibrary.org/b/id/'+encodeURIComponent(b.cover)+'-M.jpg':'');
let mode='book';try{mode=localStorage.getItem('findBy')==='author'?'author':'book'}catch(e){}
const listeners=new Set(),cache=new Map(),last={};

const fromPG=g=>({id:'pg-'+g.id,pg:g.id,title:g.title,author:g.author,language:g.language});
const fromOL=d=>({ia:d.ebook_access==='public'?d.ia?.[0]:undefined,ol:d.key.replace('/works/',''),id:'ol-'+d.key.replace('/works/',''),title:d.title,author:(d.author_name||[])[0]||'Unknown author',year:d.first_publish_year,cover:d.cover_i,access:d.ebook_access});
const getJSON=url=>fetch(url).then(r=>{if(!r.ok)throw 0;return r.json()});
const OL='https://openlibrary.org/search.json?fields=key,title,author_name,first_publish_year,cover_i,ebook_access,ia&';
async function openLibrary(q,words){
  if(!window.GUTENBERG)return(window.OL_SAMPLES||[]).map(g=>({...g,id:'ol-'+g.ol}));
  const ask=(key,text,limit)=>getJSON(OL+key+'='+encodeURIComponent(text)+'&limit='+limit).then(d=>(d.docs||[]).filter(x=>x.title&&x.key).map(fromOL));
  const [any,by]=await Promise.all([ask('q',words.join(' '),12),ask('author',words.join(' '),20)]);
  let found=[...by,...any];
  // one misspelt word should not hide a book: try again leaving a word out
  for(let i=words.length-2;!found.length&&words.length>2&&i>=0&&i>words.length-5;i--)found=await ask('q',words.filter((w,k)=>k!==i).join(' '),8);
  return found;
}
async function gutenberg(words){
  if(!window.GUTENBERG)return[];
  const d=await getJSON(window.GUTENBERG+'?find='+encodeURIComponent(words.join(' ').slice(0,80)));
  return[...d.titles,...d.authors].map(fromPG);
}
async function textbooks(){
  const list=window.textbooks?await window.textbooks():[];
  return list.map(b=>({id:'ox-'+b.slug,ox:b.slug,title:b.title,author:'OpenStax',license:b.license,img:b.cover}));
}

// Internet Archive: only library scans old enough to be out of copyright
const cleanName=c=>{const p=String(Array.isArray(c)?c[0]:c||'').split(',').map(s=>s.trim()).filter(s=>s&&!/\d/.test(s));return p.length>1?p[1]+' '+p[0]:p[0]||'Unknown author'};
async function archive(words){
  if(!window.GUTENBERG)return window.IA_SAMPLES||[];
  const q=words.map(w=>'(title:'+w+' OR creator:'+w+')').join(' AND ')+' AND mediatype:texts AND year:[1500 TO '+(new Date().getFullYear()-96)+'] AND collection:(americana OR toronto OR library_of_congress) AND -access-restricted-item:true';
  const d=await getJSON('https://archive.org/advancedsearch.php?output=json&rows=15&fl[]=identifier&fl[]=title&fl[]=creator&sort[]=downloads+desc&q='+encodeURIComponent(q));
  return d.response.docs.filter(x=>x.title).map(x=>({id:'ia-'+x.identifier,ia:x.identifier,title:String(Array.isArray(x.title)?x.title[0]:x.title).slice(0,140),author:cleanName(x.creator)}));
}
// books that can be read here come before ones that cannot
const reach=b=>!b.ol||b.ia||b.access==='public'?0:b.access==='borrowable'?1:2;

// sort everything found into "books with this title" and "books by this author"
function arrange(all,words,done){
  const seen=new Set(),books=[];
  for(const b of all){const k=plain(b.title)+'|'+lastName(b.author);if(!seen.has(k)){seen.add(k);books.push({...b,t:plain(b.title),a:plain(b.author)})}}
  const titled=books.filter(b=>words.every(w=>has(b.t,w)||has(b.a,w))&&words.some(w=>has(b.t,w)));
  titled.sort((x,y)=>reach(x)-reach(y)||(y.t===words.join(' '))-(x.t===words.join(' ')));
  const by=books.filter(b=>words.every(w=>has(b.a,w))).sort((x,y)=>reach(x)-reach(y));
  const group=(list,most,each)=>{const m=new Map();for(const b of list){const k=b.a;if(!m.has(k))m.set(k,{title:'Books by '+b.author,books:[]});m.get(k).books.push(b)}
    return[...m.values()].sort((x,y)=>y.books.length-x.books.length).slice(0,most).map(g=>({...g,books:g.books.slice(0,each)}))};
  let groups;
  if(mode==='author'){
    // a title typed here still answers with its author
    groups=group(by.length?by:titled,8,30);
  }else{
    const titles=titled.length?[{title:'Books',books:titled.slice(0,16)}]:[],authors=group(by,3,12);
    groups=by.length>titled.length?[...authors,...titles]:[...titles,...authors];
  }
  if(!groups.length&&done&&words.length>2){
    const close=books.filter(b=>words.filter(w=>has(b.t,w)||has(b.a,w)).length>=words.length-1&&words.some(w=>has(b.t,w)));
    if(close.length)groups=[{title:'Closest matches',books:close.slice(0,8)}];
  }
  return groups;
}

// Marvel and DC own their comics, so those searches lead to the publisher's own site
const HEROES={
  marvel:'hulk,spider man,spiderman,iron man,captain america,thor,avengers,x men,xmen,wolverine,deadpool,black panther,black widow,doctor strange,daredevil,fantastic four,guardians of the galaxy,venom,thanos,ms marvel,captain marvel,ant man,hawkeye,punisher,moon knight,she hulk,miles morales',
  dc:'batman,superman,wonder woman,justice league,aquaman,green lantern,joker,harley quinn,supergirl,batgirl,nightwing,teen titans,suicide squad,catwoman,shazam,green arrow,the flash,black adam,swamp thing,watchmen'};
function official(query){
  const text=' '+plain(query)+' ',names=k=>HEROES[k].split(','),found=k=>names(k).some(n=>text.includes(' '+n+' '));
  const asked=/ (comics?|marvel|dc) /.test(text);
  let marvel=found('marvel')||text.includes(' marvel '),dc=found('dc')||text.includes(' dc ');
  if(!marvel&&!dc){if(!/ comics? /.test(text))return{books:[]};marvel=dc=true}
  const term=text.replace(/ (comics?|marvel|dc) (?!marvel )/g,' ').trim().replace(/\s+/g,' '),books=[];
  const add=(who,author,search,home)=>books.push({id:'off-'+who+'-'+term.replace(/ /g,'-'),official:who,author,
    title:term?term.replace(/\b\w/g,c=>c.toUpperCase()):author+' Comics',url:term?search+encodeURIComponent(term):home});
  if(marvel)add('marvel','Marvel','https://www.marvel.com/search?content_type=comics&query=','https://www.marvel.com/unlimited');
  if(dc)add('dc','DC','https://www.dcuniverseinfinite.com/search?q=','https://www.dcuniverseinfinite.com/');
  // a plain word like "joker" or "superman" may mean an ordinary book, so those go after the books
  return{books,first:asked||[...names('marvel'),...names('dc')].includes(term)};
}

// calls show() each time another source answers; local is what is already on our shelves
function find(who,query,local,done){
  const heroes=official(query),show=r=>{
    if(!heroes.books.length)return done(r);
    const g={title:'Marvel and DC comics',books:heroes.books};
    done({...r,groups:heroes.first?[g,...r.groups]:[...r.groups,g]});
  };
  const words=wordsOf(query),key=words.join(' ');
  if(key==='comic'||key==='comics'){show({groups:[{title:'Free comics',books:window.COMICS||[]}],done:true});return}
  local=[...local.filter(b=>!b.official),...(window.COMICS||[])];
  if(key.length<3){show({groups:arrange(local,words,true),done:true,short:true});return}
  let c=cache.get(key);
  const old=last[who];
  // a half-typed search nobody is waiting for any more is not sent
  if(old&&old!==c){old.subs.delete(who);if(old.start&&!old.subs.size){clearTimeout(old.start);cache.delete(old.key)}}
  if(!c){
    c={key,lists:[[],[],[],[]],left:4,failed:0,subs:new Map()};cache.set(key,c);
    c.start=setTimeout(()=>{c.start=0;[textbooks(),gutenberg(words),archive(words),openLibrary(query,words)].forEach((p,i)=>p.then(l=>c.lists[i]=l,()=>c.failed++).then(()=>{
      if(!--c.left&&c.failed)setTimeout(()=>cache.delete(key),5000);
      c.subs.forEach(f=>f());if(!c.left)c.subs.clear()}))},450);
  }
  const send=()=>show({groups:arrange([...local,...c.lists.flat()],words,!c.left),done:!c.left,failed:c.failed});
  last[who]=c;
  if(c.left)c.subs.set(who,send);
  send();
}

// the Books / Authors switch, the same choice everywhere
function toggle(){
  const box=document.createElement('div');box.className='findby';box.setAttribute('role','group');box.setAttribute('aria-label','Search by');
  const make=(value,label)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.by=value;
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>{mode=value;try{localStorage.setItem('findBy',value)}catch(e){}paint();listeners.forEach(f=>f())};return b};
  box.append(make('book','Books'),make('author','Authors'));paint(box);return box;
}
function paint(one){(one?[one]:document.querySelectorAll('.findby')).forEach(x=>[...x.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.by===mode)))}
window.Finder={find,toggle,get mode(){return mode},onMode:f=>listeners.add(f),
  label:b=>b.official?b.author+' comic · official site':b.comic?'Free comic':b.ox?'Free textbook':b.pg?'Free on Project Gutenberg'+(b.language&&b.language!=='en'?' · '+b.language:''):b.ia&&!b.ol?'Free on Internet Archive':b.ol?(b.access==='public'?'Free to read':b.access==='borrowable'?'Borrow only':'Not free to read'):'On our shelves',
  hint:()=>mode==='author'?'Search an author…':'Search a book or author…'};
})();
