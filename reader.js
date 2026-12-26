// Page-flipping reader that opens over the library. PDF, EPUB, TXT and Markdown.
(()=>{
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(cls,text,label,fn)=>{const b=h('button',cls,text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},read=k=>{try{return localStorage.getItem(k)}catch(e){return null}};

const root=h('div');root.id='reader';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
const head=h('div','r-head'),name=h('div','r-name'),title=h('strong'),by=h('span'),acts=h('div','r-acts');name.append(title,by);
const shut=btn('r-x','×','Close the book',()=>close());head.append(name,acts,shut);
const stage=h('div','r-stage'),bookEl=h('div','r-book'),note=h('p','r-note');stage.append(bookEl,note);
const foot=h('div','r-foot'),prev=btn('','‹','Previous page',()=>flip(-1)),where=h('span'),next=btn('','›','Next page',()=>flip(1));
const smaller=btn('','A−','Smaller',()=>resize(-.12)),bigger=btn('','A+','Bigger',()=>resize(.12));
foot.append(smaller,prev,where,next,bigger);const panel=h('div','r-panel');panel.append(head,stage,foot);root.append(panel);
root.onclick=e=>{if(e.target===root)close()};document.body.append(root);

let book=null,src=null,pos=0,token=0,busy=false,zoom=1,spread=false,W=0,H=0,opened='',done=null,back=null;

// ---------- where the words come from ----------
async function load(b){
  const PG=window.GUTENBERG,missing=text=>textSource([{h:true,t:b.title},{t:b.author},{t:text}]);
  if(b.pg||b.sample){
    if(!PG)return missing('This book comes from Project Gutenberg. It opens on your live website, not in this preview.');
    const res=await fetch(PG+(b.pg?'?id='+b.pg:'?title='+encodeURIComponent(b.title)+'&author='+encodeURIComponent(b.author)));
    if(res.status===404){b.missing=true;buttons();return missing('We could not find a copy of this book. Press "Request this book" and we will try to add it.')}
    if(!res.ok)throw 0;
    return textSource(paragraphs(await res.text()));
  }
  if(b.blocks)return textSource(b.blocks);
  const url=b.file_path?fileUrl('books',b.file_path):'/_blob/'+b.fileId;
  if(b.kind==='pdf')return pdfSource(await pdfjsLib.getDocument({url,isEvalSupported:false}).promise);
  const res=await fetch(url);if(!res.ok)throw 0;
  if(b.kind==='epub')return textSource(await epubBlocks(await res.arrayBuffer()));
  return textSource(paragraphs(await res.text(),b.kind==='md'));
}
function paragraphs(text,md){
  return text.replace(/\r/g,'').split(/\n\s*\n/).map(p=>{const m=md&&p.match(/^#{1,4}\s+(.*)/);return{h:!!m,t:(m?m[1]:p).replace(/\s*\n\s*/g,' ').trim()}}).filter(x=>x.t);
}
async function epubBlocks(data){
  const zip=await JSZip.loadAsync(data),xml=async p=>new DOMParser().parseFromString(await zip.file(p).async('string'),'application/xml');
  const opfPath=(await xml('META-INF/container.xml')).querySelector('rootfile').getAttribute('full-path'),opf=await xml(opfPath);
  const dir=opfPath.includes('/')?opfPath.slice(0,opfPath.lastIndexOf('/')+1):'',items=new Map([...opf.querySelectorAll('manifest > item')].map(i=>[i.getAttribute('id'),i.getAttribute('href')]));
  const out=[],sel='h1,h2,h3,h4,p,li,pre';
  for(const ref of opf.querySelectorAll('spine > itemref')){
    const file=zip.file(decodeURIComponent(dir+items.get(ref.getAttribute('idref'))));if(!file)continue;
    const doc=new DOMParser().parseFromString(await file.async('string'),'text/html');
    for(const e of doc.body.querySelectorAll(sel)){if(e.querySelector(sel))continue;const t=e.textContent.replace(/\s+/g,' ').trim();if(t)out.push({h:/^H\d/.test(e.tagName),t})}
  }
  if(!out.length)throw 0;return out;
}
function textSource(blocks){
  let starts=[[0,0]],total=null;
  const chars=[0];for(const b of blocks)chars.push(chars[chars.length-1]+b.t.length);
  // lay out one page from a starting point and say where the next one begins
  function fill(el,[i,off]){
    const inner=h('div','r-text');el.append(inner);inner.style.fontSize=zoom+'rem';
    const over=()=>inner.scrollHeight>inner.clientHeight+1;
    while(i<blocks.length){
      const b=blocks[i],text=b.t.slice(off),p=h(b.h?'h3':'p',off?'cont':'',text);inner.append(p);
      if(!over()){i++;off=0;continue}
      const cuts=[];for(let m,re=/\s+/g;(m=re.exec(text));)cuts.push(m.index+m[0].length);
      let lo=0,hi=cuts.length-1,fit=0;
      while(lo<=hi){const mid=(lo+hi)>>1;p.textContent=text.slice(0,cuts[mid]);if(over())hi=mid-1;else{fit=cuts[mid];lo=mid+1}}
      if(fit&&!b.h){p.textContent=text.slice(0,fit);off+=fit}
      else if(inner.children.length>1){p.remove();const last=inner.lastElementChild;if(!b.h&&!off&&inner.children.length>1&&last.tagName==='H3'){last.remove();i--}}
      else{const n=Math.min(text.length,200);p.textContent=text.slice(0,n);off+=n;if(off>=b.t.length){i++;off=0}}
      break;
    }
    return[i,off];
  }
  const probe=()=>{const p=page();p.style.visibility='hidden';p.style.position='absolute';bookEl.append(p);return p};
  function ensure(n){
    while(starts.length<=n&&total==null){const p=probe(),next=fill(p,starts[starts.length-1]);p.remove();if(next[0]>=blocks.length)total=starts.length;else starts.push(next)}
    return n>=0&&n<starts.length;
  }
  return{
    aspect:null,
    has:async n=>ensure(n),
    // pages are built before they are on screen, so lay out from the measured break points
    draw(el,n){if(!ensure(n))return;ensure(n+1);const[a,x]=starts[n],[z,y]=starts[n+1]||[blocks.length,0],inner=h('div','r-text');inner.style.fontSize=zoom+'rem';
      for(let i=a;i<=z&&i<blocks.length;i++){if(i===z&&!y)break;const off=i===a?x:0;inner.append(h(blocks[i].h?'h3':'p',off?'cont':'',blocks[i].t.slice(off,i===z?y:undefined)))}
      el.append(inner,h('span','r-num',n+1))},
    prepare:async n=>ensure(n),
    label:n=>Math.min(100,Math.round(chars[ensure(n+1)?starts[n+1][0]:blocks.length]/(chars[blocks.length]||1)*100))+'% read',
    mark:()=>JSON.stringify(starts[pos]||[0,0]),
    seek(mark){let at;try{at=JSON.parse(mark)}catch(e){}if(!at)return 0;let n=0;while(ensure(n+1)&&(starts[n+1][0]<at[0]||starts[n+1][0]===at[0]&&starts[n+1][1]<=at[1]))n++;return n},
    relayout(){const mark=this.mark();starts=[[0,0]];total=null;return this.seek(mark)}
  };
}
function pdfSource(doc){
  let cache=new Map();
  const has=n=>n>=0&&n<doc.numPages;
  async function prepare(n){
    if(!has(n)||cache.has(n))return;
    const p=await doc.getPage(n+1),base=p.getViewport({scale:1}),r=Math.min(devicePixelRatio||1,2),s=Math.min(W/base.width,H/base.height)*r,v=p.getViewport({scale:s}),c=document.createElement('canvas');
    c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;cache.set(n,c);
    if(cache.size>12)cache.delete(cache.keys().next().value);
  }
  return{
    pdf:doc,has:async n=>has(n),prepare,
    draw(el,n){const s=cache.get(n);if(!s)return;const c=h('canvas');c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(s,0,0);el.classList.add('r-pdf');el.append(c)},
    label:n=>'Page '+(n+1)+(spread&&has(n+1)?'–'+(n+2):'')+' of '+doc.numPages,
    mark:()=>String(pos+1),
    seek:m=>Math.max(0,Math.min(doc.numPages-1,(Number(m)||1)-1)),
    relayout(){cache=new Map();return pos}
  };
}

// ---------- the open book ----------
function page(n){const p=h('div','r-page');p.style.width=W+'px';p.style.height=H+'px';if(n!=null&&src)src.draw(p,n);return p}
function measure(){
  const sw=stage.clientWidth,sh=stage.clientHeight;spread=sw>=820;
  const room=spread?(sw-60)/2:sw-20;let aspect=.68;
  if(src&&src.aspect)aspect=src.aspect;
  H=sh-20;W=Math.min(room,H*aspect);if(src&&src.pdf){H=W/aspect}else if(!spread){W=room}
  if(src&&src.pdf){W*=zoom;H*=zoom}
  W=Math.floor(W);H=Math.floor(H);bookEl.style.width=(spread?W*2:W)+'px';bookEl.style.height=H+'px';
}
async function show(){
  const t=token,need=spread?[pos,pos+1]:[pos];
  for(const n of need)await src.prepare(n);if(t!==token)return;
  bookEl.replaceChildren(...need.map(n=>page(n)));bookEl.classList.toggle('spread',spread);
  const more=await src.has(pos+(spread?2:1));if(t!==token)return;
  prev.disabled=pos<=0;next.disabled=!more;where.textContent=src.label(spread&&!src.pdf&&(await src.has(pos+1))?pos+1:pos);
  if(book&&!book.missing)save('pos2-'+book.id,src.mark());
  for(const n of [pos+(spread?2:1),pos+(spread?3:2)])src.prepare(n);
}
// a leaf turning around the spine: front and back are whole pages
function turnLeaf(front,rear,left,origin,from,to){
  const leaf=h('div','r-leaf'),a=h('div','r-face'),b=h('div','r-face r-rear');a.append(front);b.append(rear);leaf.append(a,b);
  Object.assign(leaf.style,{left:left+'px',width:W+'px',height:H+'px',transformOrigin:origin+' center',transform:`rotateY(${from}deg)`});
  bookEl.append(leaf);leaf.getBoundingClientRect();leaf.style.transition='transform .65s cubic-bezier(.45,.05,.3,1)';leaf.style.transform=`rotateY(${to}deg)`;
  return new Promise(ok=>setTimeout(ok,680));
}
async function flip(d){
  if(busy||!src)return;const t=token,step=spread?2:1,to=pos+d*step;
  if(to<0||!(await src.has(to)))return;
  busy=true;
  try{
    for(const n of spread?[pos,pos+1,to,to+1]:[pos,to])await src.prepare(n);
    if(t!==token)return;
    if(!calm){
      const slots=bookEl.children;
      if(spread){
        if(d>0){slots[1].replaceWith(page(to+1));await turnLeaf(page(pos+1),page(to),W,'left',0,-180)}
        else{slots[0].replaceWith(page(to));await turnLeaf(page(pos),page(to+1),0,'right',0,180)}
      }else if(d>0){slots[0].replaceWith(page(to));await turnLeaf(page(pos),page(),0,'left',0,-110)}
      else await turnLeaf(page(to),page(),0,'left',-110,0);
    }
    if(t!==token)return;pos=to;await show();
  }finally{busy=false}
}
async function openCover(t){
  if(calm)return;
  const cover=h('div','r-page r-cover');cover.style.width=W+'px';cover.style.height=H+'px';cover.append(h('h2','',book.title),h('p','',book.author||''));
  busy=true;
  const first=spread?bookEl.children[0]:null;if(first)first.style.visibility='hidden';
  await turnLeaf(cover,spread?page(pos):page(),spread?W:0,'left',0,spread?-180:-110);
  busy=false;if(t===token)await show();
}
function buttons(){
  acts.replaceChildren();if(!book||book.blocks)return;
  if(book.pg||book.sample){
    if(book.missing)acts.append(btn('primary','Request this book','',()=>{document.getElementById('reqTitle').value=book.title;document.getElementById('reqText').value=book.author;close();location.hash='request'}));
    else{const a=h('a','btn','Project Gutenberg');a.href='https://www.gutenberg.org/'+(book.pg?'ebooks/'+book.pg:'');a.target='_blank';a.rel='noopener';acts.append(a)}
    return;
  }
  for(const [k,off,on] of [['liked','♡ Favourite','♥ Favourite'],['later','+ Later','✓ Later'],['done','Finished?','✓ Finished']]){
    const b=mark(book,k,off,on);b.addEventListener('click',()=>setTimeout(buttons,900));acts.append(b)}
  if(typeof downloads!=='undefined'){
    if(downloads&&book.fileId)acts.append(btn('','Download','',async()=>{const r=await fetch('/_blob/'+book.fileId);
      if(r.ok)downloads.save({filename:(book.title.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,80)||'book')+'.'+(book.kind||'txt'),data:await r.blob()}).catch(()=>{})}));
  }else if(book.file_path){const a=h('a','btn','Download');a.href=fileUrl('books',book.file_path,{download:(book.title.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,80)||'book')+'.'+book.kind});acts.append(a)}
}
async function open(b,opts={}){
  const t=++token;back=root.hidden?document.activeElement:back;book=b;src=null;busy=false;zoom=1;pos=0;done=opts.onClose||null;opened=location.hash;
  root.hidden=false;document.body.classList.add('reading');title.textContent=b.title;by.textContent=b.author||'';bookEl.replaceChildren();where.textContent='';prev.disabled=next.disabled=true;note.textContent='Opening…';buttons();shut.focus({preventScroll:true});
  try{
    const s=await load(b);if(t!==token)return;
    if(s.pdf){const v=(await s.pdf.getPage(1)).getViewport({scale:1});s.aspect=v.width/v.height}
    await Promise.all(['400','700'].map(w=>document.fonts.load(w+' 16px Figtree'))).catch(()=>{});await document.fonts.ready;if(t!==token)return;
    src=s;measure();pos=b.missing?0:src.seek(read((s.pdf?'page-':'pos2-')+b.id)||read('pos2-'+b.id));if(spread)pos-=pos%2;
    note.textContent='';await show();if(t===token)await openCover(t);
  }catch(e){console.warn(e);if(t===token)note.textContent='This book could not be opened. Close it and try again.'}
}
function close(){
  if(root.hidden)return;token++;root.hidden=true;document.body.classList.remove('reading');bookEl.replaceChildren();book=null;src=null;busy=false;
  const f=done;done=null;f&&f();if(back&&back.focus)back.focus({preventScroll:true});
}
async function resize(d){
  if(!src||busy)return;zoom=Math.min(1.8,Math.max(.76,zoom+d));measure();pos=src.relayout();if(spread)pos-=pos%2;await show();
}
let rz;addEventListener('resize',()=>{if(root.hidden||!src)return;clearTimeout(rz);rz=setTimeout(()=>resize(0),250)});
addEventListener('hashchange',()=>{if(!root.hidden&&location.hash!==opened){done=null;close()}});
addEventListener('keydown',e=>{if(root.hidden)return;if(e.key==='ArrowRight'||e.key===' '&&e.target===document.body){e.preventDefault();flip(1)}if(e.key==='ArrowLeft'){e.preventDefault();flip(-1)}if(e.key==='Escape')close()});
let sx=null,sy=0;
stage.onpointerdown=e=>{sx=e.clientX;sy=e.clientY};
stage.onpointerup=e=>{
  if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))return flip(dx<0?1:-1);
  if(Math.abs(dx)<8&&Math.abs(dy)<8){if(!bookEl.contains(e.target))return close();const r=bookEl.getBoundingClientRect();flip(e.clientX>r.left+r.width*(spread?.5:.3)?1:-1)}
};
window.Reader={open,close,get isOpen(){return!root.hidden},get current(){return book&&book.id}};
})();
