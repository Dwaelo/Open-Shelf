// Page-flipping reader that opens over the library. PDF, EPUB, TXT and Markdown.
(()=>{
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(cls,text,label,fn)=>{const b=h('button',cls,text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},read=k=>{try{return localStorage.getItem(k)}catch(e){return null}};

const root=h('div');root.id='reader';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
const head=h('div','r-head'),name=h('div','r-name'),title=h('strong'),by=h('span'),acts=h('div','r-acts');name.append(title,by);
const pick=btn('r-pick','Pages ▾','Choose a page',()=>wheel()),grow=btn('r-x r-grow','⤢','Expand the book to full screen',()=>expand(!big));
const shut=btn('r-x','×','Close the book',()=>close());head.append(name,pick,acts,grow,shut);
const stage=h('div','r-stage'),bookEl=h('div','r-book'),note=h('p','r-note');stage.append(bookEl,note);
const foot=h('div','r-foot'),prev=btn('','‹','Previous page',()=>flip(-1)),where=btn('r-where','','Choose a page',()=>wheel()),next=btn('','›','Next page',()=>flip(1));
const smaller=btn('','A−','Smaller',()=>resize(-.12)),bigger=btn('','A+','Bigger',()=>resize(.12));
foot.append(smaller,prev,where,next,bigger);const panel=h('div','r-panel');panel.append(head,stage,foot);root.append(panel);
const sheet=h('div','r-sheet'),card=h('div','r-card'),tabs=h('div','r-tabs'),drum=h('div','r-drum'),rows=h('div','r-rows'),status=h('p','r-count'),sheetFoot=h('div','r-sheetfoot');
const cancel=btn('','Cancel','',()=>closeWheel()),goBtn=btn('primary','Go','',()=>goPick());
rows.tabIndex=0;rows.setAttribute('role','listbox');rows.setAttribute('aria-label','Pages');sheet.hidden=true;drum.append(h('div','r-band'),rows);sheetFoot.append(cancel,goBtn);card.append(tabs,drum,status,sheetFoot);sheet.append(card);panel.append(sheet);
sheet.onclick=e=>{if(e.target===sheet)closeWheel()};
root.onclick=e=>{if(e.target===root)close()};document.body.append(root);

const baseZoom=()=>Number(read('zoom'))||(innerWidth<700?.9:.92);
let anchor=null,big=false,ownFull=false,mode='pages',picked=0,items=[];
let book=null,src=null,pos=0,token=0,busy=false,zoom=1,spread=false,W=0,H=0,opened='',done=null,back=null;

// ---------- where the words come from ----------
async function load(b){
  const PG=window.GUTENBERG,missing=text=>textSource([{h:true,t:b.title},{t:b.author},{t:text}]);
  if(b.pg||b.sample){
    const bundled=window.SAMPLE_TEXT&&window.SAMPLE_TEXT[b.title];
    if(bundled&&!PG)return textSource(gutenberg(bundled()));
    if(!PG)return missing('This book comes from Project Gutenberg. It opens on your live website, not in this preview.');
    const res=await fetch(PG+'?format=html&'+(b.pg?'id='+b.pg:'title='+encodeURIComponent(b.title)+'&author='+encodeURIComponent(b.author)));
    if(res.status===404){b.missing=true;buttons();return missing('We could not find a copy of this book. Press "Request this book" and we will try to add it.')}
    if(!res.ok)throw 0;
    const body=await res.text();
    if(!/text\/html/.test(res.headers.get('content-type')))return textSource(gutenberg(body));
    const blocks=gutenbergHtml(body);
    await carryOver(b.id,blocks,PG+(b.pg?'?id='+b.pg:'?title='+encodeURIComponent(b.title)+'&author='+encodeURIComponent(b.author)));
    return rich(blocks);
  }
  if(b.blocks)return textSource(b.blocks);
  const url=b.file_path?fileUrl('books',b.file_path):'/_blob/'+b.fileId;
  if(b.kind==='pdf')return pdfSource(await pdfjsLib.getDocument({url,isEvalSupported:false}).promise);
  const res=await fetch(url);if(!res.ok)throw 0;
  if(b.kind==='epub')return rich(await epubBlocks(await res.arrayBuffer()));
  const text=await res.text();
  return textSource(b.kind==='md'?paragraphs(text,true):chapters(paragraphs(text)));
}
function gutenberg(text){
  const a=text.match(/\*\*\* ?START OF TH[^\n]*\*\*\*/),z=text.search(/\*\*\* ?END OF TH/);
  if(a)text=text.slice(a.index+a[0].length,z>a.index?z:undefined);
  text=text.replace(/\[Illustration(?:[^\[\]]|\[[^\]]*\])*\]/g,'').replace(/_([^_\n]{1,200})_/g,'$1');
  return chapters(paragraphs(text)).concat({t:'Text from Project Gutenberg.'});
}
// ---------- formatted books: keep headings, bold and italics ----------
// formatted copies lay pages out differently, so they keep their own bookmark
function rich(blocks){const s=textSource(blocks);s.key='pos3-';return s}
const BLOCK=/^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|PRE|TABLE|TBODY|TR|SECTION|ARTICLE|HEADER|FOOTER|NAV|FIGURE|FIGCAPTION|CENTER|DL|DT|DD|HR|BODY)$/;
const SKIP='script,style,[id^="pg-header"],[id^="pg-footer"],[id^="pg-machine"],[id^="pg-start"],[id^="pg-end"],.pg-boilerplate,.pagenum,.pageno,.page-number,.linenum,.caption,figcaption';
function domBlocks(root){
  const out=[];let text='',runs=[],level=0;
  const flush=()=>{
    // tidy the spaces while remembering where bold and italics begin and end
    let t='';const map=[];
    for(let i=0;i<text.length;i++){let c=text[i];map[i]=t.length;
      if(c===' '&&(!t||/[ \n]$/.test(t)))continue;
      if(c==='\n'){t=t.replace(/ $/,'');if(!t||t.endsWith('\n'))continue}
      t+=c}
    map[text.length]=t.length;t=t.replace(/[ \n]+$/,'');
    if(t){const b={t};if(level){b.h=true;b.lvl=level;if(level>1)b.t=t.replace(/\n/g,' ')}
      else{const r=runs.map(([a,z,k])=>[map[a],Math.min(map[z],t.length),k]).filter(x=>x[1]>x[0]);if(r.length)b.runs=r}
      out.push(b)}
    text='';runs=[];
  };
  const walk=(node,pre)=>{
    for(const n of node.childNodes){
      if(n.nodeType===3){text+=pre?n.nodeValue.replace(/\r/g,''):n.nodeValue.replace(/\s+/g,' ');continue}
      if(n.nodeType!==1||n.matches(SKIP))continue;
      const tag=n.tagName.toUpperCase();
      // a picture of a decorated first letter still has to be read
      if(tag==='IMG'){const a=(n.getAttribute('alt')||'').trim();if(/^["'“‘]?\p{L}$/u.test(a))text+=a;continue}
      if(tag==='BR'){text+='\n';continue}
      if(tag==='TD'||tag==='TH'){text+=' ';walk(n,pre);continue}
      const block=BLOCK.test(tag),lv=/^H[1-6]$/.test(tag)?Math.min(3,+tag[1]):0;
      if(block){flush();if(lv)level=lv;walk(n,pre||tag==='PRE');flush();if(lv)level=0;continue}
      const k=/^(B|STRONG)$/.test(tag)||/(^|\s)(bold|boldfont)(\s|$)/.test(n.className)?'b':/^(I|EM|CITE)$/.test(tag)||/(^|\s)italic(\s|$)/.test(n.className)?'i':'',from=text.length;
      walk(n,pre);if(k&&text.length>from)runs.push([from,text.length,k]);
    }
  };
  walk(root,false);flush();return out;
}
// someone partway through the plain copy keeps their place: find the same sentence in the formatted one
function findPlace(old,mark,blocks){
  const letters=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const [i,off]=mark;if(!old[i]||(!i&&!off))return null;
  let next=old[i].t.slice(off);for(let j=i+1;next.length<200&&old[j];j++)next+=' '+old[j].t;
  const all=blocks.map(b=>letters(b.t)),text=all.join('');
  let at=-1;for(const n of [80,40]){const want=letters(next).slice(0,n);if(want.length>=20&&(at=text.indexOf(want))>=0)break}
  if(at<0)return null;
  let k=0;while(at>=all[k].length)at-=all[k++].length;
  let c=0;for(let seen=0;c<blocks[k].t.length;c++){const l=letters(blocks[k].t[c]).length;if(l&&seen>=at)break;seen+=l}
  return [k,c];
}
async function carryOver(id,blocks,url){
  const was=read('pos2-'+id);if(!was||read('pos3-'+id))return;
  try{
    const res=await fetch(url);if(!res.ok)return;
    const at=findPlace(gutenberg(await res.text()),JSON.parse(was),blocks);
    if(at)save('pos3-'+id,JSON.stringify(at));
  }catch(e){}
}
// headings with real reading under them are listed as chapters and begin on a fresh page
function sections(blocks){
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i];if(!b.h||b.t.length>140)continue;
    let j=i+1,body=0;while(blocks[j]&&!blocks[j].h&&body<=250)body+=blocks[j++].t.length;
    if(body>250){b.chapter=b.t.replace(/\n/g,' ').replace(/\.$/,'');b.brk=true}
  }
  return blocks;
}
function gutenbergHtml(html){
  let blocks=domBlocks(new DOMParser().parseFromString(html,'text/html').body);
  const a=blocks.findIndex(b=>/\*\*\* ?START OF TH/.test(b.t));if(a>=0)blocks=blocks.slice(a+1);
  const z=blocks.findIndex(b=>/\*\*\* ?END OF TH/.test(b.t));if(z>=0)blocks=blocks.slice(0,z);
  if(!blocks.length)throw 0;
  return sections(blocks).concat({t:'Text from Project Gutenberg.'});
}
// one block, or the part of it that fits on this page
function put(el,b,from=0,to=b.t.length){
  el.textContent='';if(b.t.includes('\n'))el.classList.add('verse');if(b.lvl)el.classList.add('h'+b.lvl);
  if(!b.runs){el.textContent=b.t.slice(from,to);return el}
  const cuts=[...new Set([from,to,...b.runs.flatMap(r=>[r[0],r[1]]).filter(x=>x>from&&x<to)])].sort((x,y)=>x-y);
  for(let i=0;i+1<cuts.length;i++){const a=cuts[i],z=cuts[i+1];let node=document.createTextNode(b.t.slice(a,z));
    for(const [x,y,k] of b.runs)if(x<=a&&y>=z){const w=document.createElement(k==='b'?'strong':'em');w.append(node);node=w}
    el.append(node)}
  return el;
}

// plain text has no headings, so look for lines that read like one and have a chapter's worth of words after them
function chapters(blocks){
  const named=t=>t.length<90&&/^(chapter|letter|book|part|volume|canto|act|stave|section|module|lesson|unit|preface|introduction|prologue|epilogue|appendix|conclusion)\b[\s.:\-—]*([0-9ivxlc]+\b|the |[a-z]+$)?/i.test(t)&&(/^(preface|introduction|prologue|epilogue|appendix|conclusion)/i.test(t)||/\s([0-9]+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|last)\b/i.test(t));
  const loud=t=>t.length<70&&/[A-Z]{2}|^[IVXLC]+\.?$/.test(t)&&t===t.toUpperCase()&&!/[!?"”]$/.test(t);
  const head=b=>b&&(named(b.t)||loud(b.t));
  for(let i=0;i<blocks.length;i++){
    if(!head(blocks[i]))continue;
    let j=i+1,label=blocks[i].t,body=0;
    if(blocks[j]&&loud(blocks[j].t)&&!named(blocks[j].t)){label+=' — '+blocks[j].t;j++}
    for(let k=j;k<j+5&&blocks[k]&&!head(blocks[k]);k++)body+=blocks[k].t.length;
    if(body>250){blocks[i].h=true;blocks[i].lvl=2;blocks[i].brk=true;blocks[i].chapter=label.replace(/\.$/,'');for(let k=i+1;k<j;k++)blocks[k].h=true;i=j-1}
  }
  return blocks;
}
// open a large PDF by asking for only the parts being looked at
function paragraphs(text,md){
  return text.replace(/\r/g,'').split(/\n\s*\n/).map(p=>{const m=md&&p.match(/^#{1,4}\s+(.*)/);return{h:!!m,t:(m?m[1]:p).replace(/\s*\n\s*/g,' ').trim()}}).filter(x=>x.t);
}
async function epubBlocks(data){
  const zip=await JSZip.loadAsync(data),xml=async p=>new DOMParser().parseFromString(await zip.file(p).async('string'),'application/xml');
  const opfPath=(await xml('META-INF/container.xml')).querySelector('rootfile').getAttribute('full-path'),opf=await xml(opfPath);
  const dir=opfPath.includes('/')?opfPath.slice(0,opfPath.lastIndexOf('/')+1):'',items=new Map([...opf.querySelectorAll('manifest > item')].map(i=>[i.getAttribute('id'),i.getAttribute('href')]));
  const out=[];
  for(const ref of opf.querySelectorAll('spine > itemref')){
    const file=zip.file(decodeURIComponent(dir+items.get(ref.getAttribute('idref'))));if(!file)continue;
    const doc=new DOMParser().parseFromString(await file.async('string'),'text/html');
    out.push(...domBlocks(doc.body));
  }
  if(!out.length)throw 0;return sections(out);
}
function textSource(blocks){
  let starts=[[0,0]],total=null;
  const chars=[0];for(const b of blocks)chars.push(chars[chars.length-1]+b.t.length);
  // lay out one page from a starting point and say where the next one begins
  function fill(el,[i,off]){
    const inner=h('div','r-text');el.append(inner);inner.style.fontSize=zoom+'rem';
    const over=()=>inner.scrollHeight>inner.clientHeight+1;
    while(i<blocks.length){
      if(blocks[i].brk&&!off&&inner.querySelector('p'))break;
      const b=blocks[i],text=b.t.slice(off),p=put(h(b.h?'h3':'p',off?'cont':''),b,off);inner.append(p);
      if(!over()){i++;off=0;continue}
      const cuts=[];for(let m,re=/\s+/g;(m=re.exec(text));)cuts.push(m.index+m[0].length);
      let lo=0,hi=cuts.length-1,fit=0;
      while(lo<=hi){const mid=(lo+hi)>>1;put(p,b,off,off+cuts[mid]);if(over())hi=mid-1;else{fit=cuts[mid];lo=mid+1}}
      if(fit&&!b.h){put(p,b,off,off+fit);off+=fit}
      else if(inner.children.length>1){p.remove();const last=inner.lastElementChild;if(!b.h&&!off&&inner.children.length>1&&last.tagName==='H3'){last.remove();i--}}
      else{const n=Math.min(text.length,200);put(p,b,off,off+n);off+=n;if(off>=b.t.length){i++;off=0}}
      break;
    }
    return[i,off];
  }
  const probe=()=>{const p=page();p.style.visibility='hidden';p.style.position='absolute';p.style.left=p.style.top='0';stage.append(p);return p};
  const marked=blocks.some(b=>b.chapter),heads=blocks.map((b,i)=>({i,title:b.chapter||(!marked&&b.h?b.t:'')})).filter(x=>x.title);
  // the page on which a block begins
  const pageOf=i=>{while(total==null&&starts[starts.length-1][0]<=i)ensure(starts.length);let lo=0,hi=starts.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(starts[m][0]<i||starts[m][0]===i&&!starts[m][1])lo=m;else hi=m-1}
    return starts[lo][0]<i&&starts[lo+1]&&starts[lo+1][0]===i?lo+1:lo};
  function ensure(n){
    while(starts.length<=n&&total==null){const p=probe(),next=fill(p,starts[starts.length-1]);p.remove();if(next[0]>=blocks.length)total=starts.length;else starts.push(next)}
    return n>=0&&n<starts.length;
  }
  return{
    aspect:null,
    has:async n=>ensure(n),
    // count a few pages at a time so that turning pages stays smooth
    count(ms){const end=performance.now()+ms;while(total==null&&performance.now()<end)ensure(starts.length);return total!=null},
    known:()=>total||starts.length,total:()=>total,
    percent:n=>Math.min(100,Math.round(chars[ensure(n+1)?starts[n+1][0]:blocks.length]/(chars[blocks.length]||1)*100)),
    async hasChapters(){return heads.length>1},
    async chapters(){return heads.map(x=>({title:x.title,page:pageOf(x.i)}))},
    // chapters on the pages counted so far, without counting any further
    titles(){const reached=total==null?starts[starts.length-1][0]:Infinity;return heads.filter(x=>x.i<reached).map(x=>({title:x.title,page:pageOf(x.i)}))},
    // pages are built before they are on screen, so lay out from the measured break points
    draw(el,n){if(!ensure(n))return;ensure(n+1);const[a,x]=starts[n],[z,y]=starts[n+1]||[blocks.length,0],inner=h('div','r-text');inner.style.fontSize=zoom+'rem';
      for(let i=a;i<=z&&i<blocks.length;i++){if(i===z&&!y)break;const off=i===a?x:0;inner.append(put(h(blocks[i].h?'h3':'p',off?'cont':''),blocks[i],off,i===z?y:undefined))}
      el.append(inner,h('span','r-num',n+1))},
    prepare:async n=>ensure(n),
    mark:()=>JSON.stringify(starts[pos]||[0,0]),
    seek(mark){let at;try{at=JSON.parse(mark)}catch(e){}if(!at)return 0;let n=0;while(ensure(n+1)&&(starts[n+1][0]<at[0]||starts[n+1][0]===at[0]&&starts[n+1][1]<=at[1]))n++;return n},
    seekFresh(mark){starts=[[0,0]];total=null;return this.seek(mark)}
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
  let outline=null;
  async function readOutline(){
    const out=[],walk=async(list,depth=0)=>{for(const o of list||[]){try{const d=typeof o.dest==='string'?await doc.getDestination(o.dest):o.dest;if(d)out.push({title:o.title,page:await doc.getPageIndex(d[0])})}catch(e){}if(depth<1&&out.length<500)await walk(o.items,depth+1)}};
    await walk(await doc.getOutline());return out.sort((a,b)=>a.page-b.page);
  }
  return{
    pdf:doc,has:async n=>has(n),prepare,
    count:()=>true,known:()=>doc.numPages,total:()=>doc.numPages,percent:n=>Math.round((n+1)/doc.numPages*100),
    async hasChapters(){return(await this.chapters()).length>1},
    async chapters(){return outline||(outline=await readOutline())},titles:()=>outline||[],
    draw(el,n){const s=cache.get(n);if(!s)return;const c=h('canvas');c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(s,0,0);el.classList.add('r-pdf');el.append(c)},
    mark:()=>String(pos+1),
    seek:m=>Math.max(0,Math.min(doc.numPages-1,(Number(m)||1)-1)),
    relayout(){cache=new Map();return pos}
  };
}

// ---------- the open book ----------
function page(n){const p=h('div','r-page');p.style.width=W+'px';p.style.height=H+'px';if(n!=null&&src)src.draw(p,n);return p}
function measure(){
  const sw=stage.clientWidth,sh=stage.clientHeight;spread=sw>=820;
  const room=spread?(sw-36)/2:sw-8;let aspect=big?.76:.72;
  if(src&&src.aspect)aspect=src.aspect;
  H=sh-8;W=Math.min(room,H*aspect);if(src&&src.pdf){H=W/aspect}else if(!spread){W=room}
  if(src&&src.pdf){W*=zoom;H*=zoom}
  W=Math.floor(W);H=Math.floor(H);bookEl.style.width=(spread?W*2:W)+'px';bookEl.style.height=H+'px';
}
// "Page 12 of 240" in the header and under the book
function status_(){
  if(!src)return;const total=src.total(),last=spread&&(!total||pos+1<total)?pos+1:pos,pages=(pos+1)+(last>pos?'–'+(last+1):'');
  where.textContent='Page '+pages+(total?' of '+total+' · '+src.percent(last)+'%':'');pick.textContent='Page '+(pos+1)+' ▾';
}
function countPages(){
  const s=src,t=token;const step=()=>{if(t!==token||s!==src)return;const done=!busy&&s.count(12);
    if(done){status_();if(!sheet.hidden)fillWheel(true)}else setTimeout(step,busy?200:16)};
  setTimeout(step,60);
}

// ---------- the page wheel ----------
const ROW=40;
async function wheel(){
  if(!src||busy)return;sheet.hidden=false;pick.setAttribute('aria-expanded','true');mode='pages';picked=pos;
  await fillWheel();rows.focus({preventScroll:true});
}
function closeWheel(){sheet.hidden=true;pick.setAttribute('aria-expanded','false')}
async function fillWheel(keep){
  if(!src)return;const s=src,has=await s.hasChapters().catch(()=>false),all=mode==='chapters'?await s.chapters().catch(()=>[]):[];
  if(s!==src||sheet.hidden)return;
  const marks=mode==='pages'?s.titles():all;
  tabs.replaceChildren();
  if(has)for(const [k,t] of [['pages','Pages'],['chapters','Chapters']]){const b=btn(k===mode?'on':'',t,'',()=>{mode=k;fillWheel()});b.setAttribute('aria-pressed',k===mode);tabs.append(b)}
  if(mode==='chapters')items=all.map(c=>({page:c.page,title:c.title,starts:true}));
  else{const n=s.total()||s.known();items=[];for(let p=0,c=0,now='';p<n;p++){let starts='';while(c<marks.length&&marks[c].page<=p){if(marks[c].page===p&&!starts)starts=marks[c].title;now=marks[c].title;c++}items.push({page:p,title:starts||now,starts:!!starts})}}
  const at=keep?picked:mode==='pages'?picked:Math.max(0,items.filter(x=>x.page<=pos+(spread?1:0)).length-1);
  rows.replaceChildren(...items.map((x,i)=>{const r=btn('r-row'+(x.starts?' starts':''),null,'',()=>{if(i===picked)goPick();else rows.scrollTo({top:i*ROW,behavior:calm?'auto':'smooth'})});
    r.tabIndex=-1;r.setAttribute('role','option');r.append(h('b','',x.page+1),h('span','',x.title||''));return r}));
  picked=Math.min(items.length-1,Math.max(0,at));rows.scrollTop=picked*ROW;turnDrum(true);
  status.textContent=s.total()||mode==='chapters'?'':'Still counting pages…';
}
let drawn=[];
function turnDrum(fresh){
  const at=rows.scrollTop/ROW,i=Math.min(items.length-1,Math.max(0,Math.round(at)));picked=i;
  for(const r of drawn){r.style.transform=r.style.opacity='';r.classList.remove('sel');r.setAttribute('aria-selected','false')}drawn=[];
  for(let k=Math.max(0,i-4);k<=Math.min(items.length-1,i+4);k++){const r=rows.children[k],d=k-at;if(!r)continue;drawn.push(r);
    if(!calm)r.style.transform=`perspective(500px) rotateX(${Math.max(-64,Math.min(64,-d*18))}deg)`;r.style.opacity=Math.max(.2,1-Math.abs(d)*.23);
    if(k===i){r.classList.add('sel');r.setAttribute('aria-selected','true')}}
  if(items[i])goBtn.textContent='Go to page '+(items[i].page+1);
}
rows.onscroll=()=>turnDrum();
rows.onkeydown=e=>{const move={ArrowDown:1,ArrowUp:-1,PageDown:10,PageUp:-10}[e.key];if(move){e.preventDefault();rows.scrollTop=Math.max(0,Math.min(items.length-1,picked+move))*ROW}else if(e.key==='Enter'){e.preventDefault();goPick()}};
async function goPick(){
  const x=items[picked];closeWheel();if(!x||!src||busy)return;const t=token;busy=true;anchor=null;
  try{let n=x.page;while(n>0&&!(await src.has(n)))n--;if(t!==token)return;pos=spread?n-n%2:n;await show()}finally{busy=false}
}

// ---------- full screen ----------
async function expand(on){
  if(on===big)return;big=on;root.classList.toggle('big',on);
  grow.textContent=on?'⤡':'⤢';grow.setAttribute('aria-label',on?'Minimize the book':'Expand the book to full screen');grow.title=on?'Minimize':'Full screen';
  const el=document.documentElement;
  if(on&&!document.fullscreenElement&&el.requestFullscreen){ownFull=true;el.requestFullscreen().catch(()=>{ownFull=false})}
  if(!on&&ownFull){ownFull=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
  closeWheel();await resize(0);
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&ownFull){ownFull=false;expand(false)}});

async function show(){
  const t=token,need=spread?[pos,pos+1]:[pos];
  for(const n of need)await src.prepare(n);if(t!==token)return;
  bookEl.replaceChildren(...need.map(n=>page(n)));bookEl.classList.toggle('spread',spread);
  const more=await src.has(pos+(spread?2:1));if(t!==token)return;
  prev.disabled=pos<=0;next.disabled=!more;status_();
  if(book&&!book.missing)save((src.key||'pos2-')+book.id,anchor||src.mark());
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
  busy=true;anchor=null;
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
  acts.replaceChildren();if(!book||book.blocks||book.official)return;
  if(typeof mark==='function'&&!book.missing)acts.append(mark(book,'liked','＋ Add to shelf','✓ On my shelf','r-save'));
  if(book.ol||book.ox)return;
  if(book.pg||book.sample){
    if(book.missing)acts.append(btn('primary','Request this book','',()=>{document.getElementById('reqTitle').value=book.title;document.getElementById('reqText').value=book.author;close();location.hash='request'}));
    else{const a=h('a','btn r-pg','Project Gutenberg');a.href='https://www.gutenberg.org/'+(book.pg?'ebooks/'+book.pg:'');a.target='_blank';a.rel='noopener';acts.append(a)}
    return;
  }
  for(const [k,off,on] of [['later','+ Later','✓ Later'],['done','Finished?','✓ Finished']])acts.append(mark(book,k,off,on));
  if(typeof downloads!=='undefined'){
    if(downloads&&book.fileId)acts.append(btn('','Download','',async()=>{const r=await fetch('/_blob/'+book.fileId);
      if(r.ok)downloads.save({filename:(book.title.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,80)||'book')+'.'+(book.kind||'txt'),data:await r.blob()}).catch(()=>{})}));
  }else if(book.file_path){const a=h('a','btn','Download');a.href=fileUrl('books',book.file_path,{download:(book.title.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,80)||'book')+'.'+book.kind});acts.append(a)}
}
// a book we list but do not hold: show what it is and where to get it
function about(b){
  const card=h('div','r-info'),art=h('div','r-art'),text=h('div','r-facts'),links=h('div','r-links');
  art.append(h('span','',b.title));
  if(b.cover){const img=h('img');img.alt='Cover of '+b.title;img.onerror=()=>img.remove();img.src='https://covers.openlibrary.org/b/id/'+encodeURIComponent(b.cover)+'-L.jpg';art.append(img)}
  const buy=()=>link('Find a copy to buy','https://www.google.com/search?tbm=bks&q='+encodeURIComponent(b.title+' '+b.author),b.access==='public'?'':'primary');
  links.append(btn(b.access==='public'?'primary':'','Preview it here','',()=>preview(b,card)));
  const link=(label,href,cls)=>{const a=h('a','btn'+(cls?' '+cls:''),label);a.href=href;a.target='_blank';a.rel='noopener';links.append(a)};
  buy();
  link(b.access==='public'?'Read free on Open Library':b.access==='borrowable'?'Borrow on Open Library':'See it on Open Library','https://openlibrary.org/works/'+encodeURIComponent(b.ol));
  links.append(btn('','Ask us to add it','',()=>{document.getElementById('reqTitle').value=b.title;document.getElementById('reqText').value=b.author;close();location.hash='request'}));
  text.append(h('h2','',b.title),h('p','',b.author+(b.year?' · first published '+b.year:'')),h('p','r-why',b.access==='public'?'You can read this free on Open Library.':b.access==='borrowable'?'There is no free copy to keep, but you can borrow it on Open Library with a free account.':'We know of no free copy to read online, often because a book is still under copyright.'),links);
  card.append(art,text);bookEl.style.width=bookEl.style.height='';bookEl.classList.remove('spread');bookEl.replaceChildren(card);
}
// Marvel and DC own their comics: say so kindly, and point to where they can be read
function sorry(b){
  const dc=b.official==='dc',card=h('div','r-info'),art=h('div','r-art'),text=h('div','r-facts'),links=h('div','r-links'),a=h('a','btn primary','Read it on '+b.author+' ↗');
  art.append(h('span','',b.title));a.href=b.url;a.target='_blank';a.rel='noopener';links.append(a);
  text.append(h('h2','',dc?'Awkward… DC keeps this one in its vault':'Awkward… Marvel won\'t lend us this one'),
    h('p','','We tried to slip it onto our shelf, but superheroes have very serious lawyers. Sorry about that!'),
    h('p','','You can read it the proper way on '+b.author+'\'s official site. Cape optional.'),
    h('p','r-why',dc?'DC Universe Infinite is paid, and only offered in some countries.':'Marvel Unlimited is a paid service.'),links);
  card.append(art,text);bookEl.style.width=bookEl.style.height='';bookEl.classList.remove('spread');bookEl.replaceChildren(card);
}
// a sample of a book, shown by whoever has permission to show it: Google Books or the Internet Archive
let google_=null;
function googleViewer(){
  return google_||=new Promise((done,fail)=>{
    const no=()=>{google_=null;fail()},timer=setTimeout(no,12000),js=document.createElement('script');
    js.src='https://www.google.com/books/jsapi.js';js.onerror=()=>{clearTimeout(timer);no()};
    js.onload=()=>{window.google.books.load();window.google.books.setOnLoadCallback(()=>{clearTimeout(timer);done(window.google.books)})};
    document.head.append(js);
  });
}
async function preview(b,card){
  const t=token,why=card.querySelector('.r-why'),start=card.querySelector('.r-links button');
  const gone=()=>t!==token;
  if(!window.GUTENBERG){why.textContent='Previews open on your live website, not here.';return}
  if(start.disabled)return;start.disabled=true;why.textContent='Looking for a preview…';
  const none=()=>{if(gone())return;shell.remove();root.classList.remove('pv');card.hidden=false;start.remove();why.textContent='No publisher or library offers a preview of this book. You can get it from these places.'};
  const shell=h('div','r-preview'),bar=h('div','r-pvbar'),view=h('div','r-pvview'),credit=h('span','');
  bar.append(btn('','‹ Back','Back to the book details',()=>{shell.remove();root.classList.remove('pv');card.hidden=false;start.disabled=false;why.textContent='This book is not on our shelves to read here. You can get it from these places.'}),credit);shell.append(bar,view);
  const reveal=()=>{card.hidden=true;root.classList.add('pv');bookEl.append(shell)};
  let info={};
  try{const r=await fetch('https://openlibrary.org/search.json?fields=isbn,ia,lending_identifier_s,ebook_access&q=key:/works/'+encodeURIComponent(b.ol));if(r.ok)info=(await r.json()).docs[0]||{}}catch(e){}
  if(gone())return;
  const access=info.ebook_access||b.access,scan=(access==='public'||access==='borrowable')&&(info.lending_identifier_s||info.ia?.[0]);
  const archive=()=>{
    if(!scan)return none();
    const f=h('iframe','');f.src='https://archive.org/embed/'+encodeURIComponent(scan);f.title='Preview of '+b.title;f.allowFullscreen=true;
    credit.textContent='From the Internet Archive';view.replaceChildren(f);reveal();
  };
  if(access==='public'&&scan)return archive();
  const ids=(info.isbn||[]).filter(x=>x.length===13).slice(0,30).map(x=>'ISBN:'+x);
  if(!ids.length)return archive();
  try{
    const books=await googleViewer();if(gone())return;
    // Google's viewer needs to be on screen to size itself
    reveal();credit.textContent='Preview from Google Books';
    const viewer=new books.DefaultViewer(view);
    viewer.load(ids,()=>{if(gone())return;shell.remove();view.replaceChildren();archive()},()=>{});
  }catch(e){if(!gone())archive()}
}
// comics and Internet Archive scans are pictures of pages, shown straight from their own sites
function framed(b){
  const shell=h('div','r-preview'),bar=h('div','r-pvbar'),view=h('div','r-pvview'),credit=h('a','');
  credit.target='_blank';credit.rel='noopener';
  if(b.comic){
    credit.textContent='Pepper & Carrot by David Revoy · CC BY 4.0 ↗';credit.href='https://www.peppercarrot.com/';
    view.classList.add('r-comic');view.tabIndex=0;
    let failed=0;
    for(let p=0;p<=b.pages;p++){const img=h('img');img.alt='Page '+p+' of '+b.title;img.loading=p<3?'eager':'lazy';
      img.onerror=()=>{img.remove();if(++failed===b.pages+1)view.prepend(h('p','',window.GUTENBERG?'These pages could not load. Try again later.':'Comic pages show on your live website, not in this preview.'))};
      img.src=window.comicPage(b,p);view.append(img)}
    const after=(window.COMICS||[])[(window.COMICS||[]).findIndex(c=>c.id===b.id)+1];
    if(after)view.append(btn('','Next episode ›','',()=>open(after,{onClose:done})));
  }else{
    credit.textContent='From the Internet Archive ↗';credit.href='https://archive.org/details/'+encodeURIComponent(b.ia);
    const f=h('iframe','');f.src='https://archive.org/embed/'+encodeURIComponent(b.ia);f.title=b.title;f.allowFullscreen=true;view.append(f);
  }
  bar.append(credit);shell.append(bar,view);root.classList.add('pv');
  bookEl.style.width=bookEl.style.height='';bookEl.classList.remove('spread');bookEl.replaceChildren(shell);
}
// textbooks are read on OpenStax's own site, so their large files cost us nothing
function onOpenStax(b){
  const card=h('div','r-info'),art=h('div','r-art'),text=h('div','r-facts'),links=h('div','r-links');
  art.append(h('span','',b.title));
  if(b.img){const img=h('img');img.alt='Cover of '+b.title;img.onerror=()=>img.remove();img.src=b.img;art.append(img)}
  const a=h('a','btn primary','Read free on OpenStax');a.href='https://openstax.org/details/books/'+encodeURIComponent(b.ox);a.target='_blank';a.rel='noopener';links.append(a);
  text.append(h('h2','',b.title),h('p','','OpenStax · '+(b.license||'Creative Commons')),h('p','r-why','This textbook is free. It opens on the OpenStax website.'),links);
  card.append(art,text);bookEl.style.width=bookEl.style.height='';bookEl.classList.remove('spread');bookEl.replaceChildren(card);
}
async function open(b,opts={}){
  const t=++token;back=root.hidden?document.activeElement:back;book=b;src=null;busy=false;zoom=baseZoom();pos=0;anchor=null;closeWheel();pick.textContent='Pages ▾';done=opts.onClose||null;opened=location.hash;
  root.hidden=false;document.body.classList.add('reading');const free=b.comic||b.ia;root.classList.toggle('info',!!(b.ol||b.ox||b.official||free));root.classList.remove('pv');title.textContent=b.title;by.textContent=b.author||'';bookEl.replaceChildren();where.textContent='';prev.disabled=next.disabled=true;note.textContent='Opening…';buttons();shut.focus({preventScroll:true});
  if(b.official){note.textContent='';return sorry(b)}
  if(free){note.textContent='';return framed(b)}
  if(b.ol||b.ox){note.textContent='';return(b.ox?onOpenStax:about)(b)}
  try{
    const s=await load(b);if(t!==token)return;
    if(s.pdf){const v=(await s.pdf.getPage(1)).getViewport({scale:1});s.aspect=v.width/v.height}
    await Promise.all(['400','700'].map(w=>document.fonts.load(w+' 16px Figtree'))).catch(()=>{});await document.fonts.ready;if(t!==token)return;
    src=s;measure();pos=b.missing?0:src.seek(s.key?read(s.key+b.id):read((s.pdf?'page-':'pos2-')+b.id)||read('pos2-'+b.id));if(spread)pos-=pos%2;
    note.textContent='';await show();if(t===token)await openCover(t);if(t===token)countPages();
  }catch(e){console.warn(e);if(t===token)note.textContent='This book could not be opened. Close it and try again.'}
}
function close(){
  if(root.hidden)return;token++;closeWheel();if(big){big=false;root.classList.remove('big');grow.textContent='⤢';if(ownFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});ownFull=false}root.hidden=true;document.body.classList.remove('reading');bookEl.replaceChildren();book=null;src=null;busy=false;
  const f=done;done=null;f&&f();if(back&&back.focus)back.focus({preventScroll:true});
}
async function resize(d){
  if(!src)return;if(busy){clearTimeout(rz);rz=setTimeout(()=>resize(d),300);return}
  const before=[W,H,spread,zoom].join();zoom=Math.min(1.8,Math.max(.64,zoom+d));if(d)save('zoom',zoom.toFixed(2));measure();
  if([W,H,spread,zoom].join()===before)return;closeWheel();
  // keep the same words in view however often the page size changes
  if(!src.pdf){anchor=anchor||src.mark();pos=src.seekFresh(anchor)}else src.relayout();if(spread)pos-=pos%2;await show();countPages();
}
let rz;addEventListener('resize',()=>{if(root.hidden||!src)return;clearTimeout(rz);rz=setTimeout(()=>resize(0),250)});
addEventListener('hashchange',()=>{if(!root.hidden&&location.hash!==opened){done=null;close()}});
addEventListener('keydown',e=>{if(root.hidden)return;
  if(!sheet.hidden){if(e.key==='Escape')closeWheel();return}
  if(e.key==='Escape'&&big){e.stopImmediatePropagation();return expand(false)}
  if(e.key==='ArrowRight'||e.key===' '&&e.target===document.body){e.preventDefault();flip(1)}if(e.key==='ArrowLeft'){e.preventDefault();flip(-1)}if(e.key==='Escape')close()});
let sx=null,sy=0;
stage.onpointerdown=e=>{sx=e.clientX;sy=e.clientY};
stage.onpointerup=e=>{
  if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))return flip(dx<0?1:-1);
  if(Math.abs(dx)<8&&Math.abs(dy)<8){if(!bookEl.contains(e.target))return big?undefined:close();const r=bookEl.getBoundingClientRect();flip(e.clientX>r.left+r.width*(spread?.5:.3)?1:-1)}
};
addEventListener('shelfchange',()=>{if(!root.hidden)buttons()});
window.Reader={open,close,get isOpen(){return!root.hidden},get current(){return book&&book.id}};
})();
