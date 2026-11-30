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
  let headline = '';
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
    setInterval:()=>1, setTimeout:()=>1, scrollTo(){}, addEventListener(){}, confirm:()=>true,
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
  };
}

const v1 = {
  start:'2026-11-23',weight:[{date:'2026-11-23',kg:64.5}],sessions:{},
  settings:{sound:false,rest:75,goal:68},extra:'preserve',
};

test('UI renders all tabs, filters the library, edits weight and saves a workout between loads', async () => {
  const x=ui({[key]:JSON.stringify(v1)});
  assert.match(x.app.innerHTML,/Hybrid/);
  assert.match(x.app.innerHTML,/Начать тренировку/);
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
  assert.match(x.app.innerHTML,/Найдено упражнений · 104/);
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
  assert.match(x.app.innerHTML,/Движение лопаток на четвереньках/);
  assert.match(x.app.innerHTML,/canvas[^>]+data-pose="scapular"/);
  x.click('work');
  const a = x.saved().v4.active;
  x.fields['#actual']={value:String(a.steps[a.cursor].target),reportValidity:()=>true};
  x.click('mark');
  assert.match(x.app.innerHTML,/Восстанови дыхание/);
  assert.match(x.app.innerHTML,/id="next-set" disabled/);
  const originalDeadline=x.saved().v4.active.deadline;
  x.click('extend',15);
  assert.equal(x.saved().v4.active.deadline,originalDeadline+15000);
  x.click('tab','home');
  await x.change({dataset:{setting:'program'},value:'boxing'});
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
