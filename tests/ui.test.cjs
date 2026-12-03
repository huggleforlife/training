const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const root = resolve(__dirname,'..');
const key = 'quiet-training-v1';

function ui(initial={}) {
  const storage = new Map(Object.entries(initial));
  const handlers = new Map(), fields = {}, dispatched=[];
  let headline = '', now = Date.now(), tick;
  class TestDate extends Date { static now() { return now; } }
  const app = {
    get innerHTML() { return headline; },
    set innerHTML(html) { headline=html; },
    querySelectorAll:() => [],
    focus() {},
  };
  const nav = {}, status = {};
  const context = vm.createContext({
    navigator:{}, localStorage:{getItem:k=>storage.get(k) ?? null,setItem:(k,v)=>storage.set(k,v)},
    document:{querySelector:x=>({'#app':app,'#nav':nav,'#status':status,...fields}[x]),
      getElementById:()=>null, addEventListener:(event,fn)=>handlers.set(event,fn),
      createElement:()=>({click(){dispatched.push(this.download);}}), body:{classList:{toggle(){}}},
    },
    Date:TestDate, setInterval:fn=>{ tick=fn; return 1; }, setTimeout:()=>1, scrollTo(){}, addEventListener(){}, confirm:()=>true,
    Blob, URL:{createObjectURL:blob=>{dispatched.push(blob);return 'blob:test';},revokeObjectURL(){}},
    FormData:class {constructor(form){return form.fields;}},
  });
  context.window = context;
  for (const name of ['legacy','catalog','training','poses','app']) {
    vm.runInContext(readFileSync(resolve(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
  }
  return {
    app, nav, status, fields, storage, dispatched, context,
    click:(act,value='')=>handlers.get('click')({target:{closest:()=>({dataset:{act,value}})}}),
    input:(dataset,value)=>handlers.get('input')({target:{dataset,value}}),
    change:target=>handlers.get('change')({target:{dataset:{},hasAttribute:()=>false,...target}}),
    submit:(name,fields)=>handlers.get('submit')({target:{dataset:{form:name},fields},preventDefault(){}}),
    saved:()=>JSON.parse(storage.get(key)),
    elapse:ms=>{ now+=ms; tick(); },
  };
}

const v1 = {
  start:'2026-11-23',weight:[{date:'2026-11-23',kg:64.5}],sessions:{},
  settings:{sound:false,rest:75,goal:68},extra:'preserve',
};

test('5.0 check-in preview, rest and optional wellness persist locally without mutating profile or active session',()=>{
  const x=ui({[key]:JSON.stringify(v1)});
  x.click('begin');
  const original=x.saved();
  x.click('tab','home');
  const form=new Map([['time-choice','10'],['location','hotel'],['food','little'],['noSteps','on']]);
  form.getAll=k=>k==='soreness'?['legs']:[];
  x.submit('context',form);
  let saved=x.saved();
  assert.equal(saved.v4.context.value.minutes,10);
  assert.equal(saved.v4.context.value.location,'hotel');
  assert.deepEqual(saved.v4.profile,original.v4.profile);
  assert.deepEqual(saved.v4.active,original.v4.active);
  x.click('choose-day','0');
  assert.match(x.app.innerHTML,/Сегодня: только собственный вес/);
  assert.match(x.app.innerHTML,/Мало еды/);
  form.set('dizzy','on');
  x.submit('context',form);
  x.click('rebuild-active');
  assert.deepEqual(x.saved().v4.active,original.v4.active);
  x.click('clear-context');
  assert.equal(x.saved().v4.context,undefined);
  x.click('tab','progress');
  x.submit('wellness',new Map([['food','variable'],['kind','waist'],['date','2026-11-23'],['cm','74']]));
  saved=x.saved();
  assert.equal(saved.v4.wellness.measurements[0].cm,74);
  const reload=ui({[key]:JSON.stringify(saved)});
  reload.click('tab','progress');
  assert.match(reload.app.innerHTML,/Талия · 74 см/);
  assert.deepEqual(reload.saved().weight,original.weight);
});

test('UI renders all tabs, filters the library, edits weight and saves a workout between loads', async () => {
  const x=ui({[key]:JSON.stringify(v1)});
  assert.match(x.app.innerHTML,/Hybrid/);
  assert.match(x.app.innerHTML,/Открыть тренировку/);
  assert.match(x.app.innerHTML,/Твоя неделя/);
  assert.doesNotMatch(x.app.innerHTML,/План занятия/);
  assert.equal(x.storage.get(key+':rollback'),JSON.stringify(v1));
  x.click('tab','profile');
  assert.match(x.app.innerHTML,/name="gripperKg"[^>]+value="45"/);
  assert.match(x.app.innerHTML,/name="gear-band" type="checkbox" >/);
  const settings=new Map(Object.entries({
    'gear-body':'on','gear-dumbbell':'on','gear-gripper':'on',weights:'5; 7,5',bandType:'loop',
    bandKg:'10',gripperKg:'45',additional:'',quiet:'on',floor:'on',steps:'on',reach:'on',minutes:'30',level:'1',
    rest:'75',goal:'68',
  }));
  settings.getAll=()=>[];
  x.submit('profile',settings);
  assert.deepEqual(x.saved().v4.profile.weights,[5,7.5]);
  assert.equal(x.saved().v4.profile.gear.gripper,true);
  assert.equal(x.saved().v4.profile.gripReady,false);
  x.click('tab','library');
  assert.match(x.app.innerHTML,/Найдено упражнений · 135/);
  x.fields['#library-items']={};
  x.input({filter:'q'},'кистевого эспандера');
  assert.match(x.fields['#library-items'].innerHTML,/Найдено упражнений · 1</);
  assert.match(x.fields['#library-items'].innerHTML,/Сжатие кистевого эспандера/);
  x.click('tab','progress');
  x.submit('weight',new Map([['date','2026-11-24'],['kg','65.4']]));
  assert.deepEqual(x.saved().weight,[...v1.weight,{date:'2026-11-24',kg:65.4}]);
  x.click('tab','home');
  x.click('begin');
  for (let i=0;i<3;i++) x.click('skip');
  assert.match(x.app.innerHTML,/Отжимания с колен/);
  assert.match(x.app.innerHTML,/canvas[^>]+data-pose="knee-push"/);
  x.click('work');
  const a = x.saved().v4.active;
  x.click('target');
  assert.equal(x.saved().v4.active.logs.at(-1).rep,a.steps[a.cursor].target);
  assert.match(x.app.innerHTML,/Восстанови дыхание/);
  assert.match(x.app.innerHTML,/id="next-set" disabled/);
  const originalDeadline=x.saved().v4.active.deadline;
  x.click('extend',15);
  assert.equal(x.saved().v4.active.deadline,originalDeadline+15000);
  x.click('tab','home');
  x.click('tab','profile');
  x.fields['#settings-preview']={};
  settings.set('program','boxing');
  await x.change({form:{dataset:{form:'profile'},fields:settings}});
  assert.match(x.fields['#settings-preview'].innerHTML,/Добавится/);
  assert.match(x.fields['#settings-preview'].innerHTML,/Уберётся/);
  assert.equal(x.saved().v4.profile.program,'hybrid');
  x.submit('profile',settings);
  assert.equal(x.saved().v4.profile.program,'boxing');
  assert.deepEqual(x.saved().v4.active.steps,a.steps);
  const reload=ui(Object.fromEntries(x.storage));
  assert.match(reload.app.innerHTML,/Продолжить тренировку/);
  reload.click('resume');
  assert.match(reload.app.innerHTML,/Восстанови дыхание/);
  reload.click('skip-rest');
  assert.equal(reload.saved().v4.active.cursor,a.cursor+1);
});

test('UI exports/imports, rolls back and preserves malformed source data until explicit restore', async () => {
  const x=ui({[key]:'invalid'});
  assert.match(x.status.innerHTML,/Дневник недоступен/);
  x.click('begin');
  assert.equal(x.storage.get(key),'invalid');
  x.click('tab','profile');
  x.click('export-original');
  assert.equal(await x.dispatched[0].text(),'invalid');
  await x.change({id:'import',files:[{text:async()=>JSON.stringify(v1)}]});
  assert.deepEqual(x.saved().weight,v1.weight);
  x.click('tab','profile');
  x.click('export');
  const exported = JSON.parse(await x.dispatched.at(-2).text());
  assert.deepEqual(exported,x.saved());
  await x.change({id:'import',files:[{text:async()=>JSON.stringify({...v1,weight:[]})}]});
  assert.deepEqual(x.saved().weight,[]);
  x.click('rollback');
  assert.deepEqual(x.saved().weight,v1.weight);
});

test('legacy guided workout is offered on load and remains recoverable', () => {
  const date='2026-11-23', s={...v1,v2:{records:[],active:{
    id:'preserved',date,day:0,cycle:1,mode:'medium',started:date+'T10:00:00Z',
    cursor:0,phase:'prep',deadline:null,steps:[{name:'Отжимания',target:8,seconds:0,set:1,total:1}],logs:[],
  }}};
  const x=ui({[key]:JSON.stringify(s)});
  assert.match(x.app.innerHTML,/Продолжить тренировку/);
  assert.deepEqual(x.saved().v2.active,s.v2.active);
  x.click('resume');
  assert.match(x.app.innerHTML,/Отжимания/);
  assert.deepEqual(x.saved().v2.active,s.v2.active);
});

test('4.1 timer expiry, restart, next technique and explicit work across rest', () => {
  const x=ui();
  x.click('tab','profile');
  x.click('recommend','all');
  assert.match(x.app.innerHTML,/Весь цикл: сейчас → после применения/);
  assert.match(x.app.innerHTML,/name="gear-dumbbell" type="checkbox" >/);
  assert.doesNotMatch(x.app.innerHTML,/name="minutes"/);
  assert.match(x.app.innerHTML,/Ориентировочное время/);
  assert.equal(x.storage.get(key),undefined);
  x.click('tab','home');
  x.click('begin');
  x.click('work');
  const original=x.saved().v4.active;
  x.elapse(240000);
  assert.equal(x.saved().v4.active.left,0);
  x.click('reset-work');
  assert.equal(x.saved().v4.active.phase,'prep');
  assert.equal(x.saved().v4.active.logs.length,0);
  x.click('work');
  assert.ok(x.saved().v4.active.deadline > original.deadline);
  x.elapse(240000);
  x.click('target');
  x.click('skip');
  x.click('skip');
  x.click('work');
  x.click('target');
  let a=x.saved().v4.active;
  assert.equal(a.phase,'rest');
  assert.match(x.app.innerHTML,/Далее[\s\S]*Как выполнять/);
  x.elapse(120000);
  assert.equal(x.saved().v4.active.phase,'prep');
  assert.equal(x.saved().v4.active.cursor,a.cursor+1);
  assert.equal(x.saved().v4.active.deadline,null);
});

test('4.3 compact home and optional effort shortcuts',()=>{const x=ui({[key]:JSON.stringify(v1)});assert.match(x.app.innerHTML,/cycle-disclosure/);assert.doesNotMatch(x.app.innerHTML,/План занятия/);x.click('choose-day',0);x.click('begin');for(let n=0;n<3;n++)x.click('skip');x.click('work');assert.match(x.app.innerHTML,/Было легко/);x.click('target','easy');assert.equal(x.saved().v4.active.logs.at(-1).effort,'Легко');});

test('4.5 progress shows weekly report and editable goals',()=>{const x=ui({[key]:JSON.stringify(v1)});x.click('tab','progress');assert.match(x.app.innerHTML,/Эта неделя/);assert.match(x.app.innerHTML,/Мои цели/);x.submit('goals',new Map(Object.entries({push:40,plank:90,boxing:150,hollow:25,angle:15})));assert.equal(x.saved().v4.goals.push,40);});

test('4.6 profile priorities and cycle preview',()=>{const x=ui({[key]:JSON.stringify(v1)});x.click('tab','profile');assert.match(x.app.innerHTML,/Приоритеты Hybrid/);assert.match(x.app.innerHTML,/Весь цикл/);assert.match(x.app.innerHTML,/name="checkups"/);assert.match(x.app.innerHTML,/name="pullupReady"/);assert.doesNotMatch(x.app.innerHTML,/name="rest"/);});

test('4.7 saving Hybrid priorities changes new plans and explicitly rebuilds an unstarted plan',()=>{
 const x=ui({[key]:JSON.stringify(v1)});
 const fields=new Map(Object.entries({'gear-body':'on','gear-dumbbell':'on','gear-mat':'on',weights:'5; 5',bandType:'loop',bandKg:'10',gripperKg:'45',program:'hybrid',intensity:'hard',readiness:'ready',level:'2',quiet:'on',floor:'on',steps:'on',reach:'on',cooldown:'on',goal:'65','priority-mass':'0','priority-abs':'2','priority-boxing':'0','priority-gym':'0','priority-neck':'0'}));
 fields.getAll=()=>[];
 x.click('tab','profile');x.submit('profile',fields);
 assert.equal(x.saved().v4.profile.priorities.mass,0);assert.equal(x.saved().v4.profile.priorities.abs,2);
 x.click('choose-day',0);x.click('begin');
 const active=x.saved().v4.active;assert.ok(active.steps.filter(y=>y.block==='work').every(y=>x.context.TrainingCatalog.items[y.id].family==='core'));
 x.click('tab','profile');fields.set('priority-mass','1');x.submit('profile',fields);
 assert.deepEqual(x.saved().v4.active,active);
 assert.match(x.app.innerHTML,/Пересобрать по текущему профилю/);
 x.click('rebuild-active');
 assert.ok(x.saved().v4.active.steps.some(y=>y.block==='work'&&x.context.TrainingCatalog.items[y.id].family==='push'));
});
