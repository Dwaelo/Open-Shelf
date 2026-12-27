// Browse by genre. Textbooks open here; other books open here when Project Gutenberg has them.
(()=>{
const hall=document.getElementById('hall');if(!hall||!window.hall)return;
const live=window.GUTENBERG,STAX=live?'/.netlify/functions/openstax':'';
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(cls,text,fn)=>{const b=h('button',cls,text);b.type='button';b.onclick=fn;return b};

let list=null;
window.textbooks=()=>{
  if(!list)list=(STAX?fetch(STAX+'?list').then(r=>{if(!r.ok)throw 0;return r.json()}):Promise.resolve(window.STAX_SAMPLES||[])).catch(e=>{list=null;throw e});
  return list;
};
const textbook=b=>({ox:b.slug,title:b.title,author:'OpenStax',license:b.license,img:b.cover});

const GENRES=[['Science','Science','science'],['Maths','Math','mathematics'],['Computing','Computer Science','computer_science'],['Business','Business','business'],['Social sciences','Social Sciences','social_sciences'],['Humanities','Humanities','humanities'],['Nursing','Nursing','nursing'],
  ['Fiction',null,'fiction'],['Science fiction',null,'science_fiction'],['Fantasy',null,'fantasy'],['Mystery',null,'mystery'],['Romance',null,'romance'],['History',null,'history'],['Biography',null,'biography'],['Poetry',null,'poetry'],['Children',null,'children'],['Comics',null,null]];

const open=btn('',  'Genres',()=>show(sheet.hidden));open.id='genresBtn';
const sheet=h('div');sheet.id='genres';sheet.hidden=true;
const top=h('p','g-top','Browse by genre'),x=btn('','×',()=>show(false));x.setAttribute('aria-label','Close');top.append(x);
const chips=h('div','g-chips'),out=h('div','g-list');sheet.append(top,chips,out);hall.append(open,sheet);
function show(on){sheet.hidden=!on;open.setAttribute('aria-expanded',on);if(on&&!out.childElementCount)pick(0)}

async function get(book){
  show(false);
  // a free copy we can open here beats a link elsewhere
  if(!book.ox&&!book.comic&&!book.ia&&live){
    try{
      const last=book.author.split(' ').pop(),res=await fetch(live+'?q='+encodeURIComponent((book.title+' '+last).slice(0,80)));
      const hit=res.ok&&(await res.json()).find(g=>g.title.toLowerCase().startsWith(book.title.toLowerCase())&&g.author.toLowerCase().endsWith(last.toLowerCase()));
      if(hit)return window.hall.add(hit);
    }catch(e){}
  }
  window.hall.add(book);
}
const row=(title,sub,book)=>{const b=btn('g-book',title,()=>get(book));b.append(h('small','',sub));
  const art=window.coverArt?coverArt(book):'';if(art){const i=h('img');i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src=art;b.prepend(i)}return b};
const head=t=>h('h4','',t),note=t=>h('p','g-note',t);

let asked=0;
async function pick(i){
  const [,stax,subject]=GENRES[i],mine=++asked;
  [...chips.children].forEach((c,k)=>{c.classList.toggle('on',k===i);c.setAttribute('aria-pressed',k===i)});
  out.replaceChildren();out.scrollTop=0;
  const textbooksBox=h('div'),others=h('div');out.append(textbooksBox,others);
  if(GENRES[i][0]==='Comics'){others.append(head('Free comics'),...(window.COMICS||[]).map(c=>row(c.title,c.author+' · CC BY 4.0',c)));return}
  if(stax){
    textbooksBox.append(note('Loading textbooks…'));
    window.textbooks().then(all=>{
      if(mine!==asked)return;const mineOnly=all.filter(b=>b.subjects.includes(stax)).sort((a,b)=>a.title.localeCompare(b.title));
      textbooksBox.replaceChildren(...(mineOnly.length?[head('Free textbooks'),...mineOnly.map(b=>row(b.title,'OpenStax · '+b.license,textbook(b)))]:[]));
    }).catch(()=>{if(mine===asked)textbooksBox.replaceChildren(note('The textbooks are not available right now.'))});
  }
  if(!live){others.append(note('On your live website, this also lists more books from Open Library.'));return}
  others.append(note('Loading more books…'));
  try{
    const res=await fetch('https://openlibrary.org/subjects/'+subject+'.json?limit=30');if(!res.ok)throw 0;const data=await res.json();if(mine!==asked)return;
    if(!data.works?.length){others.replaceChildren(note('No more books to show in this genre right now.'));return}
    others.replaceChildren(head('More '+GENRES[i][0].toLowerCase()+' books'),...(data.works||[]).map(w=>{
      const author=w.authors?.[0]?.name||'Unknown author';
      return row(w.title,author,{ol:w.key.replace('/works/',''),title:w.title,author,year:w.first_publish_year,cover:w.cover_id,access:w.public_scan?'public':w.lending_edition?'borrowable':''})}));
  }catch(e){if(mine===asked)others.replaceChildren(note('More books are not available right now.'))}
}
GENRES.forEach(([label],i)=>chips.append(btn('',label,()=>pick(i))));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden&&!Reader.isOpen)show(false)});
})();
