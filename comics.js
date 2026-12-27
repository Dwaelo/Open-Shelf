// Free comics. Pepper & Carrot by David Revoy, shared under CC BY 4.0; pages load from the artist's own site.
(()=>{
const base='https://www.peppercarrot.com/0_sources/';
const list=('Potion-of-Flight:4 Rainbow-potions:6 The-secret-ingredients:8 Stroke-of-genius:8 Special-holiday-episode:5 The-Potion-Contest:10 The-Wish:6 Pepper-s-Birthday-Party:7 The-Remedy:8 Summer-Special:6 The-Witches-of-Chaosah:7 Autumn-Clearout:8 The-Pyjama-Party:7 The-Dragon-s-Tooth:7 The-Crystal-Ball:9 The-Sage-of-the-Mountain:7 A-Fresh-Start:8 The-Encounter:8 Pollution:8 The-Picnic:7 The-Magic-Contest:8 The-Voting-System:11 Take-a-Chance:8 The-Unity-Tree:8 There-are-no-Shortcuts:10 Books-Are-Great:7 Coriander-s-Invention:7 The-Festivities:10 Destroyer-of-Worlds:9 Need-a-Hug:7 The-Fight:8 The-Battlefield:8 Spell-of-War:9 The-Knighting-of-Shichimi:11 The-Reflection:13 The-Surprise-Attack:16 The-Tears-of-the-Phoenix:9 The-Healer:9 The-Tavern:12').split(' ');
const two=n=>String(n).padStart(2,'0');
window.COMICS=list.map((entry,i)=>{
  const[slug,pages]=entry.split(':'),n=i+1,folder='ep'+two(n)+'_'+slug;
  const url=p=>base+folder+'/low-res/en_Pepper-and-Carrot_by-David-Revoy_E'+two(n)+'P'+two(p)+'.jpg';
  return{id:'pc-'+two(n),comic:folder,pages:+pages,title:'Pepper & Carrot '+n+': '+slug.replace(/-s(?=-|$)/g,"'s").replace(/-/g,' '),author:'David Revoy',img:url(1)};
});
window.comicPage=(b,p)=>base+b.comic+'/low-res/en_Pepper-and-Carrot_by-David-Revoy_E'+b.id.slice(3)+'P'+two(p)+'.jpg';
})();
