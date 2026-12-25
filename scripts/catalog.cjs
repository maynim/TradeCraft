const fs=require('fs'), read=n=>fs.readFileSync(__dirname+'/../data/'+n,'utf8'),load=n=>JSON.parse(read(n+'.json'));
const J=Object.values(load('ModJewel')),B=load('Bases_jewel'),S=new Map(load('TradeSiteStats').flatMap(x=>x.entries).map(x=>[x.id,x.text])),names=['Ruby','Emerald','Sapphire','Time-Lost Ruby','Time-Lost Emerald','Time-Lost Sapphire'];
const use=(x,b)=>x.weightVal[x.weightKey.findIndex(k=>B[b].tags[k])] > 0;
const ru=read('ru.txt').trim().split(/\r?\n/),std=J.filter(x=>x.weightVal.includes(1)&&!x.nodeType);
if(ru.length!==std.length)throw Error(ru.length+' vs '+std.length)
const tr=Object.fromEntries(std.map((x,i)=>[x.group,ru[i]])),rh=Object.fromEntries(std.map((x,i)=>[Object.keys(x.tradeHashes).at(-1),ru[i]]));
Object.assign(rh,{328541901:'Интеллект',721014846:'Невосприимчивость к помехам',1436284579:'Невосприимчивость к ослеплению',1658498488:'Невосприимчивость к осквернённой крови',1671376347:'Сопротивление молнии',2923486259:'Сопротивление хаосу',3261801346:'Ловкость',3372524247:'Сопротивление огню',3429557654:'Невосприимчивость к увечью',4080418644:'Сила',4220027924:'Сопротивление холоду',85367160:'Возмещение урона в виде маны',160888068:'Максимум здоровья',242637938:'Шанс вызвать кровотечение',315791320:'Сила аур',656461285:'Интеллект',734614379:'Сила',1034611536:'Заряды оберегов в секунду',1148433552:'Заряды флаконов здоровья в секунду',2074866941:'Эффект восприимчивости',2135541924:'Снижение шанса получить критический удар',2589572664:'Максимум маны',2709646369:'Доля урона, снимаемая с маны до здоровья',2783157569:'Общая броня, уклонение и энергетический щит',3037553757:'Эффект усилений боевых кличей',3481083201:'Шанс отравить',3566150527:'Регенерация здоровья в секунду',3669820740:'Возмещение урона в виде здоровья',3939216292:'Заряды флаконов маны в секунду',4043376133:'Сила истощения Бездны',4139681126:'Ловкость',4257790560:'Эффективность затрат маны'});
tr.MinionCriticalStrikeChanceIncrease='Шанс критического удара приспешников';
let mods={},pairs=[];
for(let [type,src] of [['explicit',J],['desecrated',Object.values(load('ModVeiled'))],['enchant',Object.values(load('ModCorrupted'))]]){
for(let x of src){
 if(type!=='explicit'&&!x.weightKey.some(k=>k.includes('jewel')))continue;
 let bases=names.flatMap((b,i)=>use(x,b)?[i]:[]);if(!bases.length)continue;
 let ids=[];
 for(let [h,[s]] of Object.entries(x.tradeHashes)){
 if(x.group==='JewelRadiusLargerRadiusTwo'&&h==='1060572482')continue;
 let id=type+'.stat_'+h+(h==='3891355829'?(s.includes('Large')?'|2':'|1'):'');
 const t=S.get(id);if(!t)throw Error(id);
 let r=s.match(/\(([\d.]+)-([\d.]+)\)/)||s.match(/(\d+(?:\.\d+)?)/),a=r?+r[1]:null,z=r?+(r[2]||r[1]):null;
 const label=type==='explicit'?tr[x.group]:rh[h];
 if(!label)throw Error(h+' '+s);
 const node=s.startsWith('Notable Passive')?2:s.startsWith('Small Passive')?1:0;
 const en=s.replace(/^(Small|Notable) Passive Skills in Radius also grant /,'').replace(/\([\d.]+-[\d.]+\)|\d+(?:\.\d+)?/,'#').replace(/^#% increased /,'').replace(/^\+?#%? to /,'').replace(/^#% (faster |reduced |Surpassing )/,'$1').replace(/^./,m=>m.toUpperCase());
 let m={id,b:bases,en,ru:label,n:node,a,z,p:s.includes('%'),inv:s.includes('reduced')&&t.includes('increased'),k:type==='enchant'?'E':x.type[0],g:h==='3891355829'?'Radius':x.group,f:x.affix,t:x.modTags.filter(t=>!t.endsWith('_mod')),full:s};
 if(mods[id]){if(type!=='desecrated'||a!==mods[id].a||z!==mods[id].z)throw Error('collision '+id);mods[id].t=[...new Set([...m.t,...mods[id].t])]}else mods[id]=m;
 ids.push(id)
 }
 if(type==='desecrated')pairs.push(ids);
}}
const data={names:[...names,"Prospero's Coin"],mods:Object.values(mods),pairs,coin:require('./coins.cjs')};
module.exports=data;
