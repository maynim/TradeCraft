const src=require('../data/ModAssassinCoin.json'),S=new Map(require('../data/TradeSiteStats.json').find(x=>x.id==='explicit').entries.map(e=>[e.id,e.text]));
const D=require('../data/coin-lang.json'),norm=s=>s.toLowerCase().replace(/[\W_]+/g,'');
const aliases={752930724:170,924253255:204,2590797182:205,3679978192:214,469662523:223,1416292992:260,130984807:233,356428267:233};
const list={},variants=[],stats={};
for(const x of Object.values(src).filter(x=>x.weightVal[0]>0)){
 let lines=Object.keys(x).filter(k=>/^\d+$/.test(k)).map(k=>x[k]).join(' ');
 let entry=D.find(d=>norm(d.en)===norm(lines))||D[aliases[Object.keys(x.tradeHashes)[0]]];
 if(!entry)entry=D[/Warcries Empower/.test(lines)?173:/Hits with Empowered Attacks Impale/.test(lines)?184:-1];
 if(!entry||entry.k!==x.type[0])throw Error(lines);
 let part=Object.entries(x.tradeHashes),variant={k:entry.k,values:{}};
 for(const [h,strings] of part){
  let id='coin.stat_'+h,t=S.get('explicit.stat_'+h);if(!t)throw Error(h);
  let english=strings.join(' '),ru=entry.ru.replaceAll(' | ',' ');
  if(part.length>1){
   let i=entry.en.split(' | ').findIndex(y=>norm(y)===norm(english));
   if(h==='130984807')i=1;if(h==='356428267')i=0;
   if(i<0)throw Error(h+' '+entry.en);
   ru=entry.ru.split(' | ')[i]
  }
  let f=x.affix.replace(/^-\s*/,''),k=x.type[0],arr=english.match(/\(([\d.]+)-([\d.]+)\)/);
  let r=(t.match(/#/g)||[]).length===1?(arr||english.match(/(\d+(?:\.\d+)?)/)):null;
  let a=r?+r[1]:null,z=r?+(r[2]||r[1]):null;
  const inv=english.includes('reduced')&&t.includes('increased')||english.includes('slower')&&t.includes('faster');
  const p=!!r&&english.includes(r[0]+'%');
  let full=english;
  const key=id+':'+k+':'+f,prev=list[key];
  const blocked=h==='266106022';
  const caveat=blocked?'Противоречие в Trade: Cannot cause Immobilisation buildup. Выбор недоступен.':['3322550838','2530234429','3645995347','3810671395','4155166839','3481131474','939568070'].includes(h)?'Название в Trade отличается: '+t:'';
  let pair=part.find(([hash])=>hash!==h);
  const extra=pair?pair[1].join(' '):'';
  if(!blocked)variant.values[id]=[a??1,z??1];
  let m={id,b:[6],en:english,ru,full,n:0,k,a,z,p,inv,g:x.group,f,t:x.modTags,extra,caveat,blocked,ilvl:Math.max(x.level,1),tier:[english]};
  function merge(old,current){
    if(!old)return current;
    let a=old.a===null?current.a:Math.min(old.a,current.a),z=Math.max(old.z,current.z);
    if(a===null)z=null;
    const fmt=v=>v.replace(/\([\d.]+-[\d.]+\)/,'('+a+'–'+z+')');
    let base=old.full.match(/\([\d.]+-[\d.]+\)/)?old:current;
    const paired=old.extra?old:current.extra?current:null;
    return {...old,a,z,en:fmt(base.en),full:fmt(base.full),ru:fmt(base.ru),ilvl:Math.min(old.ilvl,current.ilvl),tier:[...old.tier,current.full],extra:old.extra||current.extra,paired:paired?{en:paired.en,ru:paired.ru,full:paired.full,ilvl:paired.ilvl}:null}
  }
  list[key]=merge(prev,m);
  const last=stats[id];stats[id]=merge(last,m);
  if(last&&(last.k!==k||last.f!==f))stats[id].shared=true;
  if(last&&last.k!==k)stats[id].k='PS'
 }
 if(Object.keys(variant.values).length)variants.push(variant)
}
const rows=Object.values(list);
for(let m of rows)if(stats[m.id].shared)m.shared=true;
for(const m of Object.values(stats).filter(x=>x.shared)){
 const hi=k=>Math.max(0,...variants.filter(v=>v.k===k).map(v=>v.values[m.id]?.[1]||0));
 m.z=hi('P')+hi('S');
 m.en=S.get(m.id.replace('coin.','explicit.'));
 m.ru=m.ru.replace(/\([\d.]+[-–][\d.]+\)|\d+(?:\.\d+)?/,'#');
 m.full=m.en
}

module.exports={rows,stats,variants};
