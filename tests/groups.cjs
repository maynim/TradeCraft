const assert=require('node:assert/strict'),fs=require('fs'),db=require('../scripts/catalog.cjs');
const read=f=>fs.readFileSync(__dirname+'/../src/'+f,'utf8');
const handlers=read('groups.js');
const box={},events={},document={addEventListener:(k,fn)=>events[k]=fn,querySelectorAll:()=>[]};
eval(read('core.js')+'\n'+handlers+'\n('+run.toString()+')().catch(e=>{console.error(e);process.exitCode=1})');
function $(){return box}
let s;
function redraw(){}
function notify(){}
function calc(){}
async function run(){
 await Promise.resolve();
 bindGroupDrag();
 async function test(state){
   const u=await encode(state);
   assert.deepEqual(query(await decode(u)),query(state));
   return u
 }
 const a=doubleCount();
 assert.deepEqual(query(a).stats.map(x=>[x.type,x.filters.length,x.value.min]),[['count',4,2],['count',2,1]]);
 assert.deepEqual(analysis(a).info.map(x=>x.max),[2,2]);
 await test(a);
 const [attack,bows]=a.groups[0].rows;
 const [crit,speed]=a.groups[1].rows;
 const and=rows=>({...group('and'),rows});
 a.groups[0].countMax=2;
 a.groups[1].countMax=1;
 a.groups.push(and([{...attack,lo:9}]),and([{...attack,hi:10}]),{...group('weight'),auto:true,pct:50,rows:[{...attack,w:2}]},{...group('weight'),min:3,max:30,rows:[{...crit,w:1.5}]},group('count'));
 const qa=query(a);
 assert.deepEqual(qa.stats.map(g=>g.type),['count','count','and','and','weight','weight']);
 assert.deepEqual(qa.stats.map(g=>g.value),[{min:2,max:2},{min:1,max:1},undefined,undefined,{min:10},{min:3,max:30}]);
 assert.deepEqual(analysis(a).info.slice(4,6).map(v=>v.max),[20,27]);
 await test(a);
 a.groups[3].rows[0].hi=8;assert.equal(analysis(a).max,null);
 a.groups[3].rows[0].hi=10;
 a.groups[1].count='';a.groups[1].countMax=0;assert.equal(analysis(a).info[5].max,0);
 await test(a);
 a.groups[1].count=2;assert.throws(()=>query(a));
 const c=migrate(coinExample()),[pre,suf]=c.groups[0].rows;
 c.groups=[and([pre]),and([suf]),{...group('count'),rows:[pre,suf],count:2},{...group('count'),rows:[pre]},{...group('weight'),rows:[{...pre,w:2}],auto:true}];
 assert.equal(analysis(c).max,60);await test(c);
 const old=example();old.rows[1].mode='count';old.rows[2].mode='and';
 const upgraded=migrate(old);assert.equal(upgraded.active,2);assert.equal(upgraded.groups.length,3);await test(upgraded);
 console.log('Six-group query, independent weights and bounds, shared stats, coin limits and legacy migration verified');
 s=doubleCount();s.groups.push(group('weight'));
 const classList={add(){}},target=i=>({closest:sel=>sel==='[data-g]'?{dataset:{g:i}}:null});
 const dataTransfer={setData(){}},drop=i=>box.ondrop({target:target(i),preventDefault(){},dataTransfer});
 const start=(i,j)=>{const src={classList,closest:sel=>sel==='[data-j]'?{dataset:{j}}:target(i).closest(sel)};events.dragstart({target:{closest:sel=>sel==='.dragname'?src:null},dataTransfer})};
 s.groups[0].rows[0].lo=11;
 start(0,0);drop(2);assert.equal(s.active,2);assert.equal(s.groups[0].rows.length,3);assert.equal(s.groups[2].rows[0].lo,11);
 events.dragstart({target:{closest:sel=>sel==='[data-add]'?{classList,dataset:{add:attack.id}}:null},dataTransfer});
 drop(0);assert.equal(s.groups[0].rows.length,4);assert.equal(s.groups[0].rows[3].lo,'');
 start(2,0);drop(0);assert.equal(s.groups[2].rows.length,1);assert.equal(s.groups[0].rows.length,4);
 await test(s);
 console.log('Drag handlers, duplicate protection, preserving limits and order verified')
 const weightedBlock={...group('weight'),auto:true,rows:[row('explicit.stat_681332047'),row('explicit.stat_4245807640')]};
 const part={...migrate(blank()),groups:[weightedBlock,structuredClone(weightedBlock)]};
 const el={querySelectorAll:()=>[{},{}],querySelector:()=>({})};
 applyBalance(weightedBlock,el,false);
 assert.deepEqual(weightedBlock.rows.map(r=>r.w),[3.75,1]);
 assert.deepEqual(analysis(part).info,[{max:30,min:25.5},{max:19,min:16.15}]);
 assert.deepEqual(query(part).stats[0].filters.map(v=>v.value.weight),[3.75,1]);
 await test(part);
 applyBalance(weightedBlock,el,true);assert.deepEqual(weightedBlock.rows.map(r=>r.w),[1,1]);
 weightedBlock.balanceBy='mid';assert.deepEqual(balancedWeights(weightedBlock),[4.1667,1]);
 weightedBlock.rows[0].lo='3';weightedBlock.rows[1].hi='14';assert.deepEqual(balancedWeights(weightedBlock),[3.4286,1]);
 weightedBlock.balanceBy='max';weightedBlock.rows[0].w='-1,5';weightedBlock.rows[0].hi='3,9';assert.deepEqual(balancedWeights(weightedBlock),[-4.6667,1]);
 weightedBlock.rows[0].hi='2';assert.throws(()=>balancedWeights(weightedBlock));assert.equal(weightedBlock.rows[0].w,'-1,5');
 for(const m of byId.values()){
  if(m.blocked||m.a===null)continue;
  assert.deepEqual(rollBounds(row(m.id)),[m.a,m.z],m.id);
  for(const mode of ['max','mid']){
    const weights=balancedWeights({...group('weight'),balanceBy:mode,rows:[row(m.id),row('explicit.stat_681332047')]});
    assert(weights.every(v=>Number.isFinite(v)&&v>=1));
  }
 }
 console.log('Weight limits, example, undo, trade link, independent thresholds, all numeric ranges verified')
}
