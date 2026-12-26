// Open Shelf: a first-person library. Books are arranged by title, A to Z.
(()=>{
const $=id=>document.getElementById(id),stage=$('hall');
if(!stage)return;
const fail=()=>{stage.classList.add('off');$('hallMsg').textContent='The 3D library cannot run on this device. Use the list below.'};
if(!window.THREE)return fail();

// Example titles so the hall is browsable before uploads. Set to false to hide them.
const SAMPLES=true;
const CLASSICS=`Aesop|Fables;Alcott, Louisa May|Little Women;Alighieri, Dante|The Divine Comedy;Aristotle|Nicomachean Ethics;Aurelius, Marcus|Meditations;Austen, Jane|Pride and Prejudice;Austen, Jane|Emma;Barrie, J. M.|Peter Pan;Baum, L. Frank|The Wizard of Oz;Brontë, Charlotte|Jane Eyre;Brontë, Emily|Wuthering Heights;Bunyan, John|The Pilgrim's Progress;Burnett, Frances Hodgson|The Secret Garden;Carroll, Lewis|Alice in Wonderland;Cervantes, Miguel de|Don Quixote;Chaucer, Geoffrey|The Canterbury Tales;Chekhov, Anton|The Lady with the Dog;Confucius|The Analects;Conrad, Joseph|Heart of Darkness;Darwin, Charles|On the Origin of Species;Defoe, Daniel|Robinson Crusoe;Descartes, René|Meditations on First Philosophy;Dickens, Charles|Great Expectations;Dickens, Charles|A Tale of Two Cities;Dostoevsky, Fyodor|Crime and Punishment;Douglass, Frederick|Narrative of a Life;Doyle, Arthur Conan|Sherlock Holmes;Du Bois, W. E. B.|The Souls of Black Folk;Dumas, Alexandre|The Count of Monte Cristo;Eliot, George|Middlemarch;Emerson, Ralph Waldo|Essays;Epictetus|The Enchiridion;Equiano, Olaudah|The Interesting Narrative;Flaubert, Gustave|Madame Bovary;Franklin, Benjamin|Autobiography;Freud, Sigmund|The Interpretation of Dreams;Gaskell, Elizabeth|North and South;Gibbon, Edward|Decline and Fall of Rome;Goethe, Johann Wolfgang von|Faust;Grimm, Brothers|Fairy Tales;Hardy, Thomas|Tess of the d'Urbervilles;Hawthorne, Nathaniel|The Scarlet Letter;Herodotus|The Histories;Homer|The Iliad;Homer|The Odyssey;Hugo, Victor|Les Misérables;Hume, David|A Treatise of Human Nature;Ibsen, Henrik|A Doll's House;Irving, Washington|The Sketch Book;James, Henry|The Portrait of a Lady;James, William|Pragmatism;Jerome, Jerome K.|Three Men in a Boat;Joyce, James|Dubliners;Kafka, Franz|The Metamorphosis;Kant, Immanuel|Critique of Pure Reason;Keats, John|Poems;Khayyam, Omar|The Rubaiyat;Kipling, Rudyard|The Jungle Book;Lao Tzu|Tao Te Ching;Locke, John|Two Treatises of Government;London, Jack|The Call of the Wild;Lucretius|On the Nature of Things;Machiavelli, Niccolò|The Prince;Melville, Herman|Moby-Dick;Mill, John Stuart|On Liberty;Milton, John|Paradise Lost;Montaigne, Michel de|Essays;Montgomery, L. M.|Anne of Green Gables;Nesbit, E.|The Railway Children;Newton, Isaac|Principia;Nietzsche, Friedrich|Thus Spoke Zarathustra;Nightingale, Florence|Notes on Nursing;Orczy, Baroness|The Scarlet Pimpernel;Ovid|Metamorphoses;Owen, Wilfred|Poems;Paine, Thomas|Common Sense;Plato|The Republic;Poe, Edgar Allan|Tales of Mystery;Pushkin, Alexander|Eugene Onegin;Quiller-Couch, Arthur|On the Art of Writing;Quincey, Thomas De|Confessions of an Opium-Eater;Rousseau, Jean-Jacques|The Social Contract;Rumi|The Masnavi;Ruskin, John|Unto This Last;Seneca|Letters from a Stoic;Shakespeare, William|Hamlet;Shakespeare, William|Sonnets;Shelley, Mary|Frankenstein;Smith, Adam|The Wealth of Nations;Stevenson, Robert Louis|Treasure Island;Stoker, Bram|Dracula;Sun Tzu|The Art of War;Swift, Jonathan|Gulliver's Travels;Thoreau, Henry David|Walden;Tolstoy, Leo|War and Peace;Tolstoy, Leo|Anna Karenina;Twain, Mark|Huckleberry Finn;Unamuno, Miguel de|Mist;Undset, Sigrid|Kristin Lavransdatter;Verne, Jules|Around the World in Eighty Days;Verne, Jules|Twenty Thousand Leagues;Virgil|The Aeneid;Voltaire|Candide;Washington, Booker T.|Up from Slavery;Wells, H. G.|The Time Machine;Wharton, Edith|The Age of Innocence;Wilde, Oscar|The Picture of Dorian Gray;Wollstonecraft, Mary|A Vindication of the Rights of Woman;Woolf, Virginia|Mrs Dalloway;Xenophon|Anabasis;Yeats, W. B.|Poems;Yonge, Charlotte|The Daisy Chain;Zitkala-Ša|American Indian Stories;Zola, Émile|Germinal`
 .split(';').map(s=>{const [a,t]=s.split('|'),[last,first]=a.split(', ');return{title:t,author:first?first+' '+last:last,sort:last,sample:true,id:'s-'+t+last}});

const GUIDE={id:'guide',title:'Welcome to Open Shelf',author:'Open Shelf',blocks:[{h:true,t:'Welcome'},{t:'This is a book you can flip through. Tap the right page, swipe, or press the arrow keys to turn it. Tap the left page to go back.'},{h:true,t:'Finding a book'},{t:'Search by title or author and you will be walked to the shelf. Books are arranged by title from A to Z: A to M on one side of the hall, N to Z on the other. A, An and The at the start of a title are skipped.'},{h:true,t:'Walking about'},{t:'On a computer, use the arrow keys or W A S D and drag to look around. On a phone, push the round control to walk, drag to look, or tap the floor to go there.'},{h:true,t:'Your own shelf'},{t:'Sign in to keep favourites, save books for later and mark the ones you have finished. The library remembers your page on this device.'},{h:true,t:'Missing something?'},{t:'Ask for it from the Request page. Happy reading.'}]};
// Gutenberg books need the site's own server function, so they are off in the preview
window.GUTENBERG=window.CONFIG&&window.CONFIG.url?'/.netlify/functions/gutenberg':'';
const T=THREE,L=6.4,BAYS=13,END=-BAYS*L,EYE=2.3,AZ='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FONT='-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Figtree,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('hallCanvas'),antialias:true,powerPreference:'high-performance'})}catch(e){return fail()}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
const scene=new T.Scene();scene.background=new T.Color('#1c1009');scene.fog=new T.Fog('#2a170c',26,92);
const camera=new T.PerspectiveCamera(68,1,.1,200);camera.rotation.order='YXZ';
scene.add(new T.HemisphereLight('#ffe6bd','#3a1f10',.85));
const sun=new T.DirectionalLight('#ffd9a0',.45);sun.position.set(3,12,8);scene.add(sun);
const torch=new T.PointLight('#ffcf8f',.55,16,1.6);scene.add(torch);

let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function tex(w,h,draw,rx=1,ry=1){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t;
}
const grain=(g,w,h,base,n,vertical)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,200,140'},${.03+rnd()*.07})`;
  vertical?g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,30+rnd()*90):g.fillRect(rnd()*w,rnd()*h,30+rnd()*90,1+rnd()*2)}};
const woodTex=tex(256,256,(g,w,h)=>grain(g,w,h,'#4a2713',500,true));
const wood=new T.MeshLambertMaterial({map:woodTex}),dark=new T.MeshLambertMaterial({color:'#2a150a'}),
  brass=new T.MeshPhongMaterial({color:'#b98a38',shininess:80,specular:'#ffe7b0'}),green=new T.MeshPhongMaterial({color:'#1d5c43',emissive:'#1c5b3f',shininess:60});
function box(w,h,d,x,y,z,mat=wood,parent=scene){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m}

// floor, rug, walls, ceiling
const floorTex=tex(512,512,(g,w,h)=>{grain(g,w,h,'#5a3318',700,false);g.strokeStyle='rgba(20,8,2,.55)';g.lineWidth=3;
  for(let y=0;y<=h;y+=64){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();for(let x=(y/64%3)*90;x<w;x+=270){g.beginPath();g.moveTo(x,y);g.lineTo(x,y+64);g.stroke()}}},6,22);
const floor=new T.Mesh(new T.PlaneGeometry(28,-END+20),new T.MeshPhongMaterial({map:floorTex,shininess:35,specular:'#3b2414'}));
floor.rotation.x=-Math.PI/2;floor.position.set(0,0,END/2+2);scene.add(floor);
const rugTex=tex(256,256,(g,w,h)=>{g.fillStyle='#6b1d12';g.fillRect(0,0,w,h);g.fillStyle='#c99a45';g.fillRect(14,0,6,h);g.fillRect(w-20,0,6,h);g.fillStyle='#1f3f3a';g.fillRect(26,0,14,h);g.fillRect(w-40,0,14,h);
  g.strokeStyle='rgba(230,185,100,.55)';g.lineWidth=3;g.beginPath();g.moveTo(w/2,20);g.lineTo(w-70,h/2);g.lineTo(w/2,h-20);g.lineTo(70,h/2);g.closePath();g.stroke()},1,18);
const rug=new T.Mesh(new T.PlaneGeometry(3.4,-END+6),new T.MeshLambertMaterial({map:rugTex}));rug.rotation.x=-Math.PI/2;rug.position.set(0,.01,END/2+2);scene.add(rug);
const ceilTex=tex(256,256,(g,w,h)=>{g.fillStyle='#6a4526';g.fillRect(0,0,w,h);g.strokeStyle='#2c170a';g.lineWidth=20;g.strokeRect(0,0,w,h);g.strokeStyle='#c59a55';g.lineWidth=4;g.strokeRect(38,38,w-76,h-76);
  g.fillStyle='#8a5d31';g.fillRect(56,56,w-112,h-112);g.fillStyle='#d9ae62';g.beginPath();g.arc(w/2,h/2,14,0,7);g.fill()},14,30);
const vault=new T.Mesh(new T.CylinderGeometry(13.6,13.6,-END+20,32,1,true,-Math.PI/2,Math.PI),new T.MeshLambertMaterial({map:ceilTex,side:T.BackSide,emissive:'#24140a'}));
vault.rotation.x=-Math.PI/2;vault.scale.z=.5;vault.position.set(0,10.6,END/2+2);scene.add(vault);
for(const s of [-1,1])box(.4,11,-END+20,s*13.75,5.5,END/2+2,dark);
for(let k=0;k<=BAYS;k++){const rib=new T.Mesh(new T.TorusGeometry(13.3,.22,6,40,Math.PI),wood);rib.scale.y=.5;rib.position.set(0,10.6,-k*L);scene.add(rib)}

const blockers=[]; // posts and walkways that stand in front of shelves
// bookcases: a "face" is a wall of shelves. o = origin of its left end, u = direction along it, n = direction it faces
const faces=[],ROWS=[.3,1.2,2.1,3,3.9,4.8];
function face(ox,oz,ux,uz,nx,nz,width,rows,info){faces.push({ox,oz,ux,uz,nx,nz,width,rows,...info})}
for(const s of [-1,1]){
  for(let k=0;k<=BAYS;k++){
    const z=-k*L;
    box(8,6,.12,s*9,3,z);                                   // back board
    for(const y of [.14,1.1,2,2.9,3.8,4.7,5.65])box(8,.09,1,s*9,y,z);
    for(const x of [5.05,7.7,10.35,12.95])box(.12,5.9,1.02,s*x,2.95,z);
    box(8.3,.35,1.25,s*9,5.95,z);box(8.1,.12,1.1,s*9,.06,z,dark);
    blockers.push(box(.62,10.8,1.3,s*5,5.4,z));box(.8,.35,1.45,s*5,6.15,z,dark);box(.8,.5,1.45,s*5,.25,z,dark);box(.66,.12,1.34,s*5,10,z,brass);
  }
  for(let i=0;i<BAYS;i++){
    const bay=(s<0?0:13)+i,near=-i*L-.5,far=-(i+1)*L+.5,x0=s<0?-12.9:5.1;
    face(x0,near,1,0,0,-1,7.8,ROWS,{bay,which:'near'});
    face(x0,far,1,0,0,1,7.8,ROWS,{bay,which:'far'});
    face(s*13.5,-i*L-.6,0,-1,-s,0,L-1.2,ROWS,{});            // end of aisle
    for(const y of [.14,1.1,2,2.9,3.8,4.7,5.65])box(.55,.09,L-1.2,s*13.35,y,-(i+.5)*L);
    face(s*13.45,-i*L-.7,0,-1,-s,0,L-1.4,[6.75,7.65,8.55,9.45],{});   // upper gallery
    for(const y of [6.66,7.56,8.46,9.36,10.3])box(.55,.09,L-1.3,s*13.35,y,-(i+.5)*L);
  }
  // entrance lobby and far wall, so no shelf stands empty
  const x0=s<0?-12.9:5.1;
  face(x0,.5,1,0,0,1,7.8,ROWS,{});face(x0,END-.5,1,0,0,-1,7.8,ROWS,{});
  face(s*13.5,9.6,0,-1,-s,0,8.8,ROWS,{});
  for(const y of [.14,1.1,2,2.9,3.8,4.7,5.65])box(.55,.09,8.9,s*13.35,y,5.2);
  blockers.push(box(2.2,.22,-END,s*12.3,6.42,END/2,dark));                  // gallery walkway and railing
  box(.09,.09,-END,s*11.25,7.55,END/2,brass);
  for(let z=-.4;z>END;z-=.8)box(.05,1.05,.05,s*11.25,7,z,brass);
}
// rolling ladders
function ladder(x,z,lean,h=5.6){
  const g=new T.Group(),run=1.15;g.position.set(x,0,z);g.rotation.y=lean;
  const tilt=Math.atan2(run,h),len=Math.hypot(run,h);
  for(const dx of [-.36,.36]){const r=box(.09,len,.1,dx,h/2,run/2,wood,g);r.rotation.x=-tilt;const w=new T.Mesh(new T.CylinderGeometry(.11,.11,.08,12),brass);w.rotation.z=Math.PI/2;w.position.set(dx,.11,run);g.add(w);
    const hook=new T.Mesh(new T.TorusGeometry(.14,.03,6,12,Math.PI),brass);hook.position.set(dx,h,0);hook.rotation.y=Math.PI/2;g.add(hook)}
  for(let y=.4;y<h-.2;y+=.42)box(.72,.05,.16,0,y,run*(1-y/h),wood,g);
  scene.add(g);
}
for(const s of [-1,1])for(let i=0;i<BAYS;i++){
  const near=-i*L-.52,far=-(i+1)*L+.52,even=(i+(s>0?1:0))%2===0;
  ladder(s*6.3,even?far:near,even?0:Math.PI);
  box(8,.06,.06,s*9,5.35,even?far+.12:near-.12,brass);
}
// reading tables, lamps and chandeliers
const glowTex=tex(128,128,(g,w)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,225,160,.95)');r.addColorStop(.25,'rgba(255,190,100,.4)');r.addColorStop(1,'rgba(255,160,60,0)');g.fillStyle=r;g.fillRect(0,0,w,w)});
const glowMat=new T.SpriteMaterial({map:glowTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true});
const poolMat=new T.MeshBasicMaterial({map:glowTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.28});
function glow(x,y,z,s){const p=new T.Sprite(glowMat);p.position.set(x,y,z);p.scale.set(s,s,1);scene.add(p)}
function pool(x,z,s){const p=new T.Mesh(new T.PlaneGeometry(s,s),poolMat);p.rotation.x=-Math.PI/2;p.position.set(x,.03,z);scene.add(p)}
const tables=[];
for(let k=1;k<BAYS;k++)for(const s of [-1,1]){
  if((k+(s>0?1:0))%2)continue;
  const x=s*3.3,z=-k*L;tables.push([x,z]);
  box(1.3,.12,2.3,x,1.02,z);for(const dx of [-.55,.55])for(const dz of [-1,1])box(.12,1,.12,x+dx,.5,z+dz,dark);
  box(.05,.42,.05,x,1.28,z,brass);const shade=new T.Mesh(new T.CylinderGeometry(.14,.3,.22,16),green);shade.position.set(x,1.55,z);scene.add(shade);
  box(.5,.09,.7,x-.2,1.13,z+.6,new T.MeshLambertMaterial({color:'#7a2618'}));box(.42,.08,.6,x-.18,1.21,z+.62,new T.MeshLambertMaterial({color:'#1f3f5a'}));
  glow(x,1.45,z,1.8);pool(x,z,4.5);
}
for(let i=1;i<BAYS;i+=2){
  const z=-i*L-L/2,ring=new T.Mesh(new T.TorusGeometry(1.1,.07,8,32),brass);ring.rotation.x=Math.PI/2;ring.position.set(0,9.2,z);scene.add(ring);
  box(.04,8,.04,0,13.3,z,brass);for(let a=0;a<8;a++){const x=Math.cos(a*Math.PI/4)*1.1,dz=Math.sin(a*Math.PI/4)*1.1;box(.06,.28,.06,x,9.4,z+dz,brass);glow(x,9.65,z+dz,.9)}
  glow(0,9,z,6);pool(0,z,9);
}
// far window and entrance doors
const winTex=tex(512,768,(g,w,h)=>{const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#ffe9bd');sky.addColorStop(.6,'#f2a457');sky.addColorStop(1,'#8a3d1c');g.fillStyle=sky;
  g.beginPath();g.moveTo(0,h);g.lineTo(0,w/2);g.arc(w/2,w/2,w/2,Math.PI,0);g.lineTo(w,h);g.fill();g.strokeStyle='#2a150a';g.lineWidth=12;g.stroke();
  for(let x=128;x<w;x+=128){g.beginPath();g.moveTo(x,20);g.lineTo(x,h);g.stroke()}for(let y=256;y<h;y+=128){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
  for(let a=Math.PI;a<=Math.PI*2;a+=Math.PI/6){g.beginPath();g.moveTo(w/2,w/2);g.lineTo(w/2+Math.cos(a)*w/2,w/2+Math.sin(a)*w/2);g.stroke()}g.beginPath();g.arc(w/2,w/2,90,0,7);g.stroke()});
const win=new T.Mesh(new T.PlaneGeometry(9,13.5),new T.MeshBasicMaterial({map:winTex,transparent:true,fog:false}));win.position.set(0,7.8,END-3.9);scene.add(win);
glow(0,8,END-2,22);box(28,18,.4,0,9,END-4.2,dark);box(28,18,.4,0,9,10.2,dark);
for(const s of [-1,1]){box(2.1,6.4,.15,s*1.1,3.2,9.9);box(.12,.5,.12,s*.2,3,9.78,brass);box(5,.3,.7,0,6.7,9.7,dark)}
// dust in the light
const dust=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:'#ffdca0',size:.035,transparent:true,opacity:.6,depthWrite:false}));
{const a=[];for(let i=0;i<900;i++)a.push((rnd()-.5)*10,rnd()*9,8+rnd()*(END-10));dust.geometry.setAttribute('position',new T.Float32BufferAttribute(a,3))}scene.add(dust);

// section signs
function signTex(letter){return tex(256,320,(g,w,h)=>{g.fillStyle='#241208';g.fillRect(0,0,w,h);g.strokeStyle='#d5a85a';g.lineWidth=10;g.strokeRect(12,12,w-24,h-24);g.fillStyle='#ffe7b5';g.textAlign='center';
  g.font=`700 190px ${FONT}`;g.fillText(letter,w/2,220);g.font=`600 30px ${FONT}`;g.fillStyle='#d5a85a';g.fillText('AUTHORS',w/2,276)})}
const signs=[];
for(let i=0;i<26;i++){
  const s=i<13?-1:1,z=-(i%13)*L,m=new T.MeshBasicMaterial({map:signTex(AZ[i]),side:T.DoubleSide});
  const blade=new T.Mesh(new T.PlaneGeometry(.9,1.12),m);blade.position.set(s*4.1,4.2,z-.66);scene.add(blade);box(.5,.05,.05,s*4.5,4.82,z-.66,brass);
  const over=new T.Mesh(new T.PlaneGeometry(1.4,1.75),m);over.position.set(s*5.15,6.7,z-L/2);over.rotation.y=-s*Math.PI/2;scene.add(over);box(.08,.08,L,s*5,7.65,z-L/2,brass);
  blade.userData.letter=over.userData.letter=i;signs.push(blade,over);
}

// the thousands of background books, drawn in one go
const spineTex=tex(64,256,(g,w,h)=>{g.fillStyle='#e8e0d4';g.fillRect(0,0,w,h);const s=g.createLinearGradient(0,0,w,0);s.addColorStop(0,'rgba(0,0,0,.55)');s.addColorStop(.3,'rgba(0,0,0,0)');s.addColorStop(.75,'rgba(0,0,0,.05)');s.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=s;g.fillRect(0,0,w,h);
  g.fillStyle='#e9b85c';for(const y of [18,30,206,222])g.fillRect(0,y,w,5);g.fillStyle='rgba(60,30,10,.55)';g.fillRect(8,54,48,70);g.fillStyle='#e9b85c';for(let y=66;y<116;y+=14)g.fillRect(15,y,34,4)});
const HUES=['#8c2f1c','#5e1f17','#23503d','#1f3c5c','#7a5420','#5a2440','#a5702c','#3c2a1e','#2f5a5e','#9b8259','#6e3b1d','#404a22'];
let fill=null,spines=[],shelfRows=[];
function fillBooks(reserved){
  dropPulled();spines=[];shelfRows=faces.map(f=>f.rows.map(()=>[]));
  const counted=Array(26).fill(0);
  if(fill){scene.remove(fill);fill.geometry.dispose()}
  seed=99;const list=[];
  faces.forEach((f,fi)=>f.rows.forEach((y,ri)=>{
    let u=.08;
    while(u<f.width-.2){
      const w=.09+rnd()*.11,h=.5+rnd()*.28;
      const clash=(reserved[fi+':'+ri]||[]).some(c=>u+w>c-.14&&u<c+.14);
      if(!clash&&rnd()>.025){
        // every spine is a book: it is filed under its section's letter and numbered along the shelf
        const mz=f.oz+f.uz*f.width/2,mx=f.ox+f.ux*f.width/2,letter=f.bay??(mx<0?0:13)+Math.min(BAYS-1,Math.max(0,Math.floor(-mz/L)));
        const sp={f,i:list.length,u0:u,u1:u+w,w,h,y,letter,k:counted[letter]++};
        spines.push(sp);shelfRows[fi][ri].push(sp);
        list.push([f,u+w/2,y,w,h,rnd()]);
      }
      u+=clash?.05:w+.008;
    }
  }));
  const geo=new T.BoxGeometry(1,1,1),mat=new T.MeshLambertMaterial({map:spineTex});
  fill=new T.InstancedMesh(geo,mat,list.length);const o=new T.Object3D(),c=new T.Color();
  list.forEach(([f,u,y,w,h,r],i)=>{
    const deep=f.ux?.34:.3;
    o.position.set(f.ox+f.ux*u-f.nx*(deep/2+.03*r),y+h/2,f.oz+f.uz*u-f.nz*(deep/2+.03*r));
    o.rotation.y=Math.atan2(f.nx,f.nz);o.scale.set(w,h,deep);o.updateMatrix();fill.setMatrixAt(i,o.matrix);
    fill.setColorAt(i,c.set(HUES[(r*997|0)%HUES.length]).multiplyScalar(.75+r*.6));
    Object.assign(spines[i],{deep,colour:'#'+c.getHexString(),home:o.position.clone(),turn:o.rotation.y,matrix:o.matrix.clone()});
  });
  scene.add(fill);
}

// which book each spine is. A section's titles are fetched the first time you come near it.
const shelfLists={},loading={};
function need(l){
  if(shelfLists[l])return Promise.resolve(shelfLists[l]);
  if(loading[l])return loading[l];
  const live=window.GUTENBERG;
  const get=live?fetch(live+'?shelf='+AZ[l]).then(r=>{if(!r.ok)throw 0;return r.json()}).then(rows=>rows.map(([id,title,author,language])=>({id:'pg-'+id,pg:id,title,author,language})))
    // the preview cannot reach Gutenberg, so it repeats the example titles
    :Promise.resolve().then(()=>{const own=CLASSICS.filter(b=>letterOf(b)===l);return own.length?own:CLASSICS});
  return loading[l]=get.then(list=>{if(!list.length)throw 0;return shelfLists[l]=[...list].sort((a,b)=>shelfName(a).localeCompare(shelfName(b)))})
    .finally(()=>delete loading[l]);
}
const bookOn=sp=>{const list=shelfLists[sp.letter];return list&&list[sp.k%list.length]};

// the spine under the pointer, worked out from the shelf it crosses
function spineAt(){
  const o=ray.ray.origin,d=ray.ray.direction;let best=null,near=1e9;
  for(let fi=0;fi<faces.length;fi++){
    const f=faces[fi],facing=d.x*f.nx+d.z*f.nz;if(facing>-1e-5)continue;
    const t=((f.ox-o.x)*f.nx+(f.oz-o.z)*f.nz)/facing;if(t<=0||t>=near)continue;
    const u=(o.x+d.x*t-f.ox)*f.ux+(o.z+d.z*t-f.oz)*f.uz,y=o.y+d.y*t;
    if(u<0||u>f.width||y<f.rows[0]||y>f.rows[f.rows.length-1]+.9)continue;
    near=t;best={fi,u,y};
  }
  if(!best)return null;
  let ri=faces[best.fi].rows.length-1;while(ri>0&&faces[best.fi].rows[ri]>best.y)ri--;
  const sp=shelfRows[best.fi][ri].find(q=>best.u>=q.u0&&best.u<=q.u1&&best.y<=q.y+q.h);
  return sp?{sp,distance:near}:null;
}

// a clicked spine becomes a book of its own until it is put back
let pulled=[],pending=null;
const gone=new T.Matrix4().makeScale(0,0,0);
function pull(sp,b){
  const already=pulled.find(m=>m.userData.spine===sp);if(already)return already;
  const lea=new T.MeshLambertMaterial({color:sp.colour});
  const spine=new T.MeshLambertMaterial({map:spineFor(b,sp.colour),emissive:'#332211'}),cover=new T.MeshLambertMaterial({map:coverFor(b,sp.colour),emissive:'#2a1c10'});
  const m=new T.Mesh(bookGeo,[cover,lea,pages,lea,spine,pages]);
  const rest=new T.Vector3(sp.w/.17,sp.h/.78,sp.deep/.5);
  m.position.copy(sp.home);m.rotation.y=sp.turn;m.scale.copy(rest);
  m.userData={book:b,letter:sp.letter,n:{x:sp.f.nx,z:sp.f.nz},home:sp.home.clone(),turn:sp.turn,rest,spine:sp};
  fill.setMatrixAt(sp.i,gone);fill.instanceMatrix.needsUpdate=true;
  scene.add(m);pulled.push(m);return m;
}
function unpull(m){
  const sp=m.userData.spine;fill.setMatrixAt(sp.i,sp.matrix);fill.instanceMatrix.needsUpdate=true;
  scene.remove(m);for(const x of new Set(m.material))if(x!==pages){x.map&&x.map.dispose();x.dispose()}
}
function dropPulled(){for(const m of pulled){if(held===m)held=null;unpull(m)}pulled=[];pending=null}
function choose(sp,distance){
  const open=()=>{
    const b=bookOn(sp);if(!b)return;
    const m=pull(sp,b),u=m.userData,f=sp.f;
    // walk over to a far shelf; high and end-wall books simply float down to you
    if(distance<4.5||sp.y>5.5||f.oz>0&&f.ux||f.oz<END&&f.ux)return take(m);
    pending=m;goBook(m);
  };
  if(bookOn(sp))return open();
  say('Finding that book…');
  need(sp.letter).then(()=>{say('');open()},()=>say('Could not load this shelf just now. Try again in a moment.'));
}

// real and example books, placed by title
const surname=b=>{if(b.sort)return b.sort;const a=String(b.author||'').trim();return a.includes(',')?a.split(',')[0]:a.split(/\s+/).pop()||b.title};
// as libraries do, "The Time Machine" is filed under T for Time
const shelfName=b=>String(b.title||'').trim().replace(/^(the|an?)\s+(?=\S)/i,'');
const letterOf=b=>{const c=shelfName(b).normalize('NFD').toUpperCase().match(/[A-Z]/);return c?AZ.indexOf(c[0]):0};
const coverURL=b=>b.coverId&&/^[\w-]+$/.test(b.coverId)?'/_blob/'+b.coverId:b.cover_path&&typeof fileUrl==='function'?fileUrl('covers',b.cover_path):'';
function wrap(g,text,x,y,max,lh){let line='';for(const word of text.split(/\s+/)){if(line&&g.measureText(line+' '+word).width>max){g.fillText(line,x,y);y+=lh;line=word}else line=line?line+' '+word:word}g.fillText(line,x,y);return y}
function spineFor(b,col){return tex(96,448,(g,w,h)=>{g.fillStyle=col;g.fillRect(0,0,w,h);g.fillStyle='#f3cf7e';for(const y of [14,28,h-34,h-20])g.fillRect(0,y,w,6);
  g.save();g.translate(w/2,h/2);g.rotate(Math.PI/2);g.textAlign='center';g.fillStyle='#fff3d6';let s=44;const t=b.title.length>30?b.title.slice(0,28)+'…':b.title;do{g.font=`700 ${s}px ${FONT}`;s-=2}while(g.measureText(t).width>h-90&&s>18);g.fillText(t,0,s*.35);g.restore()})}
function coverFor(b,col){return tex(358,512,(g,w,h)=>{g.fillStyle=col;g.fillRect(0,0,w,h);g.strokeStyle='#f3cf7e';g.lineWidth=6;g.strokeRect(20,20,w-40,h-40);g.lineWidth=2;g.strokeRect(34,34,w-68,h-68);
  g.textAlign='center';g.fillStyle='#fff3d6';g.font=`700 44px ${FONT}`;wrap(g,b.title,w/2,150,w-100,52);g.font=`500 28px ${FONT}`;g.fillStyle='#f3cf7e';wrap(g,b.author||'Unknown author',w/2,h-110,w-90,34)})}
let catalog=[],meshes=[],dataKey=null,reserved={},used={},real=[];
const found=[]; // Gutenberg books people have searched for in this visit
const leather={},pages=new T.MeshLambertMaterial({color:'#e8d8b4'}),bookGeo=new T.BoxGeometry(.17,.78,.5);
function place(b){
    const bay=letterOf(b),n=used[bay]=(used[bay]??-1)+1,side=Math.floor(n/70)%2?'near':'far';
    const fi=faces.findIndex(f=>f.bay===bay&&f.which===side),f=faces[fi],ri=[2,1,3,4,0][Math.floor((n%70)/14)],col=n%14;
    // read left to right from where the visitor stands
    const u=side==='far'?2.4+col*.19:f.width-2.4-col*.19;
    (reserved[fi+':'+ri]||=[]).push(u);
    const colour=HUES[(n*5+bay*3)%HUES.length];
    leather[colour]||=new T.MeshLambertMaterial({color:colour});
    const spine=new T.MeshLambertMaterial({map:spineFor(b,colour),emissive:'#332211'}),cover=new T.MeshLambertMaterial({map:coverFor(b,colour),emissive:'#2a1c10'});
    const m=new T.Mesh(bookGeo,[cover,leather[colour],pages,leather[colour],spine,pages]);
    m.position.set(f.ox+f.ux*u-f.nx*.19,f.rows[ri]+.4,f.oz+f.nz*-.19);m.rotation.y=f.nz>0?0:Math.PI;
    m.userData={book:b,letter:bay,n:{x:f.nx,z:f.nz},home:m.position.clone(),turn:m.rotation.y,u};
    scene.add(m);meshes.push(m);
    return m;
}
function arrange(){
  real=[];try{real=books.filter(b=>b&&typeof b.title==='string')}catch(e){}
  const key=(typeof loaded!=='undefined'&&loaded)+JSON.stringify(real.map(b=>[b.id,b.title,b.author,b.coverId,b.cover_path]));
  if(key===dataKey)return;dataKey=key;
  close(true);for(const m of meshes){scene.remove(m);m.material.forEach(x=>{if(x.map){x.map.dispose();x.dispose()}})}meshes=[];
  const have=new Set(real.map(b=>b.title.toLowerCase()));
  catalog=[GUIDE,...real,...(SAMPLES?CLASSICS.filter(b=>!have.has(b.title.toLowerCase())):[]),...found];
  reserved={};used={};
  [...catalog].sort((a,b)=>shelfName(a).localeCompare(shelfName(b))).forEach(place);
  fillBooks(reserved);search();
}

// walking
const pos={x:0,z:6},keys=new Set();let yaw=0,pitch=.07,path=null,held=null,fov=0;
function walkable(x,z){
  if(Math.abs(x)<4.45)return z<9&&z>END-2.8&&!tables.some(([tx,tz])=>Math.abs(x-tx)<.95&&Math.abs(z-tz)<1.45);
  if(Math.abs(x)>12.4||z>0||z<END)return false;
  return Math.abs(z-Math.round(z/L)*L)>1;
}
const bayZ=z=>-(Math.min(BAYS-1,Math.max(0,Math.floor(-z/L)))+.5)*L;
const turnTo=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
function route(x,z){
  const pts=[[pos.x,pos.z]],inAisle=Math.abs(pos.x)>4.4;
  if(inAisle&&(bayZ(pos.z)!==bayZ(z)||Math.sign(x)!==Math.sign(pos.x)||Math.abs(x)<4.4))pts.push([pos.x,bayZ(pos.z)],[0,bayZ(pos.z)]);
  else if(!inAisle)pts.push([0,pos.z]);
  if(Math.abs(x)>4.4){if(!inAisle||pts.length>1&&pts[pts.length-1][0]===0)pts.push([0,bayZ(z)]);pts.push([x,bayZ(z)])}else pts.push([0,z]);
  pts.push([x,z]);
  return pts.filter((p,i)=>!i||Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])>.05);
}
function go(x,z,face,tilt,done){
  close();const pts=route(x,z),lens=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1])),total=lens.reduce((a,b)=>a+b,0);
  path={pts,lens,total,t:0,dur:calm?0:Math.min(4.8,Math.max(.9,total/17)),face,tilt,done};
  $('skip').hidden=calm;
}
function along(d){const {pts,lens}=path;let i=0;while(i<lens.length-1&&d>lens[i])d-=lens[i++];const k=lens[i]?Math.min(1,d/lens[i]):1;return[pts[i][0]+((pts[i+1]||pts[i])[0]-pts[i][0])*k,pts[i][1]+((pts[i+1]||pts[i])[1]-pts[i][1])*k]}
function fly(dt){
  path.t=Math.min(1,path.t+(path.dur?dt/path.dur:1));
  const t=path.t,e=t*t*(3-2*t),d=e*path.total,[x,z]=along(d),[ax,az]=along(Math.min(path.total,d+2.2));
  pos.x=x;pos.z=z;
  const near=path.face!=null&&path.total-d<3;
  if(near)yaw=turnTo(yaw,path.face,Math.min(1,dt*7));else if(Math.hypot(ax-x,az-z)>.2)yaw=turnTo(yaw,Math.atan2(-(ax-x),-(az-z)),Math.min(1,dt*8));
  pitch+=((near?path.tilt:.04)-pitch)*Math.min(1,dt*6);
  if(t===1){if(path.face!=null){yaw=path.face;pitch=path.tilt}const done=path.done;path=null;$('skip').hidden=true;done&&done()}
}
function goLetter(i){
  const s=i<13?-1:1;$('results').hidden=true;
  go(s*6,-(i%13+.5)*L,0,.05,()=>say('Section '+AZ[i]+'. Look along the shelves on both sides.'));
}
function goBook(m){
  const u=m.userData,h=u.home;$('results').hidden=true;$('find').blur();
  say('Walking to section '+AZ[u.letter]+'…');
  go(h.x+u.n.x*1.9,h.z+u.n.z*1.9,Math.atan2(u.n.x,u.n.z),Math.atan2(h.y-EYE,2),()=>take(m));
}
function take(m){
  if(held===m&&Reader.isOpen)return;
  held=m;const u=m.userData,b=u.book;say('');
  const url=coverURL(b);
  if(url&&!u.covered){u.covered=true;new T.TextureLoader().setCrossOrigin('anonymous').load(url,t=>{m.material[0].map.dispose();m.material[0].map=t;m.material[0].needsUpdate=true})}
  setTimeout(()=>{if(held===m)Reader.open(b,{onClose:()=>{if(held===m)held=null}})},calm?0:650);
}
function close(instant){if(held){const m=held;held=null;if(instant)m.position.copy(m.userData.home)}}
function say(t){$('hallMsg').textContent=t}
$('skip').onclick=()=>{if(path)path.t=.999};

// search, A to Z strip and map
let asked=0,timer=null;
function option(title,sub,onclick){const e=document.createElement('button'),s=document.createElement('small');e.type='button';e.textContent=title;s.textContent=sub;e.append(s);e.onclick=onclick;return e}
const note=t=>{const p=document.createElement('p');p.textContent=t;return p};
const lastName=a=>String(a||'').split(' ').pop().toLowerCase();
function shelve(g){
  const same=meshes.find(m=>{const b=m.userData.book;return b.title.toLowerCase()===g.title.toLowerCase()&&surname(b).toLowerCase()===lastName(g.author)});
  if(same){if(g.id&&same.userData.book.sample)same.userData.book.pg=g.id;return same}
  const b=g.ox?{id:'ox-'+g.ox,ox:g.ox,title:g.title,author:g.author,license:g.license}:g.ol?{id:'ol-'+g.ol,ol:g.ol,title:g.title,author:g.author,year:g.year,cover:g.cover,access:g.access}:{id:'pg-'+g.id,pg:g.id,title:g.title,author:g.author,language:g.language};
  found.push(b);catalog.push(b);const m=place(b);fillBooks(reserved);return m;
}
// Open Library's catalogue: every book they list, free to read or not
async function openLibrary(q){
  const live=window.GUTENBERG;
  if(!live)return(window.OL_SAMPLES||[]).filter(g=>q.split(/\s+/).every(w=>(g.title+' '+g.author).toLowerCase().includes(w)));
  const res=await fetch('https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,first_publish_year,cover_i,ebook_access&q='+encodeURIComponent(q));
  if(!res.ok)throw 0;
  return(await res.json()).docs.filter(d=>d.title&&d.key).map(d=>({ol:d.key.replace('/works/',''),title:d.title,author:(d.author_name||[])[0]||'Unknown author',year:d.first_publish_year,cover:d.cover_i,access:d.ebook_access}));
}
function search(){
  const q=$('find').value.trim().toLowerCase(),box=$('results');
  clearTimeout(timer);const mine=++asked;
  if(!q){box.hidden=true;return}
  const hits=meshes.filter(m=>(m.userData.book.title+' '+m.userData.book.author).toLowerCase().includes(q))
    .sort((a,b)=>!!a.userData.book.sample-!!b.userData.book.sample||a.userData.book.title.localeCompare(b.userData.book.title)).slice(0,6);
  box.replaceChildren(...hits.map(m=>{const b=m.userData.book;return option(b.title,(b.author||'Unknown author')+' · Section '+AZ[m.userData.letter],()=>{$('find').value=b.title;goBook(m)})}));
  box.hidden=false;
  const PG=window.GUTENBERG;
  if(q.length<3){if(!hits.length)box.append(note('Keep typing…'));return}
  const wait=note('Searching more books…');box.append(wait);
  timer=setTimeout(async()=>{
    const key=g=>g.title.toLowerCase()+'|'+lastName(g.author),seen=new Set(hits.map(m=>key(m.userData.book)));
    const add=(list,label,max)=>{const more=list.filter(g=>!seen.has(key(g))&&seen.add(key(g))).slice(0,max);
      wait.before(...more.map(g=>option(g.title,g.author+' · '+label(g),()=>{$('find').value=g.title;goBook(shelve(g))})));return more.length};
    const free=PG?fetch(PG+'?q='+encodeURIComponent(q)).then(r=>{if(!r.ok)throw 0;return r.json()}):Promise.resolve([]),listed=openLibrary(q);
    free.catch(()=>{});listed.catch(()=>{});
    let n=hits.length,failed=0;
    // free textbooks from OpenStax
    try{const list=await(window.textbooks?window.textbooks():[]);if(mine!==asked)return;
      n+=add(list.filter(b=>q.split(/\s+/).every(w=>b.title.toLowerCase().includes(w))).map(b=>({ox:b.slug,title:b.title,author:'OpenStax',license:b.license})),()=>'Free textbook',5)}catch(e){failed++}
    try{const list=await free;if(mine!==asked)return;n+=add(list,g=>'Free on Project Gutenberg'+(g.language==='en'?'':' · '+g.language),6)}catch(e){failed++}
    try{const list=await listed;if(mine!==asked)return;n+=add(list,g=>(g.access==='public'?'Free on':g.access==='borrowable'?'Borrow on':'Listed on')+' Open Library',5)}catch(e){failed++}
    if(mine!==asked)return;wait.remove();
    if(failed)box.append(note('Some of the search is not available right now.'));
    else if(!n)box.append(note('No book found. You can request it from the Request page.'));
  },450);
}
$('find').oninput=$('find').onfocus=search;
$('findForm').onsubmit=e=>{e.preventDefault();$('results').querySelector('button')?.click()};
for(let i=0;i<26;i++){const b=document.createElement('button');b.type='button';b.textContent=AZ[i];b.setAttribute('aria-label','Go to section '+AZ[i]);b.onclick=()=>goLetter(i);$('az').append(b)}
const map=$('map'),mg=map.getContext('2d'),mz=z=>map.height-12-(10-z)/(10-END+3)*(map.height-22),mx=x=>map.width/2+x*(map.width/30);
function drawMap(){
  mg.clearRect(0,0,map.width,map.height);mg.font=`700 12px ${FONT}`;mg.textAlign='center';mg.textBaseline='middle';
  mg.fillStyle='#6b1d12';mg.fillRect(mx(-1.7),mz(END),mx(1.7)-mx(-1.7),mz(8)-mz(END));
  const cur=Math.abs(pos.x)>4.4?Math.floor(-pos.z/L)+(pos.x>0?13:0):-1;
  for(let i=0;i<26;i++){const x=i<13?-9:9,z=-(i%13+.5)*L,on=held?held.userData.letter===i:cur===i;
    mg.fillStyle=on?'#e8661a':'#3a2415';mg.fillRect(mx(x-4),mz(z)-6.5,mx(8)-mx(0),13);mg.fillStyle=on?'#160a02':'#f3dcae';mg.fillText(AZ[i],mx(x),mz(z)+.5)}
  mg.save();mg.translate(mx(pos.x),mz(pos.z));mg.rotate(-yaw);mg.fillStyle='#fff';mg.beginPath();mg.moveTo(0,-8);mg.lineTo(5,6);mg.lineTo(-5,6);mg.fill();mg.restore();
}
map.onclick=e=>{const r=map.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*map.width,y=(e.clientY-r.top)/r.height*map.height;
  let best=0,d=1e9;for(let i=0;i<26;i++){const n=Math.hypot(x-mx(i<13?-9:9),y-mz(-(i%13+.5)*L));if(n<d){d=n;best=i}}goLetter(best)};

// looking around, tapping books and the floor
const cv=$('hallCanvas'),ray=new T.Raycaster(),ndc=new T.Vector2();let drag=null;
function pick(e,list){const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);return ray.intersectObjects(list)[0]}
// whatever is under the pointer: a book, a sign, the floor, or nothing
function under(e){
  const hit=pick(e,[...pulled,...meshes,...signs,floor,rug,...blockers]),shelf=spineAt();
  if(shelf&&(!hit||shelf.distance<hit.distance))return shelf;
  return hit;
}
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,moved:0};cv.setPointerCapture(e.pointerId);$('results').hidden=true;$('find').blur();cv.focus({preventScroll:true})};
cv.onpointermove=e=>{
  if(!drag){if(e.pointerType==='mouse'){let h=under(e);if(h&&!h.sp&&!h.object.userData.book)h=null;cv.style.cursor=h?'pointer':'grab';$('tip').hidden=!h;if(h){if(h.sp&&!bookOn(h.sp))need(h.sp.letter).catch(()=>{});$('tip').textContent=h.sp?bookOn(h.sp)?.title||'Loading this shelf…':h.object.userData.book.title;const r=stage.getBoundingClientRect();$('tip').style.left=e.clientX-r.left+'px';$('tip').style.top=e.clientY-r.top+'px'}}return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);
  if(drag.moved>6){if(path){path=null;$('skip').hidden=true;say('')}yaw+=dx*.005;pitch=Math.max(-.8,Math.min(.9,pitch+dy*.004));$('tip').hidden=true}
};
cv.onpointercancel=()=>drag=null;
cv.onpointerup=e=>{
  const d=drag;drag=null;if(!d||d.moved>6)return;
  const hit=under(e);if(!hit)return close();
  if(hit.sp)return choose(hit.sp,hit.distance);
  if(meshes.includes(hit.object)||pulled.includes(hit.object)){const m=hit.object;if(m===held)return close();return hit.distance<4.5?take(m):goBook(m)}
  if(signs.includes(hit.object))return goLetter(hit.object.userData.letter);
  if(held)return close();
  if((hit.object===floor||hit.object===rug)&&walkable(hit.point.x,hit.point.z))go(hit.point.x,hit.point.z,null,0);
};
const MOVE={KeyW:'f',ArrowUp:'f',KeyS:'b',ArrowDown:'b',KeyA:'l',KeyD:'r',ArrowLeft:'tl',ArrowRight:'tr'};
addEventListener('keydown',e=>{if($('hero').hidden||Reader.isOpen||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const k=MOVE[e.code];if(k&&stage.getBoundingClientRect().bottom>200){e.preventDefault();keys.add(k)}});
addEventListener('keyup',e=>keys.delete(MOVE[e.code]));addEventListener('blur',()=>keys.clear());
const stick=$('stick'),knob=stick.firstElementChild;let jx=0,jy=0,sid=null;
function steer(e){const r=stick.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}jx=x;jy=y;knob.style.transform=`translate(${x*R*.55}px,${y*R*.55}px)`}
const rest=()=>{sid=null;jx=jy=0;knob.style.transform=''};
stick.onpointerdown=e=>{e.preventDefault();sid=e.pointerId;stick.setPointerCapture(sid);steer(e)};stick.onpointermove=e=>{if(e.pointerId===sid)steer(e)};stick.onpointerup=stick.onpointercancel=rest;
for(let i=0;i<26;i++){const b=document.createElement('button');b.type='button';b.textContent=AZ[i];b.onclick=()=>{$('sheet').hidden=true;goLetter(i)};$('letters').append(b)}
$('sectionsBtn').onclick=()=>{$('sheet').hidden=!$('sheet').hidden};$('sheetClose').onclick=()=>$('sheet').hidden=true;
let native=false;
function full(on){
  if(on===stage.classList.contains('full'))return;
  stage.classList.toggle('full',on);document.body.classList.toggle('immersive',on);
  $('expand').textContent=on?'✕':'⛶';$('expand').setAttribute('aria-label',on?'Leave full screen':'Full screen');
  // the browser's own full screen where it exists; iPhones just get the page version
  if(on)document.documentElement.requestFullscreen?.().then(()=>native=true).catch(()=>{});
  else if(native){native=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
  size();
}
$('expand').onclick=()=>full(!stage.classList.contains('full'));
addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&native){native=false;full(false)}});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!Reader.isOpen)full(false)});
addEventListener('hashchange',()=>{if($('hero').hidden)full(false)});
$('toList').onclick=()=>$('libView').scrollIntoView({behavior:calm?'auto':'smooth'});

function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?82:66;camera.updateProjectionMatrix()}
new ResizeObserver(size).observe(stage);size();
let last=performance.now(),seen=true;
new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(stage);
const one=new T.Vector3(1,1,1),want=new T.Vector3(),dir=new T.Vector3(),right=new T.Vector3();
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!seen||$('hero').hidden){keys.clear();return}
  if(Reader.isOpen&&!path){keys.clear();rest();return}
  if(keys.size){
    if(path){path=null;$('skip').hidden=true;say('')}close();
    yaw+=((keys.has('tl')?1:0)-(keys.has('tr')?1:0))*dt*1.9;
    const f=(keys.has('f')?1:0)-(keys.has('b')?1:0),s=(keys.has('r')?1:0)-(keys.has('l')?1:0),v=5.5*dt;
    const x=pos.x+(-Math.sin(yaw)*f+Math.cos(yaw)*s)*v,z=pos.z+(-Math.cos(yaw)*f-Math.sin(yaw)*s)*v;
    if(walkable(x,pos.z))pos.x=x;if(walkable(pos.x,z))pos.z=z;
  }
  if(Math.abs(jx)>.12||Math.abs(jy)>.12){
    if(path){path=null;$('skip').hidden=true;say('')}close();
    yaw-=(Math.abs(jx)>.25?jx:0)*dt*1.8;const v=-jy*5.5*dt,x=pos.x-Math.sin(yaw)*v,z=pos.z-Math.cos(yaw)*v;
    if(walkable(x,pos.z))pos.x=x;if(walkable(pos.x,z))pos.z=z;
  }
  if(path)fly(dt);
  camera.position.set(pos.x,EYE+(path&&!calm?Math.sin(now/95)*.035:0),pos.z);camera.rotation.set(pitch,yaw,0);
  torch.position.set(pos.x,EYE+.8,pos.z);
  if(!calm){dust.position.y=Math.sin(now/4000)*.3;dust.position.x=Math.sin(now/6000)*.2}
  // the chosen book comes off the shelf and turns its cover to you; the rest slide back
  const k=calm?1:Math.min(1,dt*7);
  for(const m of [...meshes,...pulled]){
    const u=m.userData;
    if(u.rest)m.scale.lerp(m===held?one:u.rest,k);
    if(m===held){
      const wide=stage.clientWidth>700;camera.updateMatrixWorld();camera.getWorldDirection(dir);right.setFromMatrixColumn(camera.matrixWorld,0);
      want.copy(camera.position).addScaledVector(dir,wide?1.3:1.55);
      m.position.lerp(want,k);m.rotation.y=turnTo(m.rotation.y,yaw-Math.PI/2+.18,k);m.rotation.z=0;
    }else if(!m.position.equals(u.home)){m.position.lerp(u.home,k);m.rotation.y=turnTo(m.rotation.y,u.turn,k);if(m.position.distanceTo(u.home)<.01){m.position.copy(u.home);m.rotation.y=u.turn}}
  }
  // put returned books back among the rest
  pulled=pulled.filter(m=>{if(m===held||path&&m===pending||!m.position.equals(m.userData.home))return true;unpull(m);return false});
  drawMap();renderer.render(scene,camera);
}
arrange();setInterval(arrange,1200);
// have the titles ready for the section you are standing in
setInterval(()=>{if($('hero').hidden||Math.abs(pos.x)<=4.4)return;need((pos.x<0?0:13)+Math.min(BAYS-1,Math.max(0,Math.floor(-pos.z/L)))).catch(()=>{})},1000);
document.fonts.load('700 40px Figtree').then(()=>{for(let i=0;i<signs.length;i+=2){const m=signs[i].material;m.map.dispose();m.map=signTex(AZ[signs[i].userData.letter])}dataKey=null;arrange()}).catch(()=>{});requestAnimationFrame(frame);
addEventListener('hashchange',()=>{if(!$('hero').hidden){scrollTo(0,0);size()}});
stage.classList.add('ready');
window.hall={add:g=>goBook(shelve(g)),goBook:t=>{const m=meshes.find(m=>m.userData.book.title===t);m&&goBook(m)},state:()=>({x:pos.x,z:pos.z,yaw,books:meshes.length,filler:fill.count,held:held&&held.userData.book.title,flying:!!path})};
})();
