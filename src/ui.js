const $=id=>document.getElementById(id),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=(o,v)=>Object.entries(o).map(([k,t])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>').join('');
const baseName=s=>s.base===-1?(s.tl?'Все Time-Lost':'Все базы'):names[candidates(s)[0]];
const tagNames={damage:'Урон',attack:'Атаки',critical:'Критические удары',speed:'Скорость',defences:'Защита',caster:'Чары',minion:'Приспешники',ailment:'Состояния',life:'Здоровье',mana:'Мана',armour:'Броня',evasion:'Уклонение',energy_shield:'Энерг. щит',block:'Блок',fire:'Огонь',cold:'Холод',lightning:'Молния',chaos:'Хаос',elemental:'Стихии',physical:'Физический',resistance:'Сопротивления',flask:'Флаконы',charm:'Обереги',curse:'Проклятия',bleed:'Кровотечение',poison:'Яд',attribute:'Атрибуты',aura:'Ауры',resource:'Ресурсы',small:'Малые умения',notable:'Значимые умения'};
const groupName=m=>m.n===1?'Малые · ':m.n===2?'Значимые · ':'';
const special=m=>desecrated(m)?'Desecrated · ':m.k==='E'?'Corrupted · ':'';
const badge=m=>'<span class="badge '+(desecrated(m)?'D':m.k)+'" title="'+(desecrated(m)?'Desecrated · ':'')+({P:'Префикс',S:'Суффикс',PS:'Префикс или суффикс',E:'Осквернение'}[m.k])+'">'+(m.k==='E'?'✧':m.k)+'</span>';
for(const m of mods){
 if(m.n)m.t.push(m.n===1?'small':'notable');
 m.text=[m.full,m.en,m.ru,m.f,m.g,special(m),groupName(m),...m.t,...m.t.map(t=>tagNames[t])].join(' ').toLowerCase().replaceAll('ё','е')
}
let storeOk=true,notifyTimer;
function get(k,v){try{return JSON.parse(localStorage.getItem('tradecraft.v1.'+k))??v}catch{storeOk=false;return v}}
function put(k,v){try{localStorage.setItem('tradecraft.v1.'+k,JSON.stringify(v));return true}catch{storeOk=false;return false}}
function notify(t){$('toast').textContent=t;$('toast').className='visible';clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('toast').className='',3000)}
let s=get('lastCategory','coins')==='coins'?get('coinDraft',coinBlank()):get('draft',example()),presets=get('saved',[]),tab='all';
function loadState(state){
 const v=migrate(state);
 return allRows(v).every(r=>byId.has(r.id))?v:migrate(isCoin(v)?coinBlank():example())
}
s=loadState(s);
presets=presets.map(p=>({...p,state:loadState(p.state)}));
for(let e of document.querySelectorAll('[data-icon]'))e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon));
$('leagues').innerHTML=leagues.map(l=>'<option value="'+l+'"></option>').join('');
$('currency').innerHTML=options(currencies);$('status').innerHTML=options(statuses);
$('rarity').innerHTML=options({nonunique:'Не уникальные',rare:'Редкие',magic:'Магические','':'Любая'});
$('corrupt').innerHTML=options({'':'Любое',true:'Да',false:'Нет'});
const controls=['league','price','status','currency','rarity','corrupt'];
function resetView(){
 tab='all';$('search').value='';$('tag').value='';$('catalog').scrollTop=0;$('selection').scrollTop=0
}
const draftKey=s=>isCoin(s)?'coinDraft':'draft';
const coinArt='<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="golden" x2=".85" y2="1"><stop stop-color="#f8dfa1"/><stop offset=".23" stop-color="#b7792d"/><stop offset=".45" stop-color="#ffe6aa"/><stop offset=".73" stop-color="#99591d"/><stop offset="1" stop-color="#ecc273"/></linearGradient><radialGradient id="face" cx=".28" cy=".2" r=".92"><stop stop-color="#98632c"/><stop offset="1" stop-color="#392113"/></radialGradient></defs><g transform="rotate(13 32 32)"><circle cx="32" cy="33" r="30" fill="#844918"/><circle cx="32" cy="31" r="29" fill="url(#golden)" stroke="#ffda91"/><circle cx="32" cy="31" r="25" fill="url(#face)" stroke="#482807"/><circle cx="32" cy="31" r="22.6" fill="none" stroke="#f4c578" stroke-width="1.5" stroke-dasharray="1.2 2.2"/><path fill="url(#golden)" stroke="#5a3310" stroke-width=".6" d="M32 11l5 5-2 2v5l9 1-3 5-5-2v12l-4 12-4-12V27l-5 2-3-5 9-1v-5l-2-2Z"/><path stroke="#ffdb92" fill="none" d="M32 27v18M24 42q-10-6-7-17M40 42q10-6 7-17M17 33l4-4M47 33l-4-4M21 39l1-5M43 39l-1-5"/></g></svg>';
$('coinArt').innerHTML=coinArt;
$('coins').insertAdjacentHTML('afterbegin','<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="7" stroke-dasharray="1.6 1.5"/><path d="M12 7v10M9 10h6"/></svg>');
function categoryUI(){
 const active=isCoin(s);
 document.body.classList.toggle('coin',active);
 for(const k of ['jewels','coins']){
  const on=active===(k==='coins');
  $(k).classList.toggle('on',on);$(k).setAttribute('aria-pressed',on)
 }
 $('search').placeholder=active?'Свойство или суффикс':'Поиск свойств';
 $('rarity').innerHTML=options(active?{magic:'Магические','':'Любая',nonunique:'Не уникальные'}:{nonunique:'Не уникальные',rare:'Редкие',magic:'Магические','':'Любая'},s.rarity);
}
function categoryChange(toCoin){
 if(toCoin===isCoin(s))return;
 put(draftKey(s),s);
 const prevLeague=s.league;
 s=get(toCoin?'coinDraft':'draft',toCoin?coinBlank():example());
 s=loadState(s);
 if(!allRows(s).length)s.league=prevLeague;
 resetView();full()
}
$('coins').onclick=()=>categoryChange(true);
$('jewels').onclick=()=>categoryChange(false);

function full(){
 categoryUI();
 for(let k of controls)$(k).value=s[k];
 $('more').open=!!(s.rarity!==(isCoin(s)?'magic':'nonunique')||s.corrupt||s.status!=='available');
 $('families').innerHTML=['Обычные','Time-Lost'].map((l,i)=>'<button data-tl="'+i+'" class="'+(+s.tl===i?'on':'')+'">'+l+'</button>').join('');
 updateTags();
 catalog();selection();reveal(s.active)
}
let lang=get('language','en')==='ru'?'ru':'en',folded=false;
const palettes={damage:'#ff8888',attack:'#ffbb63',speed:'#62e5cd',ailment:'#80d985',critical:'#d8eb6b',physical:'#f5d477',cold:'#76c3ff',fire:'#ff8261',lightning:'#fdeb76',mana:'#6fc5fa',life:'#ff8eaf',caster:'#ac9aff',minion:'#dea0fa',chaos:'#c397ff',poison:'#8ed76b',energy_shield:'#91bfff',evasion:'#80dbb4',armour:'#eab893',curse:'#c695fa',bleed:'#ff8c90',small:'#b1c6df',notable:'#f3c88a',other:'#a1a7b6'};
const enTag=t=>({energy_shield:'Energy Shield',small:'Small',notable:'Notable',other:'Untagged'}[t]||t[0].toUpperCase()+t.slice(1));
tagNames.other='Без тега';
tagNames.gem='Камни';
const topics={attack:/\battacks?\b/i,damage:/damage/i,critical:/critical/i,caster:/spells?/i,speed:/speed/i,minion:/minions?|companions?/i,life:/\blife\b/i,mana:/mana/i,fire:/\bfire\b|ignite/i,cold:/\bcold\b|freeze/i,lightning:/lightning|shock/i,poison:/poison/i,energy_shield:/energy shield/i,armour:/armour/i,chaos:/chaos/i,block:/\bblock/i,flask:/flask/i,curse:/curs(e|ed)/i,physical:/physical/i,elemental:/elemental/i};
for(let m of mods){
 m.tags=m.t.filter(k=>Object.hasOwn(tagNames,k));
 if(m.b[0]===6&&!m.tags.length)m.tags=Object.keys(topics).filter(t=>topics[t].test(m.en));
 if(!m.tags.length)m.tags=['other'];
 m.text+=' '+m.tags.map(t=>enTag(t)+' '+tagNames[t]).join(' ').toLowerCase();
}
function updateTags(){
 let tags=new Set(mods.filter(m=>available(m,s)).flatMap(m=>m.tags)),before=$('tag').value;
 const list=Object.keys(tagNames).filter(k=>tags.has(k)).map(k=>[k,lang==='ru'?tagNames[k]:enTag(k)]).sort((a,b)=>a[1].localeCompare(b[1],lang));
 $('tag').innerHTML=options({'':'Все теги',...Object.fromEntries(list)},before)
}
function updateToggle(){
 $('toggle').setAttribute('aria-expanded',!folded);
 $('toggle').innerHTML=icon('filter')+(folded?'Показать запрос':'Скрыть запрос')+'<b>'+allRows(s).length+'</b>';
}
$('toggle').onclick=()=>{folded=!folded;document.querySelector('.workspace').classList.toggle('folded',folded);updateToggle()};
function bases(){
 if(isCoin(s))return;
 $('any').classList.toggle('on',s.base===-1);
 $('bases').innerHTML=names.slice(0,3).map((name,i)=>{
 const b=i+(s.tl?3:0),on=s.base===i,amt=mods.filter(m=>standard(m)&&m.b.includes(b)).length;
 const lost=allRows(s).filter(r=>!byId.get(r.id).b.includes(b)).length;
 const description=names[b]+' · '+amt+' базовых свойств'+(lost?' · недоступно из выбранных: '+lost:'');
 return '<button class="base g'+i+(on?' on':'')+'" data-base="'+i+'" aria-pressed="'+on+'" title="'+description+'">'+jewel(i)+'<strong>'+name+'</strong><small>'+amt+'</small>'+(on?'<span class="tick">'+icon('check')+'</span>':'')+'</button>'
 }).join('')
}
function affixRow(m,chosen,tag){
 const on=current().rows.some(r=>r.id===m.id);
 const used=chosen?s.groups.flatMap((g,i)=>g.rows.some(r=>r.id===m.id)?[i+1]:[]):[];
 if(tab==='pair'&&m.paired)m={...m,...m.paired};
 const bs=m.b.filter(i=>i===6||(i>=3)===s.tl);
 const hint=[used.length?"В группах "+used.join(", "):"",m.tier?.join(' / ')||m.full,m.ru,m.f,m.extra?'В паре с '+m.extra:'',m.caveat,m.shared?'Общий фильтр Trade для нескольких аффиксов':'',bs.map(i=>names[i]).join(', ')].filter(Boolean).join('\n');
 const dots=s.base<0?'<span class="dots">'+bs.map(i=>'<i class="g'+i%3+'"></i>').join('')+'</span>':'';
 let line=lang==='ru'?esc(m.ru):esc(m.full.replace(/^(Small|Notable) Passive Skills in Radius also grant /,''));
 if(isCoin(s))line=line.replace(/(\+?\([\d.]+[-–][\d.]+\)%?|[+-]?\d+(?:\.\d+)?%?)/,'<b>$1</b>');
 else if(lang==='ru'&&m.a!==null)line='<b>'+range(m)+'</b> '+line;
 else if(m.a!==null)line=line.replace(/(\+?(?:\([\d.]+-[\d.]+\)|\d+(?:\.\d+)?)%?)/,'<b>$1</b>');
 const tags=m.tags.map(t=>{
   const name=lang==='ru'?tagNames[t]:enTag(t);
   return '<button type="button" class="chip" data-tag="'+t+'" style="--ink:'+(palettes[t]||'#c6cddd')+'" aria-pressed="'+(tag===t)+'" title="'+(tag===t?'Снять фильтр':'Фильтровать')+' · '+tagNames[t]+'">'+name+'</button>'
 }).join(' ');
 const caption=isCoin(s)&&m.f?'<span class="affixname">'+esc(m.f)+(m.ilvl>1?' · iLvl '+m.ilvl+'+':'')+(m.extra?' · Парный эффект':'')+'</span>':'';
 const detail=m.blocked?'<span class="mismatch">'+esc(m.caveat)+'</span>':m.caveat?'<span class="mismatch">См. описание Trade</span>':'';
 return '<div class="modrow'+(on?' chosen':chosen?' elsewhere':'')+'" title="'+esc(hint)+'"><button class="hit" draggable="'+(!m.blocked)+'" '+(m.blocked?'disabled':'')+' aria-pressed="'+on+'" data-add="'+m.id+'" aria-label="'+esc((isCoin(s)?m.f+' ':'')+groupName(m)+m[lang]+(isCoin(s)?'':' '+range(m)))+'">'+caption+'<span class="desc">'+line+'</span><span class="mark">'+(m.blocked?'!':on?icon('check'):chosen?'№'+used[0]:icon('plus'))+'</span></button> '+dots+tags+detail+'</div>'
}
function catalog(preserve=false){
 bases();updateToggle();
 const tops={};if(preserve)for(let el of $('catalog').querySelectorAll('.modlist'))tops[el.dataset.kind]=el.scrollTop;
 let words=$('search').value.toLowerCase().replaceAll('ё','е').trim().split(/\s+/).map(w=>w.length>4?w.replace(/(ического|ический|ических|ическая|ическое|ические|ической)$/,'ич').replace(/(ого|ыми|ами|ая|ия|ам|ов|ый|ой|еи|ые|ом|а|и|ы|у|е)$/,''):w),tag=$('tag').value,selected=new Set(allRows(s).map(r=>r.id));
 $('clearTag').hidden=!tag;
 $('tag').classList.toggle('active',!!tag);
 $('language').innerHTML=['en','ru'].map(v=>'<button data-lang="'+v+'" class="'+(v===lang?'on':'')+'" aria-pressed="'+(v===lang)+'">'+v.toUpperCase()+'</button>').join('');
 const pool=mods.filter(m=>available(m,s)&&(!tag||m.tags.includes(tag))&&words.every(w=>m.text.includes(w)));
 const sub={all:pool.filter(standard),D:pool.filter(desecrated),E:pool.filter(m=>m.k==='E'),pair:pool.filter(m=>m.extra),picked:pool.filter(m=>selected.has(m.id))};
 const tabs=isCoin(s)?{all:'Все',pair:'Парные',picked:'Выбрано'}:{all:'Базовые',D:'Desecrated',E:'Corrupted'};
 $('tabs').innerHTML=Object.entries(tabs).map(([k,v])=>'<button data-tab="'+k+'" class="'+(k===tab?'on':'')+'" aria-pressed="'+(tab===k)+'">'+v+' <small>'+sub[k].length+'</small></button>').join('');
 const kinds=tab==='E'?['E']:['P','S'];
 $('catalog').classList.toggle('single',tab==='E');
 $('catalog').innerHTML=kinds.map(k=>{
  const label={P:'Префиксы',S:'Суффиксы',E:'Зачарования'}[k];
  const sortText=m=>isCoin(s)?m[lang].replace(/^[+-]?(?:\([\d.]+[-–][\d.]+\)|[\d.]+)%? (?:increased |to |увеличение |повышение |к )?/i,''):m[lang];
  const rows=sub[tab].filter(m=>m.k===k).sort((a,b)=>(isCoin(s)?a.f.localeCompare(b.f,'en'):0)||sortText(a).localeCompare(sortText(b),lang,{ignorePunctuation:true,numeric:true}));
  const n=rows.filter(m=>selected.has(m.id)).length;
  const empty='<div class="empty">Нет совпадений'+(words[0]||tag?'<button class="bare" data-clear="1">Сбросить фильтры</button>':'')+'</div>';
  return '<div class="modpanel '+k+'"><div class="modhead"><span class="badge '+k+'">'+(k==='E'?'✧':k)+'</span><h2>'+label+'</h2><span class="nmods">'+rows.length+'</span>'+(n?'<span class="picked">Выбрано '+n+'</span>':'')+'</div><div class="modlist" data-kind="'+k+'" role="region" aria-label="'+label+'">'+(rows.map(m=>affixRow(m,selected.has(m.id),tag)).join('')||empty)+'</div></div>'
 }).join('');
 for(let el of $('catalog').querySelectorAll('.modlist'))el.scrollTop=tops[el.dataset.kind]||0;
}
$('language').onclick=e=>{let v=e.target.dataset.lang;if(v&&lang!==v){lang=v;put('language',v);updateTags();catalog();selection()}};
$('clearTag').onclick=()=>{$('tag').value='';catalog()};

const groupLabel=(g,i)=>'№'+(i+1)+' · '+modes[g.type];
const current=()=>s.groups[s.active];
const selectGroupOptions=()=>Object.fromEntries(s.groups.map((g,i)=>[i,groupLabel(g,i)+' ('+g.rows.length+')']));
function quickUI(){
 $('destination').innerHTML=options(selectGroupOptions(),String(s.active));
 $('jumpTo').innerHTML=$('destination').innerHTML;
 $('jump').hidden=s.groups.length<2;
 $('hint').hidden=s.groups.length>=2;
 $('mobile').textContent='К запросу · '+allRows(s).length;
 $('amount').textContent=allRows(s).length;
}
function reveal(i,last=false){
 const box=$('selection'),el=box.children[i];
 if(!el)return;
 const dy=el.getBoundingClientRect().top-box.getBoundingClientRect().top;
 const end=dy+el.offsetHeight-box.clientHeight;
 if(last&&end>0)box.scrollTop+=end;
 else if(dy<0||end>0)box.scrollTop+=Math.min(dy,Math.max(0,end));
}
function redraw(last=false){
 catalog(true);selection();reveal(s.active,last)
}
function activate(i,expand=true){
 s.active=i;
 if(expand)current().collapsed=false;
 redraw()
}
function createGroup(type){
 s.groups.push(group(type));activate(s.groups.length-1)
}
$('modes').innerHTML=Object.entries(modes).map(([k,v])=>'<button data-new="'+k+'" title="Добавить группу '+v+'" aria-label="Добавить группу '+v+'">'+icon('plus')+v+'</button>').join('');
$('modes').onclick=e=>{const b=e.target.closest('[data-new]');if(b)createGroup(b.dataset.new)};
$('jumpTo').onchange=$('destination').onchange=e=>activate(+e.target.value);
$('quickNew').onclick=()=>{
 modal('Добавить группу',$('modes').innerHTML.replaceAll('data-new','class="newQuick" data-new'));
 $('modalContent').onclick=e=>{
  const b=e.target.closest('[data-new]');if(b){closeBox();createGroup(b.dataset.new)}
 }
};
function groupRow(g,i,r,j){
 const m=byId.get(r.id),weight=g.type==='weight',title=esc(m.en+' · '+range(m));
 const field=(k,l,ph)=>'<input autocomplete="off" inputmode="decimal" title="'+l+' · '+title+'" aria-label="Группа '+(i+1)+' · '+esc(m.en)+' · '+l+'" data-field="'+k+'" value="'+esc(r[k])+'" placeholder="'+ph+'">';
 const move=s.groups.length>1?'<button class="bare move" data-op="move" title="Перенести в другую группу" aria-label="Перенести '+esc(m.en)+'"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5v8q0 2 2 2h12m-5-5 5 5-5 5"/></svg></button>':'';
 return '<div class="rule" data-j="'+j+'"><div class="dragname" draggable="true" title="'+esc(m.full)+' · '+range(m)+'">'+badge(m)+'<span>'+special(m)+groupName(m)+esc(m[lang])+'</span></div>'+
 (m.a===null?'':'<div class="bounds">'+(weight?'<label>Вес '+field('w','Вес','Вес')+'</label><span class="contribution"></span>':'')+field('lo','Мин','Мин')+field('hi','Макс','Макс')+'</div>')+move+'<button class="bare remove" data-op="remove" title="Убрать свойство" aria-label="Убрать '+esc(m.en)+'">'+icon('x')+'</button></div>'
}
function groupBox(g,i){
 const n=g.rows.length,on=i===s.active,title=groupLabel(g,i);
 const field=(k,l)=>'<input inputmode="'+(g.type==='count'?'numeric':'decimal')+'" autocomplete="off" aria-label="'+title+' · '+l+'" title="'+l+'" data-param="'+k+'" value="'+esc(g[k])+'" placeholder="'+l+'">';
 const summary=g.type==='and'?'Все '+n:g.type==='count'?(g.count||'0')+(g.countMax!==''?'–'+g.countMax:'')+' из '+n:'Σ · '+n;
 const details=g.type==='count'?'<div class="conditions"><span>Совпадения <small data-cap></small></span>'+field('count','Мин')+field('countMax','Макс')+'</div>':
 g.type==='weight'?'<div class="conditions"><span>Сумма <small data-cap></small></span><button class="bare ratio" data-op="auto">'+(g.auto?'Числом':'В %')+'</button>'+(g.auto?'<strong data-score></strong>':field('min','Мин'))+field('max','Макс')+'</div>'+(g.auto?'<div class="score progress"><input type="range" min="0" max="100" step="1" data-param="pct" aria-label="'+title+' · Процент от максимума" value="'+esc(g.pct)+'"><strong data-pct></strong></div>':''):'';
 return '<div class="groupbox'+(on?' active':'')+(g.collapsed?' collapsed':'')+'" data-g="'+i+'">'+
 '<div class="grouphead"><button class="bare choose" data-op="select" aria-pressed="'+on+'" title="Добавлять в группу '+(i+1)+'" aria-label="Выбрать группу '+(i+1)+'">'+(i+1)+'</button>'+
 '<select data-type aria-label="Тип группы '+(i+1)+'" class="kind '+g.type+'">'+options(modes,g.type)+'</select>'+
 '<button class="bare target" data-op="select" title="Выбрать группу '+(i+1)+'">'+(g.collapsed?summary:on?'Активная':n+' св.')+'</button>'+
 '<button class="bare fold" data-op="fold" aria-expanded="'+!g.collapsed+'" title="'+(g.collapsed?'Развернуть':'Свернуть')+' группу">'+icon('down')+'</button>'+
 '<button class="bare remove" data-op="delete" title="Удалить группу" aria-label="Удалить группу '+(i+1)+'">'+icon('trash')+'</button></div>'+
 (g.collapsed?'':details+balanceControls(g,i)+(n?g.rows.map((r,j)=>groupRow(g,i,r,j)).join(''):'<button class="bare droptext" data-op="select">'+icon('plus')+(on?'Выберите свойства в каталоге':'Добавлять свойства сюда')+'</button>'))+'</div>'
}
function selection(){
 quickUI();
 $('selection').innerHTML=s.groups.map(groupBox).join('');
 calc()
}
function calc(){
 const a=analysis(s);
 for(const [i,g] of s.groups.entries()){
   const el=$('selection').children[i],info=a.info[i],cap=el.querySelector('[data-cap]');
   if(cap)cap.textContent=info.max===null?'':'· макс. '+info.max;
   if(g.type==='weight')el.querySelectorAll('.contribution').forEach((cell,j)=>{
     const r=g.rows[j],bounds=rollBounds(r),w=num(r.w);
     if(!bounds||!Number.isFinite(w)||w===0){cell.textContent='—';cell.title='Проверьте вес и границы';return}
     const [lo,hi]=bounds,values=[...new Set(bounds.map(n=>scoreNumber(n*w)))];
     cell.textContent='→ '+values.join('…');
     cell.title='Вклад в сумму при значениях '+[...new Set([lo,hi])].join('–')+' и весе '+r.w+'. Середина диапазона даёт '+scoreNumber((lo+hi)*w/2)
   });
   if(el.querySelector('[data-score]')){
     el.querySelector('[data-score]').textContent='от '+(info.min??'—');
     el.querySelector('[data-pct]').textContent=g.pct+'%'
   }
 }
 for(let k of ['copy','open','save'])$(k).disabled=!!a.errors.length;
 let notes=a.notes.slice();
 if(!storeOk)notes.push('Браузер ограничил локальное хранение. Сохраните ссылку вручную.');
 $('messages').innerHTML=[...new Set(a.errors)].map(t=>'<div class="error">'+esc(t)+'</div>').join('')+[...new Set(notes)].map(t=>'<div class="warning">'+esc(t)+'</div>').join('');
 put(draftKey(s),s);put('lastCategory',isCoin(s)?'coins':'jewels')
}
function moveDialog(i,j){
 const r=s.groups[i].rows[j],m=byId.get(r.id);
 modal('Перенести свойство','<p>'+esc(m[lang])+'</p>'+s.groups.map((g,k)=>k===i?'':'<button class="newQuick" data-dest="'+k+'" '+(g.rows.some(x=>x.id===r.id)||m.a===null&&g.type==='weight'?'disabled':'')+'>'+groupLabel(g,k)+'</button>').join(''));
 $('modalContent').onclick=e=>{const b=e.target.closest('[data-dest]');if(b){closeBox();addTo(+b.dataset.dest,r.id,{i,j})}}
}
$('selection').onclick=e=>{
 const el=e.target.closest('[data-g]');if(!el)return;
 const i=+el.dataset.g,g=s.groups[i],op=e.target.closest('[data-op]')?.dataset.op,j=+e.target.closest('[data-j]')?.dataset.j;
 if(op==='balance'||op==='revert'){applyBalance(g,el,op==='revert');return}
 if(op==='remove'){previousWeights.delete(g);g.rows.splice(j,1);catalog(true);selection();return}
 if(op==='move'){moveDialog(i,j);return}
 if(op==='delete'){
   const old=structuredClone(s);
   s.groups.splice(i,1);if(!s.groups.length)s.groups.push(group('and'));
   s.active=Math.min(s.groups.length-1,s.active-(i<s.active?1:0));
   redraw();undo(old,'Группа удалена');return
 }
 if(op==='fold'){g.collapsed=!g.collapsed;selection();return}
 if(op==='auto'){
   const a=analysis(s).info[i];
   if(g.auto)g.min=a.min??'';
   else if(a.max>0&&g.min!=='')g.pct=Math.min(100,Math.max(0,Math.round(num(g.min)/a.max*100)))||0;
   g.auto=!g.auto;selection();return
 }
 if(e.target.closest('input,select,label'))return;
 if(i!==s.active||g.collapsed)activate(i)
};
$('selection').oninput=e=>{
 const d=e.target.dataset,g=s.groups[+e.target.closest('[data-g]').dataset.g];
 if(d.field){
   g.rows[+e.target.closest('[data-j]').dataset.j][d.field]=e.target.value;
   if(d.field==='w'&&previousWeights.delete(g))e.target.closest('[data-g]').querySelector('.balanceNotice').hidden=true
 }
 else if(d.param)g[d.param]=e.target.value;
 else return;
 calc()
};
$('selection').onchange=e=>{
 if(e.target.matches('[data-basis]')){s.groups[+e.target.closest('[data-g]').dataset.g].balanceBy=e.target.value;calc();return}
 if(!e.target.matches('[data-type]'))return;
 const i=+e.target.closest('[data-g]').dataset.g,g=s.groups[i];
 if(e.target.value==='weight'&&g.rows.some(r=>byId.get(r.id).a===null)){e.target.value=g.type;notify('В группе есть свойства без числа. Для них нужен AND или COUNT');return}
 previousWeights.delete(g);g.type=e.target.value;activate(i)
};
function changeBase(base,tl){
 const next={...s,base,tl},keep=allRows(s).filter(r=>available(byId.get(r.id),next));
 function apply(){s={...next,groups:s.groups.map(g=>({...g,rows:g.rows.filter(r=>keep.includes(r))}))};resetView();full()}
 if(keep.length===allRows(s).length)apply();
 else confirmBox('Сменить базу?', 'На '+baseName(next)+' недоступны выбранные свойства ('+(allRows(s).length-keep.length)+'). При переходе они будут убраны из запроса.', 'Перейти на '+baseName(next),apply)
}
$('families').onclick=e=>{let b=e.target.closest('[data-tl]');if(b)changeBase(s.base,!!+b.dataset.tl)};
$('bases').onclick=e=>{let b=e.target.closest('[data-base]');if(b)changeBase(+b.dataset.base,s.tl)};
$('any').onclick=()=>changeBase(-1,s.tl);

$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;catalog();$('catalog').scrollTop=0};
for(let k of ['search','tag'])$(k).oninput=()=>{catalog();$('catalog').scrollTop=0};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!$('dialog').open&&!e.target.matches('input,select')){e.preventDefault();$('search').focus()}});
$('catalog').onclick=e=>{
 if(e.target.closest('[data-clear]')){$('search').value='';$('tag').value='';catalog();return}
 const t=e.target.closest('[data-tag]');if(t){$('tag').value=$('tag').value===t.dataset.tag?'':t.dataset.tag;catalog();return}
 let b=e.target.closest('[data-add]');if(!b)return;
 const id=b.dataset.add;
 addTo(s.active,id,null,true);
 if(e.detail===0)$('catalog').querySelector('[data-add="'+id+'"]')?.focus({preventScroll:true})
};
for(let k of controls)$(k).oninput=e=>{s[k]=e.target.value;calc()};
$('league').onfocus=e=>e.target.select();
$('reset').onclick=()=>{let old=s;s=migrate({...(isCoin(s)?coinBlank():blank()),base:s.base,tl:s.tl,league:s.league});resetView();full();undo(old,'Запрос сброшен')};
function undo(old,t){notify(t);let b=document.createElement('button');b.style.cssText='display:inline;margin-left:12px;background:none;border:0;color:#3a2a19;text-decoration:underline;height:20px;padding:0';b.textContent='Отменить';b.onclick=()=>{s=old;resetView();full();$('toast').className=''};$('toast').append(b)}
function modal(title,html){
 $('modalTitle').textContent=title;$('modalContent').innerHTML=html;if(!$('dialog').open)$('dialog').showModal()
}
function closeBox(){$('dialog').close()}
$('close').onclick=closeBox;
$('dialog').onclick=e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeBox()}};
function confirmBox(title,body,act,fn){
 modal(title,'<p>'+esc(body)+'</p><button id="yes" class="gold">'+esc(act)+'</button><button class="bare" style="margin:14px auto 0" id="no">Отмена</button>');
 $('yes').onclick=()=>{closeBox();fn()};$('no').onclick=closeBox
}
function form(title,prompt,label,def,action,fn){
 modal(title,'<p>'+prompt+'</p><form class="form" id="form"><label>'+label+'<input autocomplete="off" id="field" required value="'+esc(def)+'"></label><div id="issue"></div><button class="gold">'+action+'</button></form>');
 $('field').focus();$('field').select();
 $('form').onsubmit=async e=>{e.preventDefault();try{let v=$('field').value.trim();if(!v)throw Error('Заполните поле.');await fn(v)}catch(err){$('issue').className='error';$('issue').textContent=err.message}}
}
$('save').onclick=()=>form('Сохранить пресет','Пресеты сохраняются только в этом браузере на этом сайте.','Название',baseName(s)+' · '+(presets.length+1),'Сохранить',v=>{
 if(v.length>80)throw Error('Не более 80 символов.');
 if(presets.some(p=>p.name===v))throw Error('Такое имя уже есть. Укажите другое.');
 let list=[{name:v,state:structuredClone(s)},...presets];if(!put('saved',list))throw Error('Хранилище недоступно. Скопируйте ссылку.');presets=list;closeBox();notify('Пресет сохранён')
});
$('saved').onclick=function showSaved(){
 const items=[...presets,{name:"Пример · Две группы COUNT",state:doubleCount()},{name:'Пример · Bullseye',state:migrate(coinExample())},{name:'Пример · Лучник',state:migrate(example())}];
 modal('Пресеты',items.map(({name,state},i)=>'<div class="saved"><button class="bare" data-load="'+i+'">'+esc(name)+'<small>'+esc(baseName(state))+' · '+allRows(state).length+' св. · '+esc(state.league)+'</small></button>'+(i<presets.length?'<button class="square bare" aria-label="Удалить" data-del="'+i+'">'+icon('trash')+'</button>':'')+'</div>').join(''));
 $('modalContent').onclick=e=>{
  let b=e.target.closest('[data-load],[data-del]');if(!b)return;
  if(b.dataset.del!==undefined){let i=+b.dataset.del;confirmBox('Удалить пресет?',presets[i].name,'Удалить',()=>{presets.splice(i,1);put('saved',presets);showSaved()});return}
  const old=s;s=structuredClone(items[+b.dataset.load].state);closeBox();resetView();full();undo(old,'Пресет загружен')
 }
};
$('import').onclick=()=>form('Импорт ссылки','Вставьте длинный адрес поиска PoE 2 Trade с параметрами самоцвета или монеты Просперо. Короткие ссылки с серверным ID не содержат фильтров.','Ссылка Trade','','Импортировать',async v=>{
 let next=await decode(v);const old=s;s=next;closeBox();resetView();full();undo(old,'Фильтры загружены')
});
function showLink(url){
 modal('Готовая ссылка','<p>Скопируйте адрес или откройте его в браузере с авторизацией Path of Exile.</p><input id="url" readonly aria-label="Ссылка"><a id="follow" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:16px">Открыть в Trade ↗</a>');
 $('url').value=url;$('follow').href=url;$('url').select()
}
$('copy').onclick=async()=>{try{let url=await encode(s);try{await navigator.clipboard.writeText(url);notify('Ссылка скопирована')}catch{showLink(url)}}catch(e){notify(e.message)}};
$('open').onclick=async()=>{try{let url=await encode(s);const w=window.open(url,'_blank');if(w)w.opener=null;else showLink(url)}catch(e){notify(e.message)}};
$('help').onclick=$('about').onclick=()=>modal('Как пользоваться TradeCraft',`
<p>Нажмите на строку, чтобы выбрать свойство или убрать его. Нажатие на цветной тег фильтрует оба списка. Повторное нажатие снимает фильтр. Переключатель EN / RU меняет язык названий. В режиме «Все базы» цветные точки показывают доступные базы. <strong>P</strong> — префикс, <strong>S</strong> — суффикс. Точное описание на английском доступно при наведении. Русские подписи — краткий перевод. Клавиша <strong>/</strong> переводит фокус в поиск.</p>
<p><strong>Группы.</strong> Нажмите + AND, + COUNT или + Weighted Sum, чтобы добавить блок. Нажмите номер нужного блока, чтобы сделать его активным. Клик по свойству в каталоге меняет только активную группу. Галочка отмечает свойства в ней, номер показывает первую из других групп, где есть свойство.</p>
<p>Перетащите свойство из каталога в любой блок или за название из одного блока в другой. Для переноса также можно нажать стрелку в строке. В разные группы можно добавить одно свойство с разными условиями. Все непустые группы действуют одновременно. В пресетах есть пример с двумя COUNT.</p>
<p><strong>AND</strong> требует каждое свойство. В COUNT задайте границы числа совпадений. Для ровно двух совпадений введите 2 в обоих полях. Пустое поле не ограничивает поиск. При переходе к весам заданные границы сохраняются. Пустые блоки остаются в пресете и пропускаются при создании ссылки.</p>
<p><strong>Weighted Sum</strong> складывает значения, умноженные на веса. Например, 10% урона с весом 1 и 3% скорости с весом 3 дают 19. Порог задаётся числом или долей от максимума. Максимум учитывает AND и COUNT. Другие взвешенные суммы оцениваются отдельно. Свойства без числа доступны для AND и COUNT. На Trade для сортировки по сумме нажмите Sum.</p>
<p><strong>Сбалансировать веса</strong> выравнивает вклад выбранных свойств одной группы. Для диапазонов 2–4 и 10–15 в режиме «По максимуму» получаются веса 3,75 и 1. Оба лучших значения дают 15 очков. «По середине» сравнивает середины диапазонов, здесь это 3 и 12,5. Коэффициенты округляются до четырёх знаков. Стрелка у веса показывает вклад от нижней до верхней границы.</p>
<p>Расчёт учитывает поля «Мин» и «Макс» каждой строки и сохраняет знак веса. Числовые пороги остаются прежними, процент пересчитывается автоматически. После изменения состава группы или границ нажмите кнопку ещё раз. Веса можно скорректировать вручную с учётом важности свойства для билда.</p>
<p><strong>Расчёт для самоцветов</strong> допускает до двух префиксов и двух суффиксов (по одному для магических), одно зачарование Corrupted и один аффикс Desecrated, в том числе парный. Цветные точки отражают доступность, не вероятность. При выборе всех баз расчёт берёт лучший из трёх вариантов. Trade получает категорию Jewel без ограничения разновидности.</p>
<p>Оценка не учитывает необычные результаты крафта, изменение силы свойств, взаимодействия радиуса и дополнительные аффиксы. При прямом поиске предупреждения не мешают открыть Trade. Если выбран Time-Lost, «Малые» и «Значимые» относятся к пассивным умениям в радиусе.</p>
<p>Настройки остаются в браузере. Вход нужен только на официальном сайте. Импорт поддерживает длинные ссылки с совместимыми группами и ценой до указанной суммы. Сортировка не импортируется.</p>
<p>Данные <a href="https://repoe-fork.github.io/pob-data/poe2/" target="_blank" rel="noopener">Path of Building 2</a> и <a href="https://poe2db.tw/us/Prosperos_Coin" target="_blank" rel="noopener">PoE2DB</a>, снимок от 19.12.2026. Справочник встроен в файл. После обновления игры значения могут измениться.</p><p>Игровые данные © Grinding Gear Games. Независимый проект, не связан с Grinding Gear Games и не одобрен компанией.</p>`);
$('mobile').onclick=()=>document.querySelector('aside').scrollIntoView({behavior:'smooth'});
new IntersectionObserver(es=>$('mobile').classList.toggle('show',!es[0].isIntersecting&&es[0].boundingClientRect.top>0)).observe(document.querySelector('aside'));
bindGroupDrag();
full();
