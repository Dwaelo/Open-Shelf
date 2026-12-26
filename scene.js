(()=>{
const $=id=>document.getElementById(id),scene=$('scene'),img=$('art'),cv=$('gl');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,behavior=calm?'auto':'smooth';
const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
const toLibrary=()=>$('libView').scrollIntoView({behavior});
$('begin').onclick=toLibrary;$('mineBtn').onclick=()=>{location.hash='shelfme'};
function pick(name){
  const sel=$('cat'),has=[...sel.options].some(o=>o.value===name);
  sel.value=has?name:'';sel.dispatchEvent(new Event('change',{bubbles:true}));
  if(!has)$('status').textContent='No '+name+' books yet. You can request one from the Request page.';
  toLibrary();
}
const KINDS=[['Fiction','#8c2f12','Novels and short stories'],['History','#6d4a14','Where we come from'],['Science','#1f4f5c','How things work'],['Poetry','#5a2440','Words that sing'],['Philosophy','#27456b','Questions worth asking'],['Business','#3f5a2a','Work, money and ideas']];
for(const [name,c,line] of KINDS){const b=el('button','',name);b.type='button';b.style.setProperty('--c',c);b.append(el('small','',line));b.onclick=()=>pick(name);$('tiles').append(b)}
// books flying out of the laptop: real titles once there are books, categories until then
const SPOTS=[[4,6,-8,18,2],[17,-4,6,29,-22],[80,-2,-6,62,-22],[90,19,9,75,0],[2,43,5,18,36],[72,5,-9,75,38]];
let shown='';
function fly(){
  const books=[...document.querySelectorAll('#shelf .book')].slice(0,6).map(b=>({t:b.querySelector('h3').textContent,h:b.querySelector('a').getAttribute('href')}));
  const list=SPOTS.map((s,i)=>books[i]||{t:KINDS[i][0]}),key=JSON.stringify(list);
  if(key===shown)return;shown=key;
  scene.querySelectorAll('.pop').forEach(p=>p.remove());
  list.forEach((item,i)=>{
    const [x,y,r,mx,my]=SPOTS[i],p=el(item.h?'a':'button','pop',item.t);
    if(item.h)p.href=item.h;else{p.type='button';p.onclick=()=>pick(item.t)}
    for(const [k,v] of [['--x',x+'%'],['--y',y+'%'],['--mx',mx+'%'],['--my',my+'%'],['--r',r+'deg'],['--c',KINDS[i][1]],['--d',(.4+i*.3)+'s']])p.style.setProperty(k,v);
    scene.append(p);
  });
}
new MutationObserver(fly).observe($('shelf'),{childList:true});fly();
if(!calm){
  [...'αβΩφλπΣAaQ&'].forEach((ch,i)=>{const g=el('span','glyph',ch);g.style.left=(33+(i*7)%17)+'%';g.style.animationDelay=(i*.55)+'s';g.style.setProperty('--dx',((i%2?1:-1)*(30+i*17))+'px');scene.append(g)});
}
[['Have you read this one?',54,4,40,-4],['A whole library, in there?',25,17,19,12],['Save it to my shelf!',18,36,19,62]].forEach(([t,x,y,mx,my],i)=>{const s=el('span','say',t);s.style.setProperty('--x',x+'%');s.style.setProperty('--y',y+'%');s.style.setProperty('--mx',mx+'%');s.style.setProperty('--my',my+'%');s.style.animationDelay=(2.5+i*4)+'s';scene.append(s)});
// 3D: shift each pixel by its depth, and flicker the laptop light on the faces
const gl=cv.getContext('webgl',{alpha:false});
if(!gl)return;
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
Promise.all([load(img.getAttribute('src')),load(img.dataset.depth)]).then(([a,d])=>{
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s};
  const pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 v;uniform sampler2D a,d;uniform vec2 m;uniform float t;'+
    'void main(){vec2 u=(v-.5)*.965+.5;float z=texture2D(d,u).r;z=texture2D(d,u+m*(z-.4)*.03).r;vec2 q=u+m*(z-.4)*.03;'+
    'vec3 c=texture2D(a,q).rgb;float f=.75+.15*sin(t*2.3)+.1*sin(t*7.1);float g=smoothstep(.3,0.,distance(q*vec2(1.775,1.),vec2(.76,.42)));'+
    'c+=c*g*vec3(.55,.42,.22)*f;float l=smoothstep(.09,0.,distance(q*vec2(1.775,1.),vec2(.695,.645)));c+=vec3(1.,.75,.4)*l*.22*f;gl_FragColor=vec4(c,1.);}'));
  gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  [a,d].forEach((im,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im)});
  gl.uniform1i(gl.getUniformLocation(pr,'a'),0);gl.uniform1i(gl.getUniformLocation(pr,'d'),1);
  const um=gl.getUniformLocation(pr,'m'),ut=gl.getUniformLocation(pr,'t');
  let mx=0,my=0,x=0,y=0,last=-1e9,seen=true;
  const move=e=>{const r=scene.getBoundingClientRect();mx=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));my=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1));last=performance.now()};
  addEventListener('pointermove',move,{passive:true});addEventListener('pointerdown',move,{passive:true});
  new IntersectionObserver(e=>{seen=e[0].isIntersecting}).observe(scene);
  function frame(now){
    if(!calm)requestAnimationFrame(frame);
    if(!seen&&!calm)return;
    const W=Math.round(scene.clientWidth*Math.min(devicePixelRatio||1,2)),H=Math.round(W*414/735);
    if(cv.width!==W){cv.width=W;cv.height=H;gl.viewport(0,0,W,H)}
    const t=calm?0:now/1000,idle=now-last>2500;
    const tx=calm?0:idle?Math.sin(t*.7):mx,ty=calm?0:idle?Math.cos(t*.5)*.5:my;
    x+=(tx-x)*.06;y+=(ty-y)*.06;gl.uniform2f(um,x,y);gl.uniform1f(ut,t);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    scene.classList.add('live');
  }
  requestAnimationFrame(frame);
}).catch(()=>{});
})();
