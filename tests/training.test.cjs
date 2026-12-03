const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync,existsSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');

global.window = global;
require('../legacy.js');
require('../catalog.js');
require('../training.js');
require('../poses.js');
const T = Training, C = TrainingCatalog;
const start = new Date(2026,10,30,23,58).getTime();
const v1 = {
  start:'2026-11-23', weight:[{date:'2026-11-23',kg:63.2},{date:'2026-11-24',kg:63.4}],
  sessions:{'2026-11-23':{sets:{'0:0':true,'-1:0':true}, values:{0:'11 / 5 кг'}, note:'Сохранить', finished:false, started:'2026-11-23T09:12:00.000Z'},
    '2026-11-24':{sets:{'1:1':true}, values:{1:'10 повторов'}, note:'Архив', finished:true}},
  settings:{sound:false,rest:45,goal:68,unknown:'Сохранить'}, unknown:['legacy'],
};
const oldActive = {
  id:'v3-1', day:2, cycle:1, mode:'medium', date:T.dateKey(new Date(start)), started:new Date(start).toISOString(),
  phase:'rest', cursor:0, deadline:start+60_000, left:60, restSeconds:60, note:'Незавершённая',
  logs:[{name:'Тестовый подход',rep:'12',cursor:0,at:new Date(start).toISOString()}],
  steps:[{name:'Боксёрская стойка',seconds:60,group:'Основная часть',set:1,total:1},
    {name:'Джеб',seconds:30,group:'Основная часть',set:1,total:1}],
};
const v2 = {...v1,v2:{records:[{...oldActive,phase:'summary',finished:true}],active:null}};
const v3 = {...v2,settings:{...v2.settings,mode:'hard'},v2:{...v2.v2,active:oldActive}};

test('v1, v2, v3 and v4 migration preserves every archived property and active payload', () => {
  for (const fixture of [v1,v2,v3]) {
    const migrated = T.migrate(fixture,start);
    for (const name of Object.keys(fixture)) assert.deepEqual(migrated[name],fixture[name]);
    assert.equal(migrated.v4.version,4);
    assert.equal(T.profile(migrated).program,'hybrid');
    assert.deepEqual(T.migrate(migrated,start),migrated);
  }
  assert.equal(T.profile(T.migrate(v3)).intensity,'hard');
  assert.equal(T.key,'quiet-training-v1');
  assert.throws(() => T.migrate({...v1,weight:[{date:'2026-02-31',kg:63}]}));
  assert.throws(() => T.migrate({...v1,v4:{version:5}}));
});

test('unfinished date-based workout resumes exactly the unmarked legacy rows', () => {
  const state=T.migrate(v1,start), date='2026-11-23';
  const plan=T.legacyPlan(state,date);
  const a=T.resumeLegacy(state,date,start);
  assert.deepEqual(a.steps,plan.steps.filter(x=>!x.checked));
  assert.equal(a.started,v1.sessions[date].started);
  assert.equal(a.steps.filter(x=>x.i===0).length,1);
  assert.deepEqual(state.sessions,v1.sessions);
  while (a.phase!=='summary') {
    const x=a.steps[a.cursor];
    assert.ok(T.work(a,start));
    assert.ok(T.mark(a,{value:x.target},start));
    if (a.phase==='rest') T.next(a,start,true);
  }
  assert.ok(T.finish(state,true,start));
  assert.equal(state.sessions[date].finished,true);
  assert.match(state.sessions[date].values[0],/^11 \/ 5 кг/);
  assert.deepEqual(state.sessions['2026-11-24'],v1.sessions['2026-11-24']);
});

test('old guided session keeps rest, cursor and plan across profile changes and round-trip', () => {
  const state=T.migrate(v3,start);
  state.v4.profile.program='core';
  state.v4.profile.gear.body=false;
  assert.deepEqual(T.start(state,start),oldActive);
  const read=T.migrate(JSON.parse(JSON.stringify(state)),start+600_000);
  const a=T.active(read);
  assert.deepEqual(a,oldActive);
  assert.equal(T.remaining(a,start+600_000),0);
  assert.ok(T.expire(a,start+600_000));
  assert.equal(a.phase,'rest');
  assert.ok(T.next(a,start+600_000));
  assert.ok(T.work(a,start+600_000));
  assert.ok(T.mark(a,{value:27},start+630_000));
  assert.ok(T.finish(read,true,start+630_000));
  assert.equal(read.v2.active,null);
  assert.equal(read.v2.records.at(-1).id,oldActive.id);
  assert.equal(read.v2.records.at(-1).logs[1].actualSeconds,27);
  assert.deepEqual(read.v2.records[0],v3.v2.records[0]);
});

const gearCases = [
  {}, {gear:{body:true,dumbbell:true},weights:[5]}, {gear:{body:true,dumbbell:true},weights:[5,7]},
  {gear:{body:true,dumbbell:true,mat:true},weights:[5,5],level:2},
  {gear:{body:true,band:true},bandType:'tube',level:2},
  {gear:{body:true,band:true},bandType:'flat',level:2},
  {gear:{body:true,gripper:true},gripReady:false,level:2},
  {gear:{body:true,gripper:true,wall:true},gripReady:true,level:2},
  {gear:{body:true,support:true,wall:true,band:true,mat:true,bar:true,parallettes:true,dumbbell:true,gripper:true},gripReady:true,level:2},
  {floor:false,steps:false,reach:false}, {avoid:['wrist','shoulder','knee','back','balance']}, {gear:{body:false}},
];
test('all programs, levels, days, equipment combinations and time limits produce valid plans', () => {
  let count = 0;
  for (const [program,{days}] of Object.entries(T.programs)) {
    for (const intensity of Object.keys(T.levels)) for (const gear of gearCases) for (const minutes of [10,20,30,45,60,90,130]) {
      const s=T.migrate(null,start);
      Object.assign(s.v4.profile,{...gear,program,intensity,minutes});
      const p=T.profile(s);
      for (let day=0;day<days.length;day++) {
        const plan=T.build(s,start);
        assert.equal(plan.day,day);
        assert.ok(T.estimate(plan.steps)>=0);
        assert.deepEqual(plan.steps,T.build({...s,v4:{...s.v4,profile:{...s.v4.profile,minutes:minutes===10?130:10}}},start).steps);
        if (!plan.steps.length) assert.ok(plan.warnings.length);
        if (plan.kind === 'strength' && plan.steps.length) {
          const parts=T.breakdown(plan.steps);
          assert.ok(parts.work > 0);
          assert.equal(T.start(s,start).kind,'strength');
          s.v4.active=null;
        }
        for (const step of plan.steps) {
          const x=C.items[step.id];
          assert.ok(T.available(x,p,start));
          assert.ok(Number.isInteger(step.target) && step.target>0);
          if (step.poseVerified) assert.ok(TrainingPoses.count(x.pose)>=2,step.id+' needs two distinct frames');
          else assert.ok(x.setup && x.steps.some(Boolean),step.id+' needs text technique');
          if (x.family==='box') assert.ok(x.gear.every(g=>g==='body'));
          if (step.seconds && step.sides) assert.equal(step.seconds,step.target*2);
        }
        s.v4.records.push({program,finished:true,logs:[]});
        count++;
      }
    }
  }
  assert.equal(count,Object.values(T.programs).reduce((n,p)=>n+p.days.length,0)*Object.keys(T.levels).length*gearCases.length*7);
});

test('Hybrid covers four strength days, boxing, gym, core and recovery with a body-weight profile', () => {
  const s=T.migrate(null,start), cycle=[];
  for (let day=0;day<7;day++) {
    cycle.push(T.build(s,start));
    s.v4.records.push({program:'hybrid',finished:true,logs:[]});
  }
  const has = (plan,f) => plan.steps.some(x=>f(C.items[x.id]));
  assert.ok(cycle.filter(p=>p.kind==='strength' && p.steps.filter(x=>x.block==='work').length>=5).length>=4);
  assert.equal(cycle.filter(p=>has(p,x=>x.family==='box')).length,2);
  assert.ok(cycle.some(p=>has(p,x=>x.family==='support')));
  assert.ok(cycle.some(p=>has(p,x=>x.family==='core')));
  assert.ok(cycle[6].steps.some(x=>x.group==='Восстановление'));
  s.v4.profile.program='boxing';
  assert.equal(T.build(s,start).day,0);
  s.v4.profile.program='hybrid';
  assert.equal(T.build(s,start).cycle,2);
  s.v4.profile.readiness='recovery';
  assert.equal(T.build(s,start).kind,'recovery');
  assert.equal(T.build(s,start).counts,false);
});

test('45 kg gripper is opt-in, only used for grip and gets a 48-hour recovery window', () => {
  const s=T.migrate(null,start);
  s.v4.profile.level=2;
  s.v4.profile.gear.gripper=true;
  s.v4.records=[0,1,2].map(()=>({program:'hybrid',finished:true,logs:[]}));
  const build=now=>T.build(s,now).steps;
  assert.ok(!build(start).some(x=>x.id==='grip-close'));
  s.v4.profile.gripReady=true;
  const steps=build(start), grips=steps.filter(x=>x.id==='grip-close');
  assert.equal(grips.length,1);
  assert.equal(grips[0].kg,45);
  assert.equal(grips[0].target,4);
  assert.ok(!steps.some(x=>x.id==='band-row'));
  s.v4.records[0].logs=[{id:'grip-close',at:new Date(start).toISOString(),skipped:false}];
  assert.ok(!build(start+24*3600000).some(x=>x.id==='grip-close'));
  assert.ok(build(start+48*3600000).some(x=>x.id==='grip-close'));
});

test('rest uses deadlines within and between exercises, pauses, extends, and requires a tap', () => {
  const a={cursor:0,phase:'prep',steps:[
    {id:'squat',target:8,rest:60},{id:'squat',target:8,rest:60},{id:'calf',target:10,rest:60}],logs:[]};
  assert.ok(T.work(a,start));
  assert.ok(!T.mark(a,{value:0},start));
  assert.ok(T.mark(a,{value:8},start));
  assert.equal(a.deadline,start+60000);
  assert.equal(T.next(a,start),false);
  assert.ok(T.toggleTimer(a,start+19000));
  assert.equal(T.remaining(a,start+180_000),41);
  assert.ok(T.extend(a,15,start+180_000));
  assert.equal(T.remaining(a,start+180_000),56);
  assert.ok(T.extend(a,30,start+180_000));
  assert.equal(T.remaining(a,start+180_000),86);
  assert.ok(T.expire(a,start+20*60_000));
  assert.equal(T.remaining(a,start+20*60_000),0);
  assert.equal(a.phase,'rest');
  assert.ok(T.next(a,start+20*60_000));
  assert.equal(a.cursor,1);
  assert.ok(T.work(a,start+1200000));
  assert.ok(T.mark(a,{value:7},start+1200000));
  assert.equal(a.phase,'rest');
  assert.ok(T.next(a,start+1200000,true));
  assert.equal(a.steps[a.cursor].id,'calf');
});

test('finish across midnight and repeat twice on the same date without collision', () => {
  const state = T.migrate(null,start);
  const end = start+12*60000;
  const repeat = [start,end,end+60000].map(now => {
    const a=T.start(state,now);
    assert.ok(T.work(a,now));
    a.cursor=a.steps.findIndex(x=>['work','skill','stretch','recovery'].includes(x.block));
    const step=a.steps[a.cursor];
    assert.ok(T.mark(a,{value:step.target,technique:true,effort:'Легко'},now));
    while (a.phase!=='summary') assert.ok(T.next(a,now,true));
    assert.ok(T.finish(state,true,now===start ? end : now+30_000));
    return a;
  });
  assert.equal(new Set(repeat.map(x=>x.id)).size,3);
  assert.notEqual(repeat[0].date,repeat[1].date);
  assert.equal(repeat[1].date,repeat[2].date);
  assert.equal(T.position(state,'hybrid').day,3);
  assert.deepEqual(T.migrate(JSON.parse(JSON.stringify(state))),JSON.parse(JSON.stringify(state)));
  assert.equal(T.start(state,start-86400000).date,T.dateKey(new Date(start-86400000)));
});

test('prescription progresses from good logged technique and offers eligible replacements', () => {
  const s=T.migrate(null,start);
  const first=T.build(s,start).steps.find(x=>x.id==='knee-push');
  s.v4.records.push({program:'boxing',finished:true,logs:[{id:first.id,rep:first.target,kg:null,technique:true,effort:'Легко',target:first.target}]});
  let a=T.start(s,start);
  const i=a.steps.findIndex(x=>x.id===first.id);
  assert.equal(a.steps[i].target,first.target+1);
  a.cursor=i;
  s.v4.profile.gear.wall=true;
  const replacement=T.alternatives(s,a,start).find(x=>x.id==='wall-push');
  assert.ok(replacement);
  assert.equal(replacement.steps[i].id,'wall-push');
  assert.deepEqual(replacement.steps.slice(0,i),a.steps.slice(0,i));
  assert.equal(a.steps[i].id,first.id);
  assert.deepEqual(T.start(s,start+1000).steps,a.steps);
});

test('catalog IDs, gear, references and all app assets resolve locally', () => {
  const entries=Object.values(C.items);
  assert.ok(entries.length>=90 && entries.length<=150,entries.length);
  assert.equal(new Set(entries.map(x=>x.name)).size,entries.length);
  for (const x of entries) {
    assert.equal(C.items[x.id],x);
    assert.ok(x.steps.length>0 && x.setup && x.error && x.breathing,x.id);
    assert.ok(x.gear.every(g=>C.equip[g]),x.id);
    for (const id of [x.easier,x.harder].filter(Boolean)) assert.ok(C.items[id],x.id+' → '+id);
    assert.ok(!x.source || new URL(C.links[x.source][1]).protocol==='https:');
  }
  const root=resolve(__dirname,'..');
  const manifest=JSON.parse(readFileSync(resolve(root,'manifest.webmanifest')));
  assert.deepEqual([manifest.id,manifest.scope,manifest.start_url],['./','./','./']);
  assert.deepEqual(manifest.icons.map(x=>x.src),['icon-192.png','icon-512.png']);
  const html=readFileSync(resolve(root,'index.html'),'utf8');
  for (const [,file] of html.matchAll(/(?:src|href)="\.\/(.*?)"/g)) {
    if (!file.endsWith('.png')) assert.ok(existsSync(resolve(root,file)),file);
  }
});

test('procedural model renders distinct frames offline with an SVG fallback', () => {
  const poses=new Set(Object.values(C.items).map(x=>x.pose).filter(Boolean));
  for (const id of poses) {
    const render = (frame,view=0,mirror=false) => {
      let svg;
      const canvas={width:640,height:390,getContext:()=>null,insertAdjacentHTML:(_,html)=>{svg=html;}};
      assert.equal(TrainingPoses.render(canvas,id,frame,view,mirror),true);
      assert.ok(canvas.hidden);
      assert.ok((svg.match(/<polygon /g) || []).length>100,id);
      assert.ok(!/NaN|Infinity/.test(svg),id);
      return svg;
    };
    const first=render(0);
    assert.notEqual(render(1),first,id+' movement');
    assert.notEqual(render(1,2,true),render(1),id+' camera and mirror');
  }
});

test('worker installation tolerates missing PNGs, waits for activation, isolates cache and serves offline', async () => {
  const listeners={}, content=new Map(), deleted=[];
  let activated=0, claimed=0, online=true;
  class Request { constructor(href,options) { this.url=String(href); this.method='GET'; this.mode=options?.mode; } }
  const cache={
    addAll:async reqs => { for (const r of reqs) content.set(r.url,{cached:r.url}); },
    add:async () => { throw Error('Optional PNG missing'); },
    match:async url => content.get(url),
  };
  const context={
    self:{registration:{scope:'https://example.test/training/'},addEventListener:(type,handler)=>listeners[type]=handler,
      skipWaiting:async()=>activated++, clients:{claim:async()=>claimed++}},
    caches:{open:async()=>cache,match:async()=>null,keys:async()=>['training-60-65-v3-0-2','other'],
      delete:async key=>deleted.push(key)},
    URL,Request,fetch:async()=>{if (!online) throw Error('Offline');},
  };
  vm.runInNewContext(readFileSync(resolve(__dirname,'../sw.js'),'utf8'),context);
  async function trigger(event,data={}) {
    let result;
    listeners[event]({...data,waitUntil:p=>result=p,respondWith:p=>result=p});
    return result;
  }
  await trigger('install');
  assert.equal(activated,0);
  assert.equal(content.size,8);
  await trigger('message',{data:{type:'ACTIVATE'}});
  assert.equal(activated,1);
  await trigger('activate');
  assert.equal(claimed,1);
  assert.deepEqual(deleted,['training-60-65-v3-0-2']);
  online=false;
  assert.equal((await trigger('fetch',{request:new Request('https://example.test/training/',{mode:'navigate'})})).cached,
    'https://example.test/training/index.html');
  assert.equal((await trigger('fetch',{request:new Request('https://example.test/training/app.js')})).cached,
    'https://example.test/training/app.js');
  assert.equal(await trigger('fetch',{request:new Request('https://example.test/unrelated/')}),undefined);
});

test('weighted Hybrid Hard adapts volume to readiness and time is not a cap',()=>{
  const s=T.migrate(null,start),p=s.v4.profile;Object.assign(p,{intensity:'hard',level:2,bandType:'loop',gear:{body:true,dumbbell:true,band:true,mat:true}});
  for(const day of [0,1,3,4]){p.readiness='ready';const ready=T.build(s,start,day);p.readiness='tired';const tired=T.build(s,start,day);assert.ok(tired.steps.filter(x=>x.block==='work').length<=ready.steps.filter(x=>x.block==='work').length);assert.ok(ready.steps.filter(x=>x.block==='work').length>=6);assert.ok(tired.steps.filter(x=>x.block==='work').every(x=>x.rest>=90));p.minutes=130;assert.deepEqual(T.build(s,start,day).steps,tired.steps);}
});
test('calibration, substitutions and expired bilateral timer preserve prior logs', () => {
  const s=T.migrate(null,start), p=s.v4.profile;
  Object.assign(p,{intensity:'hard',pushupCapacity:4});
  let plan=T.build(s,start);
  assert.equal(plan.steps.find(x=>x.id==='pause-push').target,2);
  p.pushupCapacity=2;
  plan=T.build(s,start);
  assert.ok(!plan.steps.some(x=>x.id==='pause-push'||x.id==='close-push'));
  p.pushupCapacity=4;
  const a=T.start(s,start);
  a.cursor=a.steps.findIndex(x=>x.block==='work');
  assert.ok(T.alternatives(s,a,start).some(x=>x.id==='knee-push'));
  T.work(a,start);
  T.mark(a,{value:0,reason:'Тяжело'},start);
  T.next(a,start,true);
  T.work(a,start);
  const replacement=T.alternatives(s,a,start).find(x=>x.id==='knee-push');
  assert.equal(replacement.steps[a.cursor-1].id,'pause-push');
  assert.ok(replacement.steps.slice(a.cursor).filter(x=>x.slot==='push').every(x=>x.id==='knee-push'));
  a.steps=replacement.steps;
  T.prep(a);
  assert.equal(a.logs[0].rep,0);
  assert.equal(a.logs[0].reason,'Тяжело');
  const side={phase:'prep',cursor:0,steps:[{target:15,seconds:30,sides:true}]};
  assert.ok(T.work(side,start));
  assert.equal(T.remaining(side,start+16000),14);
  assert.ok(T.expire(side,start+31000));
  assert.ok(T.resetWork(side));
  assert.equal(side.phase,'prep');
  assert.ok(T.work(side,start+40000));
  assert.equal(T.remaining(side,start+40000),30);
});

test('4.2 repeat preserves cycle',()=>{const s=T.migrate(null,start);s.v4.records=Array.from({length:4},(_,i)=>({program:'hybrid',finished:true,day:i,date:T.dateKey(new Date(start)),logs:[]}));const old=JSON.stringify(s.v4.records);const a=T.start(s,start,3);assert.equal(a.day,3);assert.equal(a.counts,false);a.cursor=a.steps.findIndex(x=>x.block==='work');T.work(a,start);T.mark(a,{value:a.steps[a.cursor].target},start);while(a.phase!=='summary')T.next(a,start,true);assert.ok(T.finish(s,true,start));assert.equal(T.position(s,'hybrid').day,4);assert.equal(JSON.stringify(s.v4.records.slice(0,4)),old);});

 test('4.3 progresses without weight entries, holds tired and responds to failures',()=>{const s=T.migrate(null,start),p=s.v4.profile;Object.assign(p,{intensity:'hard',gear:{...p.gear,dumbbell:true},weights:[5,5]});const init=T.build(s,start,0).steps.find(x=>x.block==='work');for(let w=0;w<5;w++){const at=start+w*7*86400000;const plan=T.build(s,at,0);s.v4.records.push({...plan,finished:true,date:T.dateKey(new Date(at)),finishedAt:new Date(at).toISOString(),logs:plan.steps.map(x=>({id:x.id,kg:x.kg,rep:x.seconds?null:x.target,actualSeconds:x.seconds?x.target:null,target:x.target,technique:true,effort:'В самый раз'}))});}const at=start+35*86400000;const next=T.build(s,at,0).steps.find(x=>x.id===init.id);assert.ok(next.target>init.target);assert.equal(s.weight.length,0);const before=T.build(s,at,0).steps;s.weight.push({date:T.dateKey(new Date(at)),kg:120});assert.deepEqual(T.build(s,at,0).steps,before);p.readiness='tired';assert.ok(!T.build(s,at,0).steps.some(x=>x.advance));});

test('4.3 warm-up is never a strength exposure',()=>{const rec={finished:true,intensity:'hard',date:T.dateKey(new Date(start)),finishedAt:new Date(start).toISOString(),steps:[{id:'squat',block:'warm',kg:null},{id:'squat',block:'work',kg:null}],logs:[{cursor:0,id:'squat',kg:null,rep:9,target:9,technique:true,effort:'Легко'},{cursor:1,id:'squat',kg:null,rep:12,target:12,technique:true,effort:'В самый раз'}]};const h=T.exerciseHistory([rec],C.items.squat,null,'hard',start);assert.equal(h.length,1);assert.equal(h[0].target,12);assert.equal(h[0].count,1);rec.steps.pop();rec.logs.pop();assert.equal(T.exerciseHistory([rec],C.items.squat,null,'hard',start).length,0);});

test('4.4 skill progression and split measurements',()=>{const s=T.migrate(null,start);assert.ok(T.saveSplit(s,'frontLeft',25,T.dateKey(new Date(start))));assert.equal(T.splitMeasurements(T.migrate(s))[0].cm,25);assert.equal(T.saveSplit(s,'middle',-1,T.dateKey(new Date(start))),false);const rec=(day)=>({finished:true,date:T.dateKey(new Date(start+day*86400000)),finishedAt:new Date(start+day*86400000).toISOString(),logs:[{id:'jab',block:'skill',actualSeconds:90,target:90,technique:true}]});assert.equal(T.skillDose([rec(0),rec(1)],'jab','skill',90,180,start+2*86400000).target,105);});

test('4.4 drills do not overwrite adaptive round duration',()=>{const rec=(d)=>({release:'4.4',finished:true,intensity:'hard',date:T.dateKey(new Date(start+d*86400000)),finishedAt:new Date(start+d*86400000).toISOString(),steps:[{block:'skill',id:'jab'},{block:'skill',id:'jab',skillTrack:true}],logs:[{cursor:0,id:'jab',actualSeconds:40,target:40,technique:true},{cursor:1,id:'jab',actualSeconds:90,target:90,technique:true}]});assert.equal(T.skillDose([rec(0),rec(1)],'jab','skill',90,180,start+2*86400000,true,'hard').target,105);});

test('4.5 analytics excludes warmups and skipped sets and compares like loads',()=>{const s=T.migrate(null,start),date=T.dateKey(new Date(start));s.v4.records=[{date,finished:true,steps:[{id:'push',block:'warm'},{id:'push',block:'work'},{id:'push',block:'work'}],logs:[{cursor:0,id:'push',rep:5,technique:true},{cursor:1,id:'push',rep:12,technique:true},{cursor:2,id:'push',rep:0,skipped:true}]}];const w=T.weekReport(s,start);assert.equal(w.workSets,1);assert.equal(w.muscles.chest,1);assert.equal(T.goalProgress(s,start).find(x=>x.id==='push').best,12);assert.ok(T.saveGoals(s,{push:40,plank:90,boxing:150,hollow:25,angle:15}));assert.equal(T.personalGoals(T.migrate(s)).push,40);});

test('4.5.1 comparable tempo and actual log date',()=>{const s=T.migrate(null,start),date=T.dateKey(new Date(start));s.v4.records=[{date,finished:true,steps:[{id:'push',block:'work',tempo:'slow'},{id:'push',block:'work',tempo:'fast'}],logs:[{cursor:0,id:'push',rep:25,technique:true,at:new Date(start-1000).toISOString()},{cursor:1,id:'push',rep:10,technique:true,at:new Date(start).toISOString()}]}];const v=T.exerciseTrend(s,'push',start);assert.equal(v.tempo,'fast');assert.equal(v.points[0].value,10);});

test('4.6 priority allocation, disabled goals, automatic rest and calibration',()=>{const s=T.migrate(null,start),p=s.v4.profile;Object.assign(p,{intensity:'hard',level:2,gear:{...p.gear,dumbbell:true,band:true,mat:true},bandType:'loop'});const plans=()=>T.daysFor(T.profile(s)).map((_,d)=>T.build(s,start,d));const abs=()=>plans().flatMap(x=>x.steps).filter(x=>x.block==='work'&&C.items[x.id].family==='core').length;p.priorities={mass:1,abs:1,boxing:1,gym:1,neck:0};assert.equal(abs(),10);p.priorities.abs=2;assert.equal(abs(),14);p.priorities.boxing=0;assert.ok(!plans().some(p=>p.steps.some(x=>C.items[x.id].family==='box')));const before=T.build(s,start).steps;s.settings.rest=180;assert.deepEqual(T.build(s,start).steps,before);s.v4.records=[{date:T.dateKey(new Date(start)),program:'hybrid',finished:true,logs:[]}];const a=T.start(s,start),i=a.steps.findIndex(x=>x.calibration);assert.ok(i>=0);a.cursor=i;T.work(a,start);assert.ok(T.mark(a,{value:20,technique:true,kg:a.steps[i].kg},start));assert.equal(a.steps[i+1].target,18);assert.ok(a.logs.at(-1).calibration);});

test('4.7 legacy bodyweight evidence is read without rewriting history',()=>{const s=T.migrate(null,start),date=T.dateKey(new Date(start-86400000));s.v2={active:null,records:[{date,finished:true,steps:[{name:'Отжимания',group:'Основная часть'}],logs:[{cursor:0,name:'Отжимания',rep:'15',kg:'',skipped:false}]}]};const before=JSON.stringify(s.v2);assert.equal(T.legacyBaseline(T.records(s),C.items.push,null,start).n,15);assert.equal(T.legacyBaseline(T.records(s),C.items['floor-press'],5,start),null);assert.equal(JSON.stringify(s.v2),before);});

const DAY=86400000;
const iso=at=>new Date(at).toISOString();
function syntheticWorkout(s,at,day,effort='В самый раз') {
  const a=T.start(s,at,day);
  assert.ok(a?.steps.length);
  while(a.phase!=='summary'){
    const x=a.steps[a.cursor];
    if(x.calibration){assert.ok(T.mark(a,{skipped:true},at));continue;}
    assert.ok(T.work(a,at));
    assert.ok(T.mark(a,{value:x.target,kg:x.kg,technique:true,effort},at));
    if(a.phase==='rest')assert.ok(T.next(a,a.deadline));
  }
  assert.ok(T.finish(s,true,at));
  return a;
}

test('5.0 date-scoped travel and time protect profile, warmup, planned rest and active steps',()=>{
  const now=start+DAY/2,s=T.migrate(null,now);
  Object.assign(s.v4.profile,{gear:{body:true,dumbbell:true,mat:true,bar:true,parallettes:true},weights:[5,5],pullupReady:true,level:2});
  const profile=JSON.stringify(s.v4.profile),home=T.build(s,now);
  assert.ok(home.steps.some(x=>x.kg===5));
  assert.ok(T.saveContext(s,{location:'hotel',minutes:10,noSteps:true,quiet:true},now));
  const travel=T.build(s,now);
  assert.ok(travel.steps.some(x=>x.block==='warm'));
  assert.ok(travel.steps.some(x=>x.block==='work'));
  assert.ok(travel.steps.every(x=>x.kg==null&&C.items[x.id].gear.every(g=>g==='body')));
  assert.ok(T.estimate(travel.steps)<=600&&T.estimate(home.steps)>600);
  travel.steps.slice(0,-1).forEach((x,i)=>assert.equal(T.restAfter(travel.steps,i),x.rest));
  const a=T.start(s,now),frozen=JSON.parse(JSON.stringify(a));
  assert.deepEqual(T.active(T.migrate(JSON.parse(JSON.stringify(s)),now+DAY)),frozen);
  assert.equal(T.dailyContext(s,now+DAY),null);
  assert.deepEqual(T.build(s,now+DAY).steps,home.steps);
  assert.equal(JSON.stringify(s.v4.profile),profile);
  assert.ok(T.saveContext(s,{location:'temporary',equipment:['dumbbell'],weights:[7]},now+DAY));
  const local=T.build(s,now+DAY);
  assert.ok(local.steps.some(x=>x.kg===7));
  assert.ok(local.steps.every(x=>x.quantity!==2));
  assert.deepEqual(T.start(s,now+DAY),frozen);
});

test('5.0 poor food and symptoms dial back or rest, with an explicit unchanged cycle',()=>{
  const s=T.migrate(null,start);
  s.v4.profile.intensity='hard';
  const baseline=T.build(s,start);
  T.saveContext(s,{food:'little',lowWater:true,soreness:['chest']},start);
  const reduced=T.build(s,start);
  assert.equal(reduced.intensity,'easy');
  assert.ok(reduced.steps.filter(x=>x.block==='work').length<baseline.steps.filter(x=>x.block==='work').length);
  assert.ok(reduced.steps.filter(x=>x.block==='work'&&x.reserve).every(x=>x.reserve==='4+'));
  assert.ok(!reduced.steps.some(x=>x.calibration));
  for(const flags of [{food:'none'},{dizzy:true},{ill:true},{pain:true}]){
    T.saveContext(s,flags,start);
    const rest=T.build(s,start);
    assert.equal(rest.kind,'recovery');assert.equal(rest.counts,false);
    assert.equal(T.start(s,start),null);
    assert.equal(T.position(s,'hybrid').day,0);
  }
  T.saveContext(s,null,start);
  assert.deepEqual(T.build(s,start).steps,baseline.steps);
});

test('5.0 rejects future/mismatched evidence and preserves earlier failures on repeated days',()=>{
  const now=start+DAY/2,s=T.migrate(null,now),x=C.items['knee-push'];
  const log=(at,extra={})=>({id:x.id,block:'work',at:iso(at),rep:10,target:10,kg:null,technique:true,...extra});
  const record=(at,logs,extra={})=>({program:'hybrid',release:'5.0',intensity:'medium',date:T.dateKey(new Date(at)),finishedAt:iso(at),finished:true,logs,...extra});
  s.v4.records=[
    record(now-DAY,[log(now-DAY)]),
    record(now-3000,[log(now-3000,{reason:'Тяжело',rep:4})],{finished:false}),
    record(now-2000,[log(now-2000,{effort:'Легко'})]),
    record(now-1000,[log(now+5000,{rep:25,target:25})]),
    record(now+DAY,[log(now+DAY,{rep:25,target:25})]),
    record(now-1000,[log(now-1000,{tempo:'другой темп',rep:25,target:25})]),
  ];
  const h=T.exerciseHistory(T.records(s),x,null,'medium',now,T.profile(s));
  assert.equal(h.length,2);
  assert.equal(h[0].failed,true);
  assert.equal(h[1].easy,false);
  assert.equal(T.adaptiveDose(x,T.profile(s),T.records(s),null,8,now).target,4);
  assert.equal(T.position(s,'hybrid',now).day,4);
  assert.equal(T.position(s,'hybrid').day,5);
  const empty=record(now,[log(now,{rep:null,target:null,reason:'Боль',skipped:true})],{finished:false});
  assert.equal(T.exerciseHistory([empty],x,null,'medium',now)[0].failed,true);
});

test('5.0 in-session failure adds rest and pain bypasses the held variant without rewriting logged steps',()=>{
  const s=T.migrate(null,start),a=T.start(s,start);
  const i=a.steps.findIndex(x=>x.block==='work');
  a.cursor=i;const first=JSON.parse(JSON.stringify(a.steps[i]));
  assert.ok(T.work(a,start));assert.ok(T.mark(a,{value:Math.max(1,first.target-2),effort:'Тяжело',technique:true},start));
  assert.equal(a.restSeconds,first.rest+30);
  assert.ok(a.steps[i+1].target<first.target);
  assert.deepEqual(a.steps[i],first);
  assert.ok(T.next(a,a.deadline));assert.ok(T.work(a,start+600000));
  assert.ok(T.mark(a,{skipped:true,reason:'Боль'},start+600000));
  if(a.phase==='rest')assert.ok(T.next(a,a.deadline));
  assert.notEqual(a.steps[a.cursor]?.id,first.id);
  assert.ok(T.finish(s,false,start+700000));
  assert.ok(T.blockedPain(s,start+800000).includes(first.id));
  assert.ok(!T.build(s,start+800000).steps.some(x=>x.id===first.id));
  assert.ok(T.clearedPain(s,first.id,start+800000));
  assert.ok(!T.blockedPain(s,start+800001).includes(first.id));
});

test('5.0 12 weeks of comparable work across levels, a plateau, mode switches and 2/7/21-day pauses',()=>{
  for(const level of [1,2]){
    const s=T.migrate(null,start),now=start+DAY/2,p=s.v4.profile;
    Object.assign(p,{program:'strength',level,checkups:false,gear:{body:true,dumbbell:level===2},weights:[5,5]});
    const initial=T.build(s,now,0).steps.find(x=>x.slot==='push');
    let best=initial.target;
    for(let w=0;w<12;w++){
      const a=syntheticWorkout(s,now+w*7*DAY,0,w>=8?'Тяжело':'В самый раз');
      const first=a.steps.find(x=>x.slot==='push');
      assert.ok(first.target<=25&&first.target>0);
      if(w<8&&first.id===initial.id)best=Math.max(best,first.target);
      assert.equal(a.steps.filter(x=>x.slot==='push').length,3);
    }
    assert.ok(best>initial.target);
    const last=now+77*DAY;
    const push=(at)=>T.build(s,at,0).steps.find(x=>x.slot==='push');
    const within=push(last+2*DAY);
    assert.equal(push(last+7*DAY).target,within.target);
    assert.ok(push(last+21*DAY).target<=within.target);
    p.intensity='easy';const easier=push(last+7*DAY);
    assert.ok(easier.sets<within.sets);
    if(easier.id===within.id&&easier.kg===within.kg)assert.ok(easier.target<=within.target);
    p.program='hybrid';p.gear={body:true};const alternate=push(last+7*DAY);
    assert.equal(alternate.kg,null);
    assert.equal(s.weight.length,0);
    assert.doesNotThrow(()=>T.migrate(JSON.parse(JSON.stringify(s))));
  }
});

test('5.0 completes 12 full Hybrid cycles for home novice and experienced equipment profiles',()=>{
  const now=start+DAY/2;
  for(const level of [1,2]){
    const s=T.migrate(null,now);
    Object.assign(s.v4.profile,{level,checkups:false,gear:{body:true,dumbbell:level===2,mat:true},weights:[5,5]});
    for(let i=0;i<84;i++){
      const a=syntheticWorkout(s,now+i*DAY,i%7);
      assert.equal(a.cycle,Math.floor(i/7)+1);
      assert.equal(a.counts,true);
      assert.ok(a.steps.every(x=>Number.isInteger(x.target)&&x.target>0));
    }
    assert.deepEqual(T.position(s,'hybrid'),{day:0,cycle:13});
    assert.equal(s.v4.records.length,84);
    assert.deepEqual(T.migrate(JSON.parse(JSON.stringify(s))),JSON.parse(JSON.stringify(s)));
  }
});

test('5.0 matched band type, kilograms, side and tempo govern evidence; a new load needs two dates',()=>{
  const now=start+DAY/2,s=T.migrate(null,now),db=C.items['floor-press'],band=C.items['band-row'];
  Object.assign(s.v4.profile,{program:'strength',checkups:false,gear:{body:true,dumbbell:true,band:true},bandType:'loop',bandKg:10,weights:[5,5,6,6]});
  const put=(x,day,kg,extra={})=>{
    const at=now-day*DAY;
    s.v4.records.push({release:'5.0',date:T.dateKey(new Date(at)),finishedAt:iso(at),finished:true,intensity:'medium',program:'boxing',logs:[
      {id:x.id,kg,rep:13,target:13,block:'work',technique:true,effort:'Легко',at:iso(at),...extra},
    ]});
  };
  put(db,7,5);put(db,7,5);
  const press=()=>T.build(s,now).steps.find(x=>x.slot==='push');
  assert.equal(press().kg,5);
  put(db,14,5);
  assert.equal(press().kg,6);
  put(band,10,10,{bandType:'tube'});
  put(band,11,10,{bandType:'loop',side:'левая'});
  put(band,12,10,{bandType:'loop'});
  const matching=T.exerciseHistory(T.records(s),band,10,'medium',now,T.profile(s));
  assert.equal(matching.length,1);
  assert.equal(matching[0].stamp,now-12*DAY);
});

test('5.0 compressed cycle reduces directly trained groups and separates weekly secondary work',()=>{
  const s=T.migrate(null,start),now=start+DAY/2;
  s.v4.profile.checkups=false;
  const a=syntheticWorkout(s,now,0,'Тяжело');
  const next=T.build(s,now+DAY,0);
  assert.equal(next.counts,false);
  const reduced=next.steps.filter(x=>x.slot==='push');
  assert.equal(reduced.length,1);
  assert.equal(reduced[0].reserve,'4+');
  assert.ok(reduced[0].target<a.steps.find(x=>x.slot==='push').target);
  const report=T.weekReport(s,now+DAY);
  assert.equal(Object.values(report.muscles).reduce((a,b)=>a+b,0),report.workSets);
  assert.ok(report.secondary.triceps>0);
});

test('5.0 full Hybrid priorities and constrained geometry keep disabled sports disabled',()=>{
  const s=T.migrate(null,start);
  s.v4.profile.checkups=false;
  const keys=['mass','abs','boxing','gym','neck'];
  for(const gear of [{body:true},{body:true,dumbbell:true,mat:true,band:true}]){
    Object.assign(s.v4.profile,{gear,bandType:'loop'});
    for(let n=1;n<243;n++){
      s.v4.profile.priorities=Object.fromEntries(keys.map((k,i)=>[k,Math.floor(n/3**i)%3]));
      const p=T.profile(s),plans=T.daysFor(p).map((_,d)=>T.build(s,start,d));
      const abs=plans.filter(x=>x.steps.some(y=>y.block==='work'&&C.items[y.id].family==='core'));
      assert.equal(abs.length,p.priorities.abs?3:0);
      assert.equal(plans.filter(x=>x.steps.some(y=>C.items[y.id].family==='box')).length,[0,2,3][p.priorities.boxing]);
      assert.equal(plans.some(x=>x.steps.some(y=>C.items[y.id].family==='neck')),!!p.priorities.neck);
    }
  }
  s.v4.profile.program='boxing';
  T.saveContext(s,{location:'hotel',noFloor:true,noSteps:true,noReach:true},start);
  const plan=T.build(s,start);
  assert.ok(plan.steps.some(x=>x.id==='compact-guard'));
  assert.ok(plan.steps.every(x=>!['step','floor','reach'].includes(C.items[x.id].room)));
  assert.ok(T.saveGoals(s,{push:15,plank:40,boxing:30,hollow:10,angle:5}));
  assert.ok(T.build(s,start).steps.filter(x=>x.block==='skill').every(x=>x.target<=30));
});

test('5.0 measurements and trends stay optional and unknown imported load remains unknown',()=>{
  const s=T.migrate(null,start);
  assert.equal(T.massTrend(s,start),null);
  assert.ok(T.saveWellness(s,'variable',{kind:'waist',date:'2026-11-23',cm:74}));
  assert.deepEqual(T.wellness(T.migrate(s)).measurements,[{kind:'waist',date:'2026-11-23',cm:74}]);
  assert.ok(!T.saveWellness(s,'variable',{kind:'arm',date:'2026-11-23',cm:0}));
  s.weight=['02','03','09','10','16','17'].map((d,i)=>({date:'2026-11-'+d,kg:60+i/2}));
  assert.equal(T.massTrend(s,start).change,2);
  const at=start-DAY;
  s.v4.records.push({date:T.dateKey(new Date(at)),finished:true,logs:[{id:'floor-press',block:'work',rep:15,kg:'',technique:true,at:iso(at)}]});
  assert.equal(T.exerciseTrend(s,'floor-press',start).kg,null);
  assert.equal(T.exerciseTrend(s,'floor-press',start).quantity,null);
  assert.equal(T.exerciseHistory(T.records(s),C.items['floor-press'],5,'medium',start).length,0);
});
