const {names,pairs,coin}=db,mods=[...db.mods,...coin.rows],byId=new Map([...db.mods,...Object.values(coin.stats)].map(m=>[m.id,m])),standard=m=>m.id.startsWith('explicit.')||m.id.startsWith('coin.'),desecrated=m=>m.id.startsWith('desecrated.');
const isCoin=s=>s.base===6,coinBlank=()=>({...blank(),base:6,rarity:'magic'}),coinExample=()=>({...coinBlank(),rows:[{...row('coin.stat_2843214518'),lo:20},row('coin.stat_2280697754')]});
const leagues=['Conquerors of Wraeclast','HC Conquerors of Wraeclast','Standard','Hardcore'];
const currencies={divine:'Divine Orb',exalted:'Exalted Orb',chaos:'Chaos Orb',mirror:'Mirror of Kalandra'};
const statuses={available:'Мгновенный выкуп и онлайн',securable:'Только мгновенный выкуп',online:'Продавец онлайн',onlineleague:'Онлайн в лиге',any:'Любой статус'};
const modes={and:'AND',count:'COUNT',weight:'Weighted Sum'};
const blank=()=>({base:1,tl:false,mode:'and',rows:[],league:leagues[0],status:'available',rarity:'nonunique',price:'',currency:'divine',min:'',pct:85,count:1,corrupt:'',auto:false});
const row=(id,mode='and',w=1)=>({id,mode,w,lo:'',hi:''});
const example=()=>({...blank(),mode:'weight',auto:true,rows:[row('explicit.stat_2843214518','weight'),row('explicit.stat_681332047','weight',3),row('explicit.stat_4188894176','weight',1.5)]});
const num=v=>v===''||v==null?null:Number(String(v).trim().replace(',','.')),round=n=>Math.round(n*1e5)/1e5;
const candidates=s=>isCoin(s)?[6]:[0,1,2].filter(i=>s.base===-1||s.base===i).map(i=>i+(s.tl?3:0));
const available=(m,s)=>candidates(s).some(i=>m.b.includes(i));
const range=m=>m.a===null?'Есть':(m.a===m.z?m.a:m.a+'–'+m.z)+(m.p?'%':'');
const limits=r=>{let m=byId.get(r.id);return [Math.max(m.a??1,num(r.lo)??-Infinity),Math.min(m.z??1,num(r.hi)??Infinity)]};
const group=type=>({type,rows:[],count:1,countMax:'',min:'',max:'',auto:false,pct:85});
// Use the bounds of a single stat. Requirements in other groups affect
// the total score estimate but do not change the relative weights.
const coinRanges=new Map();
function rollBounds(r){
 const m=byId.get(r.id),min=num(r.lo)??-Infinity,max=num(r.hi)??Infinity;
 if(!m||m.a===null||!(min<=max))return null;
 let spans=[[m.a,m.z]];
 if(m.id.startsWith('coin.')){
   if(!coinRanges.has(m.id)){
     const variants=k=>coin.variants.filter(v=>v.k===k&&v.values[m.id]).map(v=>v.values[m.id]);
     const p=variants('P'),t=variants('S');
     coinRanges.set(m.id,[...p,...t,...p.flatMap(a=>t.map(b=>[a[0]+b[0],a[1]+b[1]]))])
   }
   spans=coinRanges.get(m.id)
 }
 let lo=Infinity,hi=-Infinity;
 for(const [a,z] of spans){
   const scale=rollScale(a,z);
   const left=Math.max(a,Math.ceil(round(min*scale))/scale),right=Math.min(z,Math.floor(round(max*scale))/scale);
   if(left<=right){lo=Math.min(lo,left);hi=Math.max(hi,right)}
 }
 return lo>hi?null:[lo,hi]
}
function rollScale(a,z){
 const digits=n=>(String(n).split('.')[1]||'').length;
 return 10**Math.max(digits(a),digits(z))
}
function balancedWeights(g){
 if(g.type!=='weight'||g.rows.length<2)throw Error('Для баланса нужны хотя бы два свойства.');
 const refs=g.rows.map((r,j)=>{
   const bounds=rollBounds(r);
   if(!bounds)throw Error('Строка '+(j+1)+' · Проверьте границы свойства.');
   const [lo,hi]=bounds;
   return g.balanceBy==='mid'?(lo+hi)/2:hi
 });
 const target=Math.max(...refs);
 return refs.map((v,j)=>(num(g.rows[j].w)<0?-1:1)*Number((target/v).toFixed(4)))
}
const allRows=s=>s.groups.flatMap(g=>g.rows);
function migrate(s){
 if(s.groups?.length)return s;
 const {mode='and',rows=[],count=1,min='',pct=85,auto=false,...rest}=s;
 const groups=[];
 for(const type of Object.keys(modes)){
   const list=rows.filter(r=>r.mode===type).map(({mode,...r})=>r);
   if(list.length)groups.push({...group(type),rows:list,...(type==='count'?{count}:type==='weight'?{min,auto,pct}:{})})
 }
 if(!groups.length)groups.push(group(mode));
 return {...rest,groups,active:Math.max(0,groups.findIndex(g=>g.type===mode))}
}
function doubleCount(){
 const make=(count,ids)=>({...group('count'),count,rows:ids.map(x=>row('explicit.stat_'+x))});
 return {...migrate(blank()),groups:[make(2,[2843214518,4188894176,3141070085,1839076647]),make(1,[3556824919,2250533757])]}
}
// Each stat rolls once. All references to it across groups see the same value.
// Keep one vector of independent score maxima per (slots, required matches, counts).
function best(s,base){
 const refs=new Map(),counts=[],weights=[];
 let required=0;
 for(const g of s.groups){
   if(!g.rows.length)continue;
   const i=g.type==='count'?counts.push(g)-1:g.type==='weight'?weights.push(g)-1:-1;
   for(const r of g.rows){
     if(g.type==='and')required++;
     if(!refs.has(r.id))refs.set(r.id,[]);
     refs.get(r.id).push({type:g.type,i,lo:num(r.lo)??-Infinity,hi:num(r.hi)??Infinity,w:num(r.w)})
   }
 }
 const zero=()=>({p:0,t:0,a:0,c:counts.map(()=>0),w:weights.map(()=>0)});
 const add=(l,r)=>({p:l.p+r.p,t:l.t+r.t,a:l.a+r.a,c:l.c.map((n,i)=>n+r.c[i]),w:l.w.map((n,i)=>n+r.w[i])});
 const merge=(map,v)=>{
   const key=[v.p,v.t,v.a,...v.c].join(',');
   const cur=map.get(key);
   if(!cur)map.set(key,v);
   else map.set(key,{...cur,w:cur.w.map((n,i)=>Math.max(n,v.w[i]))})
 };
 function effects(id,lo,hi){
   const filters=refs.get(id),results=new Map();
   lo=lo??1;hi=hi??1;
   const scale=rollScale(lo,hi);
   const rolls=new Set([lo,hi]);
   for(const {lo:min,hi:max} of filters){
     for(const edge of [Math.ceil(round(min*scale)),Math.floor(round(max*scale))]){
       for(const n of [edge-1,edge,edge+1])if(n>=round(lo*scale)&&n<=round(hi*scale))rolls.add(n/scale)
     }
   }
   for(const n of rolls){
     const x=zero();
     for(const f of filters)if(n>=f.lo&&n<=f.hi){
       if(f.type==='and')x.a++;
       if(f.type==='count')x.c[f.i]++;
       if(f.type==='weight')x.w[f.i]+=n*f.w
     }
     merge(results,x)
   }
   return [...results.values()]
 }
 const combine=(vs,opts)=>vs.flatMap(x=>opts.map(y=>add(x,y)));
 let dp=new Map();merge(dp,zero());
 if(base===6){
   const choices=k=>[{},...coin.variants.filter(v=>v.k===k&&Object.keys(v.values).some(id=>refs.has(id))).map(v=>v.values)];
   const suf=choices('S'),cache=new Map();
   for(const p of choices('P'))for(const t of suf){
     let vs=[zero()];
     for(const id of new Set([...Object.keys(p),...Object.keys(t)])){
       if(!refs.has(id))continue;
       const lo=(p[id]?.[0]??0)+(t[id]?.[0]??0),hi=(p[id]?.[1]??0)+(t[id]?.[1]??0);
       const key=[id,lo,hi].join(',');
       if(!cache.has(key))cache.set(key,effects(id,lo,hi));
       vs=combine(vs,cache.get(key))
     }
     for(const v of vs)merge(dp,v)
   }
 }else{
   const options=new Map(),cap=s.rarity==='magic'?1:2;
   const present=id=>refs.has(id)&&byId.get(id).b.includes(base);
   function put(key,k,ids){
     if(!ids.length)return;
     let vs=[zero()];
     for(const id of ids){
       const m=byId.get(id);
       vs=combine(vs,effects(id,m.a,m.z))
     }
     if(!options.has(key))options.set(key,new Map());
     for(let v of vs){v.p=+(k==='P');v.t=+(k==='S');merge(options.get(key),v)}
   }
   for(const id of refs.keys()){
     if(!present(id))continue;
     const m=byId.get(id);
     if(standard(m))put(m.g,m.k,[id]);
     if(m.k==='E'&&s.corrupt!=='false')put('Vaal','E',[id])
   }
   for(const ids of pairs)put('Lightless',byId.get(ids[0]).k,ids.filter(present));
   let budget=400000;
   for(const opts of options.values()){
     if((budget-=dp.size*opts.size)<0)return null;
     const next=new Map(dp);
     for(const x of dp.values())for(const v of opts.values()){
       if(x.p+v.p<=cap&&x.t+v.t<=cap)merge(next,add(x,v))
     }
     dp=next
   }
 }
 const tops=counts.map(()=>0),scores=weights.map(()=>-Infinity);
 let possible=false;
 for(const x of dp.values()){
   if(x.a!==required)continue;
   const fails=[];
   counts.forEach((g,i)=>{if(x.c[i]<(num(g.count)??0)||x.c[i]>(num(g.countMax)??Infinity))fails.push(i)});
   if(fails.length<=1)x.c.forEach((n,i)=>{if(!fails.length||fails[0]===i)tops[i]=Math.max(tops[i],n)});
   if(fails.length)continue;
   possible=true;
   x.w.forEach((n,i)=>scores[i]=Math.max(scores[i],round(n)))
 }
 return {possible,tops,scores}
}
function analysis(state){
 const s=migrate(state),rows=allRows(s),errors=[],notes=[];
 const valid=v=>v===''||String(v).trim()!==''&&Number.isFinite(num(v));
 if(!s.league.trim()||s.league.length>100||/[/?#\\]/.test(s.league)||/^\.+$/.test(s.league))errors.push('Проверьте название лиги.');
 if(!valid(s.price)||s.price!==''&&num(s.price)<=0)errors.push('Цена должна быть больше нуля.');
 const cs=candidates(s).map(i=>best(s,i)),skipped=cs.includes(null),possible=!skipped&&cs.some(x=>x.possible);
 let ci=0,wi=0;
 const info=s.groups.map((g,i)=>{
   const n=g.rows.length,key='Группа '+(i+1)+' · ',data={max:null,min:null};
   if(!n)return data;
   if(g.type==='count'){
     const lo=num(g.count),hi=num(g.countMax);
     if(lo===null&&hi===null||[lo,hi].some(v=>v!==null&&(!Number.isInteger(v)||v<0||v>n))||lo!==null&&hi!==null&&lo>hi)
       errors.push(key+'проверьте число совпадений от 0 до '+n+'.');
     data.max=skipped?null:Math.max(...cs.map(x=>x.tops[ci]));ci++
   }
   if(g.type==='weight'){
     data.max=possible?Math.max(...cs.map(x=>x.scores[wi])):null;wi++;
     if(g.auto&&data.max===null)errors.push(key+'нельзя вычислить процент. Задайте сумму числом или измените условия.');
     data.min=g.auto&&data.max!==null?round(data.max*num(g.pct)/100):num(g.min);
     if(!g.auto&&!valid(g.min)||!valid(g.max)||g.max!==''&&data.min!==null&&num(g.max)<data.min)errors.push(key+'проверьте границы суммы.');
     if(data.max!==null&&data.min!==null&&data.min>data.max)notes.push(key+'порог выше расчётного максимума.')
   }
   for(const r of g.rows){
     const m=byId.get(r.id);
     if(!available(m,s))errors.push(key+m.en+' недоступно на этой базе.');
     if(!valid(r.lo)||!valid(r.hi)||r.lo!==''&&r.hi!==''&&num(r.lo)>num(r.hi))errors.push(key+m.en+' — проверьте границы.');
     if(g.type==='weight'&&(m.a===null||!valid(r.w)||!num(r.w)))errors.push(key+m.en+' — нужен числовой эффект и ненулевой вес.');
     if(m.blocked)errors.push('Нет подтверждённого фильтра Trade для '+m.en);
     if(m.caveat&&!m.blocked)notes.push(m.caveat);
     const [lo,hi]=limits(r);if(lo>hi)notes.push(m.en+' выходит за обычный диапазон '+range(m)+'.')
   }
   return data
 });
 if(skipped)notes.push('Слишком много сочетаний для оценки максимума.');
 else if(!possible)notes.push(isCoin(s)?'Условия не помещаются в один префикс и один суффикс монеты.':'Нет подходящей комбинации в обычных лимитах аффиксов.');
 if(isCoin(s)&&rows.some(r=>byId.get(r.id).shared))notes.push('У нескольких аффиксов общий фильтр Trade. Учитывается суммарное значение свойства на монете.');
 if(wi>1)notes.push('Максимум каждой суммы рассчитан отдельно. Один предмет может не достигнуть всех порогов сразу.');
 if(s.base===-1)notes.push('Поиск по категории Jewel. В выдаче возможны другие разновидности самоцветов.');
 const first=t=>info[s.groups.findIndex(g=>g.type===t&&g.rows.length)];
 return {info,errors,notes,max:possible?(first('weight')?.max??0):null,min:first('weight')?.min??null,maxCount:first('count')?.max??0}
}

function query(state){
 const s=migrate(state);
 const a=analysis(s);if(a.errors.length)throw Error(a.errors[0]);
 const q={status:{option:s.status},stats:[],filters:{}};
 const tf={}; if(s.base!==-1)q.type=names[candidates(s)[0]];else tf.category={option:'jewel'};
 if(s.rarity)tf.rarity={option:s.rarity};
 if(Object.keys(tf).length)q.filters.type_filters={filters:tf};
 if(s.corrupt)q.filters.misc_filters={filters:{corrupted:{option:s.corrupt}}};
 if(s.price!=='')q.filters.trade_filters={filters:{price:{option:s.currency,max:num(s.price)}}};
 for(const [i,g] of s.groups.entries()){
   const type=g.type;
   const filters=g.rows.map(r=>{
     const m=byId.get(r.id),value={};
     if(type==='weight')value.weight=num(r.w)*(m.inv?-1:1);
     if(r.lo!=='')value[m.inv?'max':'min']=num(r.lo)*(m.inv?-1:1);
     if(r.hi!=='')value[m.inv?'min':'max']=num(r.hi)*(m.inv?-1:1);
     return {id:r.id.replace(/^coin\./,'explicit.'),value,disabled:false}
   });
   if(!filters.length)continue;
   const group={type,filters};
   if(type!=='and'){
     const min=type==='count'?num(g.count):a.info[i].min,max=num(type==='count'?g.countMax:g.max);
     if(min!==null||max!==null)group.value={...(min===null?{}:{min}),...(max===null?{}:{max})}
   }
   q.stats.push(group)
 }
 if(!q.stats.length)q.stats.push({type:'and',filters:[]});
 return q
}
async function encode(s){
 const str=JSON.stringify(query(s));
 const stream=new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 return 'https://pathofexile2.com/ru/trade/search/poe2/'+encodeURIComponent(s.league.trim())+'/'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
async function decode(url){
 const u=new URL(url.trim());
 if(u.protocol!=='https:'||!['pathofexile.com','www.pathofexile.com','ru.pathofexile.com','pathofexile2.com','www.pathofexile2.com'].includes(u.hostname))throw Error('Нужна ссылка с сайта Path of Exile.');
 const p=u.pathname.match(/^\/(?:ru\/trade|trade2?)\/search\/poe2\/([^/]+)(?:\/([^/]+))?\/?$/);
 if(!p)throw Error('Нужна ссылка на поиск предметов PoE 2.');
 const s=migrate(blank());s.groups=[];s.league=decodeURIComponent(p[1]);let raw=u.searchParams.get('q')||p[2]||'';
 if(raw.length>65000)throw Error('Слишком длинная ссылка.');
 if(!raw.startsWith('{')){
   if(!raw.startsWith('H4sI'))throw Error('В этой ссылке нет настроек. Скопируйте длинный адрес с фильтрами из строки браузера Trade.');
   const bytes=Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
   let reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
   let data=new TextDecoder();raw='';
   for(;;){let x=await reader.read();if(x.done)break;raw+=data.decode(x.value,{stream:true});if(raw.length>200000){reader.cancel();throw Error('Слишком большой запрос.')}}
   raw+=data.decode()
 }
 const obj=JSON.parse(raw),q=obj.query||obj;
 function check(ok,why){if(!ok)throw Error('Импорт не поддерживает '+why+'. Текущий запрос сохранён.')}
 function keys(o,allowed){for(let k of Object.keys(o||{}))check(allowed.includes(k)||o[k]==null,'поле «'+k+'»')}
 keys(q,['type','filters','stats','status','name','term']);check(!q.name&&!q.term,'поиск по имени');
 s.status=q.status?.option||'available';check(Object.hasOwn(statuses,s.status),'этот статус');
 const f=q.filters||{};keys(f,['type_filters','trade_filters','misc_filters']);
 for(let v of Object.values(f))check(!v?.disabled,'отключённые секции');
 const t=f.type_filters?.filters||{},tr=f.trade_filters?.filters||{},mi=f.misc_filters?.filters||{};
 keys(t,['category','rarity']);keys(tr,['price']);keys(mi,['corrupted']);keys(tr.price,['max','option']);
 const i=names.indexOf(q.type?.option||q.type);
 check(!t.category||(i===6?['coin','assassincoin','misc.coin'].includes(t.category.option):t.category.option==='jewel'),'эту категорию');
 check(i>=0||(!q.type&&t.category?.option==='jewel'),'эту базу предмета');
 s.base=i===6?6:i%3;s.tl=i>=3&&i!==6;s.rarity=t.rarity?.option||'';s.corrupt=String(mi.corrupted?.option??'');
 check(i!==6||s.rarity!=='rare','редкие монеты');
 check(['','nonunique','magic','rare'].includes(s.rarity)&&['','true','false'].includes(s.corrupt),'этот тип редкости или осквернения');
 s.price=tr.price?.max??'';s.currency=tr.price?.option||'divine';
 check(Object.hasOwn(currencies,s.currency)&&(!tr.price||s.price!==''),'данный фильтр цены');

 const readVal=n=>{if(n==null)return '';check(typeof n==='number'&&Number.isFinite(n),'нечисловые значения');return n};
 s.price=readVal(tr.price?.max);
 for(let g of q.stats||[]){
   if(!g.filters?.length)continue;
   check(!g.disabled&&Object.hasOwn(modes,g.type),'эту комбинацию групп');
   const used=new Set(),part=group(g.type);
   s.groups.push(part);
   keys(g.value,g.type==='and'?[]:['min','max']);
   if(g.type==='count'){
     part.count=readVal(g.value?.min);part.countMax=readVal(g.value?.max);
     if(part.count===''&&part.countMax==='')part.count=1
   }
   if(g.type==='weight'){part.min=readVal(g.value?.min);part.max=readVal(g.value?.max)}
   for(let x of g.filters){
     const key=i===6?String(x.id).replace(/^explicit\./,'coin.'):x.id;
     const m=byId.get(key);check(m&&!m.blocked&&!x.disabled&&!used.has(x.id),'отключённый, повторный или неизвестный фильтр '+String(x.id));
     used.add(x.id);let v=x.value||{};keys(v,['min','max','weight']);
     check(g.type!=='weight'||m.a!==null,'вес для свойства без числа');
     let r=row(key,g.type,g.type==='weight'?readVal(v.weight??1)*(m.inv?-1:1):1);
     r.lo=readVal(m.inv?v.max:v.min);r.hi=readVal(m.inv?v.min:v.max);
     if(m.inv){if(r.lo!=='')r.lo*=-1;if(r.hi!=='')r.hi*=-1}
     part.rows.push(r)
   }
 }
 if(!s.groups.length)s.groups.push(group("and"));
 if(i<0)s.tl=allRows(s).some(r=>byId.get(r.id).b.every(n=>n>=3));
 const a=analysis(s);if(a.errors.length)throw Error(a.errors[0]);return s
}
