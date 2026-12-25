const fs=require('fs'),assert=require('node:assert/strict');
const db=require('../scripts/catalog.cjs');
eval(fs.readFileSync(__dirname+'/../src/core.js','utf8')+`
;(async()=>{
let s=example();assert.equal(analysis(s).max,42);assert.equal(analysis(s).min,35.7);
async function test(s){
 const url=await encode(s);
 const prefix='https://pathofexile2.com/ru/trade/search/poe2/'+encodeURIComponent(s.league.trim())+'/';
 assert.ok(url.startsWith(prefix));
 assert.match(url.slice(prefix.length),/^H4sI[A-Za-z0-9_-]+$/);
 const u=await decode(url);
 assert.equal(u.league,s.league.trim());
 assert.deepEqual(query(u),query(s));
 return url
}
const url=await test(s);
for(const legacy of ['www.pathofexile.com/trade2','pathofexile2.com/trade']){
 const old=await decode(url.replace('pathofexile2.com/ru/trade',legacy));
 assert.deepEqual(query(old),query(s));
}
for(let m of db.mods){
 for(let mode of ['and','count','weight']){
 if(m.a===null&&mode==='weight')continue;
 let t={...blank(),base:m.b[0]%3,tl:m.b[0]>=3,rows:[row(m.id,mode,1.5)],mode};
 if(m.a!==null){t.rows[0].lo=m.a;t.rows[0].hi=m.z}
 if(mode==='weight')assert.equal(analysis(t).max,round(m.z*1.5));
 await test(t)
 }
}
console.log('all single filters OK');
s.rows[0].mode='and';s.rows[0].lo='10';s.rows[1].mode='count';s.rows[1].hi='3';s.price='3,5';s.status='securable';s.corrupt='true';s.league='HC Conquerors of Wraeclast';assert.equal(analysis(s).max,18);await test(s);
s.rarity='magic';assert.equal(analysis(s).max,0);s.rarity='rare';s.base=-1;await test(s);
s=example();s.rows.push(row('explicit.stat_3141070085','weight',2));assert.equal(analysis(s).max,54);
s.rows.forEach(x=>x.mode='and');assert.equal(analysis(s).max,null);
s.rows.forEach(x=>x.mode='count');s.count=3;assert.equal(analysis(s).maxCount,3);
s={...blank(),rows:[row('desecrated.stat_2843214518'),row('desecrated.stat_2866361420')]};assert.equal(analysis(s).max,0);await test(s);s.rows.push(row('desecrated.stat_2106365538'));assert.equal(analysis(s).max,null);
await assert.rejects(decode('https://www.pathofexile.com/trade2/search/poe2/Standard/abc'));
s={...blank(),rows:[row('explicit.stat_924253255','and')]};s.rows[0].lo=5;assert.equal(query(s).stats[0].filters[0].value.max,-5);await test(s);
console.log('Groups, limits, prices, special mods OK');
let count=0;
for(let m of Object.values(coin.stats)){
 if(m.blocked)continue;
 count++;
 for(let mode of ['and','count','weight']){
  if(m.a===null&&mode==='weight')continue;
  const c={...coinBlank(),rows:[row(m.id,mode,1.5)],mode};
  if(m.a!==null){c.rows[0].lo=m.a;c.rows[0].hi=m.z}
  assert.equal(query(c).type,"Prospero's Coin");
  assert.equal(query(c).stats[0].filters[0].id,m.id.replace('coin.','explicit.'));
  assert(analysis(c).max!==null,m.id);
  if(mode==='weight')assert.equal(analysis(c).max,round(m.z*1.5),m.id);
  await test(c)
 }
}
assert.equal(count,229);
let c=coinExample();await test(c);assert.equal(analysis(c).max,0);
c.rows.push(row('coin.stat_1264234372'));assert.equal(analysis(c).max,null);
c.rows.forEach(x=>x.mode='count');assert.equal(analysis(c).maxCount,2);
c={...coinBlank(),rows:[row('coin.stat_3813829651'),row('coin.stat_4015291326')]};assert.equal(analysis(c).max,0);c.rows[1].lo=12;assert.equal(analysis(c).max,null);
c.rows.forEach(r=>{r.lo='';r.mode='weight'});assert.equal(analysis(c).max,20);
c.rows=[row('coin.stat_752930724')];c.rows[0].lo=18;assert.equal(query(c).stats[0].filters[0].value.max,-18);
await test(c);
console.log('All coins OK');
})().catch(e=>{console.error(e);process.exitCode=1})`)
