window.Training = (() => {
  const {items} = TrainingCatalog;
  const key = 'quiet-training-v1';
  const rollbackKey = key + ':rollback';
  const levels = {
    easy: {name:'Лёгкий', reserve:'3–4', delta:-2, seconds:-5},
    medium: {name:'Средний', reserve:'2–3', delta:0, seconds:0},
    hard: {name:'Жёсткий', reserve:'1–2', delta:2, seconds:5},
  };
  const programs = {
    hybrid: {name:'Hybrid', days:[
      ['Грудь, трицепсы, плечи и корпус', 'support', 'push', 'push-extra', 'core'],
      ['Ноги и ягодицы', 'balance', 'footwork', 'squat', 'split', 'hinge'],
      ['Бокс и стабильность', 'stance', 'straight', 'round', 'side-core'],
      ['Спина, бицепсы и хват', 'pull', 'upper-back', 'grip', 'shoulder'],
      ['Всё тело и гимнастический контроль', 'support', 'squat', 'push', 'pull', 'hinge'],
      ['Бокс и гибкость для шпагата', 'stance', 'footwork', 'defence', 'shoulder'],
      ['Восстановление', 'mobility', 'shoulder', 'ankle', 'breath'],
    ]},
    general:{name:'Общая физическая подготовка',days:[['Всё тело A','squat'],['Восстановление','mobility'],['Всё тело B','push'],['Восстановление','mobility'],['Всё тело C','pull'],['Восстановление','mobility'],['Восстановление','mobility']]},
    strength: {name:'Мышечная масса', days:[
      ['Грудь и плечи', 'push', 'push-extra', 'pull'],
      ['Ноги и ягодицы', 'squat', 'split', 'hinge', 'calf'],
      ['Спина, бицепсы и хват', 'pull', 'upper-back', 'grip'],
      ['Восстановление', 'mobility', 'ankle', 'breath'],
      ['Всё тело', 'squat', 'push', 'pull', 'hinge'],
    ]},
    boxing: {name:'Бокс', days:[
      ['Стойка и дистанция', 'stance', 'footwork', 'straight', 'round'],
      ['Передняя и задняя руки', 'stance', 'straight', 'rear', 'round'],
      ['Уход с линии', 'footwork', 'defence', 'straight', 'round'],
      ['Восстановление', 'mobility', 'shoulder', 'breath'],
    ]},
    gym: {name:'Гимнастика', days:[
      ['Гимнастическая опора', 'support', 'push', 'balance', 'core'],
      ['Контроль корпуса', 'balance', 'side-core', 'core', 'upper-back'],
      ['Опора и устойчивость', 'balance', 'support', 'split', 'hinge'],
      ['Восстановление', 'mobility', 'shoulder', 'breath'],
    ]},
    core: {name:'Пресс и мышцы корпуса', days:[
      ['Пресс: скручивания и косые мышцы', 'core', 'side-core', 'support'],
      ['Пресс: устойчивость и контроль таза', 'side-core', 'core', 'balance'],
      ['Разгрузка', 'mobility', 'shoulder', 'breath'],
    ]},
    mobility: {name:'Гибкость и восстановление', days:[
      ['Плечи, кисти и спина', 'shoulder', 'wrist', 'mobility', 'breath'],
      ['Подготовка к шпагату', 'balance', 'ankle', 'mobility', 'breath'],
      ['Мягкое восстановление', 'mobility', 'shoulder', 'ankle', 'breath'],
    ]},
  };
  const slots = {
    support:['bear','scapular'], balance:['balance','calf'],
    push:['push','floor-press','incline-push','wall-push','knee-push'],
    'push-extra':['pause-push','floor-press','incline-push','wall-push','knee-push'],
    'upper-back':['prone-w','band-row','db-row'],
    pull:['band-row','db-row','prone-w'], grip:['grip-close','finger-open'],
    squat:['db-squat','pause-squat','squat'], split:['split','reverse-lunge','squat'],
    hinge:['rdl','bridge','hinge'], calf:['calf'], core:['dead-bug','tuck','crunch'],
    'side-core':['side-plank','bird-dog','plank','dead-bug'],
    stance:['stance','shift'], footwork:['steps','shift'], straight:['jab','shift'],
    rear:['cross','shift'], round:['combo','shadow','jab','shift'], defence:['slip','shift'],
    mobility:['cat','standing-turn','side-bend'], ankle:['leg-stretch','calf'],
    shoulder:['shoulder-stretch','shoulder-roll'], wrist:['wrist-roll'], breath:['breathing'],
  };
  const defaultGear = Object.fromEntries(Object.keys(TrainingCatalog.equip).map(id => [id,id === 'body']));
  const defaults = {
    program:'hybrid', priorities:{mass:1,abs:2,boxing:1,gym:1,neck:0}, intensity:'medium', readiness:'ready', level:1, quiet:true, minutes:30,
    floor:true, steps:true, reach:true, avoid:[], gear:defaultGear, weights:[5,5],
    bandType:'', bandKg:10, gripperKg:45, gripReady:false, pullupReady:false, checkups:true, additional:'',
  };
  const backupDefaults = {sound:true, rest:60, goal:65};
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const copy = x => JSON.parse(JSON.stringify(x));
  const pad = n => String(n).padStart(2,'0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const dateFrom = d => new Date(d + 'T12:00:00');
  const goodDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && dateKey(dateFrom(d)) === d;
  const minute = n => Math.ceil(n / 60);
  const active = s => s.v2?.active || s.v4.active;
  const records = s => [...(s.v2?.records || []), ...s.v4.records];
  const isRecovery = s => s[1] === 'mobility';
  const stamp = (n) => new Date(n).toISOString();
  const makeId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

  function validRecord(r, isActive = false) {
    if (!object(r) || !goodDate(r.date) || !Array.isArray(r.logs) || !r.logs.every(object)) return false;
    if (!isActive) return !r.steps || Array.isArray(r.steps) && r.steps.every(object);
    return Array.isArray(r.steps) && r.steps.length > 0
      && r.steps.every(x => object(x) && typeof x.name === 'string')
      && Number.isInteger(r.cursor) && r.cursor >= 0 && r.cursor <= r.steps.length
      && ['prep','work','rest','summary'].includes(r.phase)
      && (r.phase === 'summary' ? r.cursor === r.steps.length : r.cursor < r.steps.length);
  }

  function migrate(input, now = Date.now()) {
    if (input == null) return migrate({start:dateKey(new Date(now)), weight:[], sessions:{}, settings:{...backupDefaults}}, now);
    if (!object(input) || !goodDate(input.start) || !Array.isArray(input.weight)
      || !input.weight.every(w => object(w) && goodDate(w.date) && Number.isFinite(w.kg) && w.kg > 0)
      || !object(input.sessions) || !Object.entries(input.sessions).every(([d,s]) => goodDate(d) && object(s) && object(s.sets) && object(s.values))
      || input.settings !== undefined && !object(input.settings)) throw Error('Структура дневника повреждена.');
    if (input.v2 != null && (!object(input.v2) || !Array.isArray(input.v2.records)
      || !input.v2.records.every(r => validRecord(r)) || input.v2.active != null && !validRecord(input.v2.active,true))) {
      throw Error('Структура прежней программы повреждена.');
    }
    if (input.v4 !== undefined && (!object(input.v4) || input.v4.version !== 4 || !object(input.v4.profile)
      || !Array.isArray(input.v4.records) || !input.v4.records.every(r => validRecord(r))
      || input.v4.active != null && !validRecord(input.v4.active,true))) throw Error('Эта версия дневника не поддерживается.');
    return {
      ...copy(input),
      v4: input.v4 ? copy(input.v4) : {
        version:4, profile:{...copy(defaults), intensity:own(levels,input.settings?.mode) ? input.settings.mode : 'medium'},
        records:[], active:null,
      },
    };
  }

  function profile(s) {
    const p = {...defaults, ...s.v4.profile, gear:{...defaultGear, ...s.v4.profile.gear}};
    return {
      ...p,
      priorities:normalizePriorities(p.priorities),
      painCleared:object(s.v4.painCleared)?s.v4.painCleared:{},
      program:own(programs,p.program) ? p.program : 'hybrid',
      intensity:own(levels,p.intensity) ? p.intensity : 'medium',
      readiness:['ready','tired','recovery'].includes(p.readiness) ? p.readiness : 'ready',
      weights:Array.isArray(p.weights) ? p.weights.filter(x => Number.isFinite(x) && x > 0 && x <= 200).slice(0,8) : [],
      avoid:Array.isArray(p.avoid) ? p.avoid : [],
      minutes:clamp(Math.round(Number(p.minutes)||30),10,130), level:p.level === 2 ? 2 : 1,
    };
  }

  const sorenessGroups = {chest:'Грудь',back:'Спина',legs:'Ноги',calves:'Икры',shoulders:'Плечи',core:'Пресс',biceps:'Бицепсы',triceps:'Трицепсы',neck:'Шея',traps:'Трапеции',grip:'Хват'};
  const contextFlags = ['lowSleep','lowEnergy','lowWater','ill','dizzy','pain','quiet','noFloor','noSteps','noReach'];
  function normalizeContext(input = {}) {
    const minutes = Number(input.minutes);
    return {
      minutes:Number.isInteger(minutes) && minutes>=10 && minutes<=130 ? minutes : null,
      location:['hotel','temporary'].includes(input.location) ? input.location : 'home',
      food:['adequate','little','none'].includes(input.food) ? input.food : 'unknown',
      soreness:Array.isArray(input.soreness) ? [...new Set(input.soreness.filter(g=>own(sorenessGroups,g)))] : [],
      ...Object.fromEntries(contextFlags.map(k=>[k,input[k]===true])),
      equipment:['dumbbell','band','mat'].filter(k=>Array.isArray(input.equipment)&&input.equipment.includes(k)),
      weights:Array.isArray(input.weights)?input.weights.filter(n=>Number.isFinite(n)&&n>0&&n<=200).slice(0,8):[],
      bandType:['flat','loop','tube'].includes(input.bandType)?input.bandType:'',
      bandKg:Number(input.bandKg)>0&&Number(input.bandKg)<=100?Number(input.bandKg):null,
    };
  }
  function dailyContext(s,now=Date.now()) {
    const entry=s.v4.context;
    return object(entry?.value)&&entry.date===dateKey(new Date(now)) ? normalizeContext(entry.value) : null;
  }
  function saveContext(s,input,now=Date.now()) {
    if(input==null)delete s.v4.context;
    else s.v4.context={date:dateKey(new Date(now)),value:normalizeContext(input)};
    return true;
  }
  function applyContext(p,c) {
    if(!c)return p;
    const next={...p};
    if(c.location!=='home'){
      const equipment=c.location==='temporary'?c.equipment:[];
      next.gear={...defaultGear,...Object.fromEntries(equipment.map(k=>[k,true]))};
      next.weights=c.weights;next.bandType=c.bandType;next.bandKg=c.bandKg;
    }
    if(c.quiet)next.quiet=true;
    if(c.noFloor)next.floor=false;
    if(c.noSteps)next.steps=false;
    if(c.noReach)next.reach=false;
    if(c.dizzy||c.ill||c.pain||c.food==='none')next.readiness='recovery';
    else if(c.food==='little'||c.lowSleep||c.lowEnergy||c.lowWater){
      if(next.readiness!=='recovery')next.readiness='tired';
      next.intensity='easy';
    }
    return next;
  }
  function contextNotes(c) {
    if(!c)return [];
    return [
      c.location==='hotel'&&'Сегодня: только собственный вес.',
      c.location==='temporary'&&'Сегодня: собственный вес и только подтверждённый здесь инвентарь.',
      c.quiet&&'Только тихие движения.',c.noFloor&&'Без упражнений на полу.',c.noSteps&&'Без шагов в стороны.',c.noReach&&'Без широкого размаха рук.',
      c.food==='little'&&'Мало еды: лёгкое занятие до 12 минут. Отдых тоже подходит.',
      c.food==='none'&&'Сегодня нет еды: отдых. По возможности поешь и выпей воды, прежде чем возвращаться к нагрузке.',
      c.dizzy&&'Головокружение или выраженная слабость: остановись и отдохни. При сохраняющихся или выраженных симптомах обратись за помощью.',
      c.ill&&'При недомогании отдохни. При сохраняющихся или выраженных симптомах обратись за помощью.',
      c.pain&&'При боли отдохни и исключи провоцирующие движения. Если боль сохраняется, обратись к специалисту.',
      c.lowSleep&&'Мало сна: меньше подходов и лёгкий темп.',
      c.lowEnergy&&'Мало сил: меньше подходов и лёгкий темп.',
      c.lowWater&&'Мало воды: лёгкий темп. Если можешь, сначала выпей воды.',
      c.soreness.length>0&&'Крепатура: снижена работа для групп «'+c.soreness.map(g=>sorenessGroups[g]).join(', ')+'».',
    ].filter(Boolean);
  }

  const priorityLabels={mass:'Масса и сила',abs:'Пресс',boxing:'Бокс',gym:'Гимнастика и гибкость',neck:'Шея и верх трапеций'};
  function normalizePriorities(input) {
    const out=Object.fromEntries(Object.keys(priorityLabels).map(k=>[k,[0,1,2].includes(input?.[k])?input[k]:defaults.priorities[k]]));
    if(!Object.values(out).some(Boolean))out.abs=1;
    return out;
  }
  function blueprint(p,day) {
    if(!['hybrid','general'].includes(p.program))return null;
    const gen=p.program==='general',q=gen?{mass:1,abs:1,boxing:0,gym:0,neck:0}:p.priorities;
    const templates=gen?{0:['squat','push','pull','hinge'],2:['split','shoulders','pull','hinge'],4:['squat','push','pull','calf']}:{0:['push','pull','shoulders','triceps'],1:['squat','hinge','split','calf'],3:['pull','back-extra','curl','grip'],4:['push','squat','hinge']};
    const focus=q.mass?(templates[day]||[]).slice():[];
    if(q.mass===2&&[0,3].includes(day))focus.push(day===0?'raise-extra':'rear-delt');
    const abs=q.abs&&[0,2,4].includes(day)?(day===0?['abs-flex','side-core']:day===2?['abs-reverse',...(q.abs===2?['abs-stability']:[])]:['abs-flex','abs-reverse']):[];
    const box=q.boxing&&([2,5].includes(day)||q.boxing===2&&day===1);
    const gym=q.gym&&([0,3,4].includes(day)||q.gym===2&&day===5)?({0:'support',3:'core',4:'angle',5:'angle'}[day]):null;
    const neck=q.neck&&[1,4].includes(day);
    const flex=q.gym&&[1,4,5].includes(day)?(day===1?'front':day===4?'middle':'both'):q.boxing&&[2,5].includes(day)?'boxing':null;
    const labels=[];if(focus.length)labels.push(gen?'Всё тело '+({0:'A',2:'B',4:'C'}[day]):({0:'Верх тела: грудь, спина, плечи',1:'Ноги и ягодицы',3:'Спина, бицепс, хват',4:'Всё тело'}[day]||'Сила'));
    if(abs.length)labels.push('пресс');if(box)labels.push('бокс');if(gym)labels.push('гимнастика');if(neck)labels.push('шея');if(flex)labels.push('гибкость');
    const recovery=day===6||!labels.length;
    return {focus,abs,box:!!box,gym,neck:!!neck,flex,q,recovery,title:recovery?'Восстановление':labels.join(' · ').replace(/^./,s=>s.toUpperCase())};
  }
  function daysFor(p){return programs[p.program].days.map((d,i)=>[blueprint(p,i)?.title||d[0],...d.slice(1)]);}
  const recordTime = r => Date.parse(r.finishedAt || r.date || '');
  const logTime = (r,l) => l.at ? Date.parse(l.at) : recordTime(r);
  const occurred = (r,l,now) => {
    const at=logTime(r,l);
    return (!Number.isFinite(at)||at<=now) && (!goodDate(r.date)||r.date<=dateKey(new Date(now)));
  };
  function position(s, program, now = Infinity) {
    const days = programs[program].days;
    const past=r=>!(recordTime(r)>now)&&(now===Infinity||!goodDate(r.date)||r.date<=dateKey(new Date(now)));
    const count = s.v4.records.filter(r => r.finished && r.program === program && r.counts !== false && past(r)).length
      + (program === 'hybrid' ? (s.v2?.records || []).filter(r => r.finished&&past(r)).length : 0);
    return {day:count % days.length, cycle:Math.floor(count / days.length) + 1};
  }

  function available(x, p, now, history = []) {
    if (!x || !x.gear.every(g => p.gear[g]) || ['support','box','balance'].includes(x.family) && x.level > p.level || p.quiet && x.noise !== 'quiet'
      || x.restrictions.some(r => p.avoid.includes(r)) || x.room === 'floor' && !p.floor
      || x.room === 'step' && !p.steps || (x.room === 'reach' || x.reach) && !p.reach) return false;
    if(painHold(history,x.id,now,p.painCleared))return false;
    if(x.id==='pullup'&&(!p.pullupReady||p.level!==2))return false;
    if (x.gear.includes('dumbbell') && (p.weights.length < (x.quantity || 1)
      || x.quantity === 2 && !p.weights.some((kg,i) => p.weights.indexOf(kg) !== i))) return false;
    if (x.gear.includes('band') && (!x.bandTypes?.includes(p.bandType) || !(p.bandKg > 0 && p.bandKg <= 100))) return false;
    if (x.gear.includes('gripper') && (!p.gripReady || !(p.gripperKg > 0 && p.gripperKg <= 200)
      || history.some(r => r.logs.some(l => (l.id === x.id || l.name === x.name) && !l.skipped
      && occurred(r,l,now) && (!Number.isFinite(logTime(r,l)) || now - logTime(r,l) < 48 * 3600000))))) return false;
    return true;
  }

  function lastSets(history, id, now=Infinity) {
    return history.flatMap(r => r.logs.filter(l=>l.id===id&&!l.skipped&&
      (now===Infinity||occurred(r,l,now))).map(l=>({l,at:logTime(r,l)})))
      .sort((a,b)=>(b.at||0)-(a.at||0)).map(x=>x.l);
  }

  function trainingLoad(x,p,history=[],now=Date.now()) {
    if(x.gear.includes('dumbbell')){
      const matching=p.weights.filter((kg,i)=>p.weights.indexOf(kg)!==i);
      const choices=[...new Set(x.quantity===2?matching:p.weights)].sort((a,b)=>a-b);
      let kg=choices[0];
      const recent=choices.map(weight=>({weight,h:exerciseHistory(history,x,weight,null,now,p)[0]}))
        .filter(row=>row.h?.good).sort((a,b)=>b.h.stamp-a.h.stamp)[0];
      if(recent&&now-recent.h.stamp<21*86400000)kg=recent.weight;
      if(p.readiness==='ready'&&p.intensity!=='easy'){
        const exposures=exerciseHistory(history,x,kg,p.intensity,now,p).slice(0,2),next=choices.find(v=>v>kg);
        if(next&&next<=kg*1.25&&exposures.length===2&&exposures.every(v=>v.good&&v.easy&&v.target>=Math.max(8,x.base+4)&&now-v.stamp<21*86400000))kg=next;
      }
      return kg;
    }
    if (x.gear.includes('band')) return p.bandKg;
    if (x.gear.includes('gripper')) return p.gripperKg;
    return null;
  }

  function prescription(x, p, intensity, history, baseRest, group, slot, focus) {
    const level = levels[intensity];
    const kg = trainingLoad(x,p);
    const prior = lastSets(history,x.id).find(l => l.kg === kg || !kg && !l.kg);
    const strong = ['push','overhead','pull','arms','squat','lunge','hinge','calf'].includes(x.family);
    const cap = x.id === 'grip-close' ? x.base : x.unit === 'sec' ? x.base + 10 : x.base + 4;
    let target = x.unit === 'sec' ? x.base + level.seconds : x.base + level.delta;
    if (x.id === 'grip-close') target = x.base;
    if (strong && prior?.effort === 'Легко' && prior.technique && prior.rep >= prior.target) target = Math.max(target, prior.target + 1);
    if (strong && prior && (prior.technique === false || prior.effort === 'Тяжело')) target = Math.min(target,Math.max(2, Number(prior.rep) - 1));
    target = clamp(target, 2, cap);
    const rest = x.family === 'box' ? 40 : strong ? Math.max(baseRest, intensity === 'hard' ? 75 : 60) : 60;
    const sets = x.id === 'grip-close' || slot === 'grip' ? 1 : strong && focus && intensity !== 'easy' ? 3 : 2;
    return {id:x.id, name:x.name, slot, group, target, seconds:x.unit === 'sec' ? target * (x.sides ? 2 : 1) : 0,
      cadence:x.cadence, sides:x.sides, rest, sets, kg, previous:prior || null};
  }

  function restAfter(steps,i) {
    const step = steps[i], next = steps[i+1];
    if (!next) return 0;
    if (!step.fullRest && step.block === 'work' && next.block && next.block !== 'work') return Math.min(step.rest || 0,60);
    return step.rest || 0;
  }
  function estimate(steps) {
    return steps.reduce((total, x, i) => total + (x.seconds || x.target * (x.cadence || 4) * (x.sides ? 2 : 1))
      + restAfter(steps,i) + 8, 0);
  }

  const groups = {warm:'Разминка',work:'Основная часть',skill:'Техника',stretch:'Мобильность и растяжка',recovery:'Восстановление'};
  const modeName = {strength:'Силовая',skill:'Техника и кондиция',mobility:'Мобильность',recovery:'Восстановление'};
  const strengthDays = {
    hybrid:{0:['push','shoulders','triceps','core'],1:['squat','hinge','split','calf'],3:['pull','back-extra','curl','grip'],4:['push','squat','pull','side-core']},
    strength:{0:['push','shoulders','triceps','core'],1:['squat','hinge','split','calf'],2:['pull','back-extra','curl','grip'],4:['squat','push','pull','hinge']},
    gym:{0:['push','core','side-core'],1:['core','side-core','pull'],2:['split','hinge','core']},
    core:{0:['abs-flex','abs-reverse','side-core'],1:['abs-stability','side-core']},
  };
  const moves = {
    push:['горизонтальный жим',['floor-press','pause-floor-press','knee-push','incline-push','wall-push','push','pause-push'],['wall-push','incline-push','knee-push'],['pause-push','push','floor-press','knee-push']],
    shoulders:['жим на плечи',['db-press','single-press','pike','pike-knee'],['single-press','pike-knee'],['db-press','pike']],
    triceps:['акцент на трицепс',['close-press','close-push','close-knee','knee-push','incline-push','wall-push'],['close-knee','wall-push','incline-push','knee-push'],['close-push','close-press','close-knee']],
    squat:['присед',['db-squat','squat','pause-squat'],['squat'],['db-squat','pause-squat']],
    split:['односторонняя работа ног',['split-db','split','reverse-lunge','supported-split','side-lunge'],['supported-split','split']],
    hinge:['разгибание бедра',['rdl','bridge-db','bridge','kickstand-rdl','db-single-rdl','single-bridge','long-bridge'],['bridge-db','bridge'],['kickstand-rdl','rdl','bridge-db','single-bridge']],
    calf:['икры',['calf','bent-calf','single-calf'],['calf'],['single-calf']],
    pull:['тяга для спины',['db-row-two','braced-row','db-row','band-row','sock-row','self-row','pullup'],['band-row','braced-row','self-row'],['pullup','braced-row','db-row','db-row-two','band-row']],
    'back-extra':['дополнительная работа лопаток',['band-row','braced-row','db-row','db-row-two','sock-row','self-row','prone-w','prone-t']],
    curl:['сгибание рук',['curl','hammer','band-curl','self-curl'],[],['hammer']],
    grip:['хват',['grip-close','suitcase','towel-grip','self-grip']],
    core:['пресс',['crunch','reverse-crunch','dead-bug','plank','heel-tap','heel-slide'],['heel-slide','dead-bug'],['db-crunch','reverse-crunch','crunch']],
    'abs-flex':['сгибание корпуса',['crunch','db-crunch','dead-bug','heel-tap'],['crunch','dead-bug'],['db-crunch','crunch']],
    'abs-reverse':['подкручивание таза',['reverse-crunch','knee-raise','dead-bug','heel-slide'],['dead-bug','heel-slide'],['reverse-crunch','knee-raise']],
    'abs-stability':['устойчивость пресса',['plank','tuck','dead-bug','tuck-extension','hollow'],['tuck-extension','dead-bug','tuck'],['hollow','plank']],
    'raise-extra':['средняя дельта',['raise','single-press']],
    'rear-delt':['задняя дельта',['reverse-fly','band-open','prone-t','prone-w']],
    'side-core':['боковая устойчивость корпуса',['knee-side','side-plank','bird-dog'],[],['side-plank']],
  };
  const mobilityBlocks = ['hip-active','ham-active','adductor-active','hip-flexor','ham-stretch','adductor-stretch'];
  const verified = new Set(['march','squat','pause-squat','db-squat','rdl','bridge','calf','knee-push','wall-push','push','pause-push','floor-press','db-row','plank','side-plank','dead-bug','tuck-extension','stance','steps','jab','cross','scapular','bear','balance']);

  function breakdown(steps) {
    const parts = {warm:0,work:0,rest:0,skill:0,stretch:0,recovery:0,setup:0};
    steps.forEach((x,i)=>{
      parts[x.block || 'work'] += x.seconds || x.target * (x.cadence || 4) * (x.sides ? 2 : 1);
      parts.rest += restAfter(steps,i);
      parts.setup += 8;
    });
    return parts;
  }

  function exclusions(x,p,now,history) {
    if (available(x,p,now,history)) return [];
    const reasons=x.gear.filter(g=>!p.gear[g]).map(g=>TrainingCatalog.equip[g]+' · выключено');
    if(painHold(history,x.id,now,p.painCleared))reasons.push('ранее отмечена боль; возвращение подтверждается в профиле');
    if (['support','box','balance'].includes(x.family) && x.level > p.level) reasons.push('уровень техники');
    if (p.quiet && x.noise !== 'quiet') reasons.push('шум');
    if (x.restrictions.some(r=>p.avoid.includes(r))) reasons.push('ограничение нагрузки');
    if (x.room === 'floor' && !p.floor) reasons.push('нужно место на полу');
    if (x.room === 'step' && !p.steps) reasons.push('нужно место для ног');
    if ((x.room === 'reach' || x.reach) && !p.reach) reasons.push('нужен размах рук');
    if(x.id==='pullup'&&(!p.pullupReady||p.level!==2))reasons.push('нужно подтвердить безопасный турник и умение подтягиваться');
    if (!reasons.length && x.gear.includes('dumbbell')) reasons.push('недостаточно гантелей подходящего веса');
    if (!reasons.length && x.gear.includes('band')) reasons.push(p.bandType ? 'тип или номинал резины не подходит' : 'подтверди тип длинной резины');
    if (!reasons.length && x.gear.includes('gripper')) reasons.push(p.gripReady ? 'номинал или 48 ч отдыха для хвата' : 'готовность хвата не подтверждена');
    return reasons;
  }

  // A progression exposure is an exercise in a completed session, not an individual set.
  // A completed workout without an effort rating is evidence of completion, not a maximum test.
  // Derive evidence without rewriting original diary records.
  function historicalId(l,st){if(items[l.id])return l.id;if(items[st?.id])return st.id;const found=Object.values(items).filter(x=>x.name===(l.name||st?.name));return found.length===1?found[0].id:null;}
  function historyBlock(l,st){return l.block||st?.block||(st?.group==='Основная часть'?'work':null);}
  function painHold(history,id,now,cleared={}){
    return history.some(rec=>(rec.logs||[]).some(l=>{if(l.reason!=='Боль'||historicalId(l,rec.steps?.[l.cursor])!==id||!occurred(rec,l,now))return false;const at=logTime(rec,l);return !(Number.isFinite(cleared?.[id])&&(!Number.isFinite(at)||cleared[id]>=at));}));
  }
  function prerequisites(id,p,history,now) {
    if(['push','pause-push','close-push'].includes(id)){
      if(p.pushupCapacity!=null&&Number(p.pushupCapacity)<4)return false;
      if(p.level===2||Number(p.pushupCapacity)>=4)return true;
      if(id==='push'){
        const [last,prev]=exerciseHistory(history,items['knee-push'],null,null,now,p);
        if(last?.good&&prev?.good&&[last,prev].every(row=>row.actual>=12&&now-row.stamp<21*86400000))return true;
      }
      return history.some(rec=>rec.finished&&!(recordTime(rec)>now)&&rec.logs.some(l=>
        ['push','pause-push'].includes(l.id)&&occurred(rec,l,now)&&historyBlock(l,rec.steps?.[l.cursor])==='work'&&l.technique&&!l.reason&&l.rep>=6));
    }
    return p.level===2||!['pike','db-crunch','db-single-rdl','kickstand-rdl','pause-floor-press','hollow','single-bridge','single-calf'].includes(id);
  }
  function legacyBaseline(history,x,kg,now){
    if(x.unit==='sec'||kg!==null||x.gear.some(g=>['dumbbell','band','gripper'].includes(g)))return null;
    const rows=history.filter(rec=>rec.finished&&!rec.release).map(rec=>{
      const at=Date.parse(rec.finishedAt||rec.date||'');if(!Number.isFinite(at)||at>now||now-at>42*86400000)return null;
      const values=(rec.logs||[]).flatMap(l=>{const st=rec.steps?.[l.cursor];if(!occurred(rec,l,now)||historicalId(l,st)!==x.id||historyBlock(l,st)!=='work'||l.skipped||l.reason||l.calibration||l.technique!=null||!(l.kg===''||l.kg==null||l.kg===0)||l.rep==null||String(l.rep).trim()==='')return [];const n=Number(l.rep);return Number.isInteger(n)&&n>0&&n<=200?[n]:[];});
      return values.length?{at,n:Math.min(...values)}:null;
    }).filter(Boolean).sort((a,b)=>b.at-a.at);
    return rows[0]||null;
  }
  function exerciseHistory(history,x,kg,intensity,now,context=null) {
    const value=l=>x.unit==='sec'?l.actualSeconds:l.rep;
    const compatible=(rec,l,st)=>{
      if(!context)return true;
      if(x.gear.includes('band')&&(l.bandType||st?.bandType)!==context.bandType)return false;
      if((l.quantity??st?.quantity)!=null&&(l.quantity??st.quantity)!==(x.quantity||(kg?1:0)))return false;
      if((l.sides??st?.sides)!=null&&!!(l.sides??st.sides)!==!!x.sides)return false;
      if(l.side||st?.side)return false;
      const tempo=l.tempo||st?.tempo;
      return !tempo||tempo===workTempo(x,rec.intensity||rec.mode||context.intensity);
    };
    const rows=history.map((rec,index)=>{
      if(intensity&&(rec.intensity||rec.mode)&&(rec.intensity||rec.mode)!==intensity)return null;
      const logs=(rec.logs||[]).filter((l,i,all)=>{
        if(l.id!==x.id||(l.kg??null)!==kg||l.calibration||!occurred(rec,l,now))return false;
        const source=rec.steps?.[l.cursor] || (rec.steps?.length===all.length?rec.steps[i]:null);
        if(!compatible(rec,l,source))return false;
        if(l.skipped&&!['Боль','Тяжело','Техника'].includes(l.reason))return false;
        if(l.block)return l.block==='work';
        if(!Array.isArray(rec.steps)||!rec.steps.length)return true;
        const step=Number.isInteger(l.cursor)?rec.steps[l.cursor]:all.length===rec.steps.length?rec.steps[i]:null;
        if(step)return step.block?step.block==='work':step.group==='Основная часть';
        const matches=rec.steps.filter(s=>s.id===x.id&&(s.kg??null)===kg);
        return matches.length>0&&matches.every(s=>s.block?s.block==='work':s.group==='Основная часть');
      });
      if (!logs.length) return null;
      const stamp=Math.max(...logs.map(l=>logTime(rec,l)).filter(Number.isFinite),-Infinity);
      const date=Number.isFinite(stamp)?dateKey(new Date(stamp)):rec.date;
      const actuals=logs.filter(l=>!l.skipped && Number.isFinite(Number(value(l))) && value(l)!=null).map(l=>Number(value(l)));
      const targets=logs.map(l=>Number(l.target)).filter(v=>v>0&&Number.isFinite(v));
      const target=targets.length?Math.min(...targets):x.base;
      const pain=logs.some(l=>l.reason==='Боль');
      const failed=logs.some(l=>['Боль','Тяжело','Техника'].includes(l.reason)||!l.skipped&&!l.reason&&(l.technique===false&&!!rec.release||value(l)!=null&&Number(value(l))<Number(l.target)));
      const expected=Array.isArray(rec.steps)?rec.steps.filter(s=>s.id===x.id&&(s.block?s.block==='work':s.group==='Основная часть')&&(s.kg??null)===kg&&!s.calibration).length:0;
      if(logs.every(l=>l.reduced)&&!failed&&!hardEffort(logs))return null;
      const count=actuals.length, good=rec.finished===true&&!(recordTime(rec)>now)&&!failed&&targets.length>0&&count>0&&(!expected||count>=expected)&&logs.every(l=>!l.skipped&&!l.reason&&!l.reduced&&l.technique===true);
      const easy=good&&logs.every(l=>l.effort==='Легко');
      const hard=hardEffort(logs);
      return {intensity:rec.intensity||rec.mode||null,date:date||'record-'+index,stamp:Number.isFinite(stamp)?stamp:index,target,actual:actuals.length?Math.min(...actuals):0,count,good,easy,hard,pain,failed};
    }).filter(Boolean).sort((a,b)=>b.stamp-a.stamp);
    return distinctDays(rows,'stamp');
  }
  const hardEffort = logs => logs.some(l=>l.effort==='Тяжело');
  function distinctDays(rows,clock) {
    const byDate=new Map();
    for(const row of rows){
      const old=byDate.get(row.date);
      // A hard or failed repeat outweighs a positive result on the same day.
      if(!old||!(old.failed||old.hard)&&(row.failed||row.hard))byDate.set(row.date,row);
    }
    return [...byDate.values()].sort((a,b)=>b[clock]-a[clock]);
  }
  function adaptiveDose(x,p,history,kg,base,now) {
    if(x.id==='grip-close')return {target:base,progression:'',advance:false,volumeReady:false};
    const list=exerciseHistory(history,x,kg,p.intensity,now,p),last=list[0],prev=list[1],any=exerciseHistory(history,x,kg,null,now,p)[0];
    const other=any&&(!last||any.stamp>last.stamp)&&any.intensity!==p.intensity&&any.stamp>1e11&&now-any.stamp<21*86400000;
    if(other&&(any.failed||any.pain))return {target:Math.max(1,Math.min(base-1,any.actual||base-1)),progression:'Учтён неудачный подход другого режима.',advance:false,volumeReady:false};
    if(other&&any.good){
      const ratio={easy:.7,medium:.85,hard:1};
      const n=Math.max(1,Math.floor(Math.min(any.actual,any.target)*Math.min(1,ratio[p.intensity]/(ratio[any.intensity]||1))));
      return {target:Math.min(x.unit==='sec'?60:30,n),progression:'Перенос освоенной нагрузки из другого режима без автоматического повышения.',advance:false,volumeReady:false};
    }
    if(other&&any.hard)return {target:Math.max(1,Math.min(base,any.actual||any.target)),progression:'Сохранён запас после тяжёлой работы в другом режиме.',advance:false,volumeReady:false};
    if(!last){
      const old=legacyBaseline(history,x,kg,now);
      if(old){const n=Math.max(1,Math.floor(old.n*({easy:.55,medium:.7,hard:.8}[p.intensity])));return {target:Math.min(30,n),progression:'Старт по старому дневнику; техника и запас пока не подтверждены.',advance:false,volumeReady:false};}
      return {target:base,progression:'Стартовая цель. Дальнейшая цель зависит от записанных подходов.',advance:false,volumeReady:false};
    }
    const timed=x.unit==='sec',inc=timed?5:1;
    const cap=timed?Math.max(base,Math.min(60,x.base+30)):Math.max(base,Math.min(25,x.base+12));
    let target=clamp(last.target,1,cap),progression='Сохраняем освоенную нагрузку.',advance=false;
    const old=last.stamp>1e11&&now-last.stamp>=21*86400000;
    const difficult=last.failed||last.pain;
    const twice=last.good&&prev?.good&&!last.hard&&!prev.hard&&prev.target>=last.target&&
      (prev.stamp<1e11||now-prev.stamp<21*86400000);
    if(difficult) {
      target=Math.max(1,Math.min(target-inc,last.actual||base));
      progression=last.pain?'В прошлый раз была боль. Не увеличивай нагрузку; при повторной боли прекрати движение.':'Цель снижена после незавершённого или неуверенного подхода.';
    } else if(old) {
      target=Math.max(1,Math.min(target,Math.floor(target*.9)));
      progression='Возвращение после перерыва: немного снизили цель.';
    } else if(p.readiness==='tired'||last.hard) {
      progression='Без повышения: учитываем усталость или высокое усилие.';
    } else if(last.good&&(twice||last.easy&&last.stamp<1e11)) {
      target=Math.min(cap,target+inc);advance=target>last.target;
      progression=advance?'Прогрессия: +'+inc+(timed?' сек':' повт.')+' после успешных занятий.':'Цель освоена. Если снова легко, выбери более трудную вариацию или небольшой дополнительный вес.';
    } else if(last.good) progression='Цель сохранена. Ещё одно уверенное занятие на этом уровне — и повысим нагрузку.';
    return {target,progression,advance,volumeReady:!old&&!difficult&&p.readiness!=='tired'&&!!twice&&!advance&&target>=cap&&last.count>=2&&prev.count>=2};
  }

  function calibrationTarget(reps,intensity){return Math.max(1,Math.min(30,Math.floor(reps*(intensity==='easy'?.65:intensity==='hard'?.9:.8))));}
  function workTempo(x,intensity) {
    if(x.unit==='sec')return '';
    return intensity==='hard'&&x.id!=='grip-close'||x.cadence===5 ?
      '3 сек возврат · 1 сек пауза · 1 сек усилие' : '2 сек возврат · 1 сек пауза · 1 сек усилие';
  }
  function autoRest(x,intensity,block) {
    if(block==='skill')return x.family==='box'?60:45;
    if(block!=='work')return 0;
    if(x.family==='neck')return 30;
    if(x.family==='grip')return 90;
    const compound=['push','overhead','pull','squat','lunge','hinge'].includes(x.family)&&!['raise','reverse-fly','band-open','prone-t','prone-w','prone-y','db-shrug'].includes(x.id);
    return compound?(intensity==='hard'?150:intensity==='medium'?120:90):(intensity==='hard'?90:60);
  }
  function dose(x,p,history,rest,block,slot,sets=1,override,now=Date.now()) {
    const strong = block === 'work', hard = p.intensity === 'hard', easy = p.intensity === 'easy';
    const kg=trainingLoad(x,p,strong?history:[],now),prior=lastSets(history,x.id,now).find(l=>(l.kg??null)===kg&&!l.calibration);
    let target=override??(x.id==='grip-close'?4:x.id==='pullup'?2:x.base+(strong?easy?-2:hard?2:0:0));
    const cadence = x.unit === 'sec' ? 1 : strong && hard && x.id !== 'grip-close' ? 5 : x.cadence;
    let progression='', advance=false, volumeReady=false;
    if(strong&&override==null) {
      const adaptive=adaptiveDose(x,p,history,kg,target,now);
      ({target,progression,advance,volumeReady}=adaptive);
    }
    const check=history.filter(rec=>rec.finished&&!(recordTime(rec)>now)).flatMap(rec=>(rec.logs||[]).filter(l=>{
      const st=rec.steps?.[l.cursor];
      return l.calibration&&l.id===x.id&&!l.skipped&&l.technique&&!l.reason&&(l.kg??null)===kg&&occurred(rec,l,now)&&
        (!x.gear.includes('band')||(l.bandType||st?.bandType)===p.bandType)&&
        (!(l.tempo||st?.tempo)||(l.tempo||st?.tempo)===workTempo(x,p.intensity));
    })).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
    if(strong&&p.readiness==='ready'&&override==null&&check&&Number.isFinite(check.rep)&&check.rep>0&&now-Date.parse(check.at)<21*86400000){
      const calibratedTarget=calibrationTarget(check.rep,p.intensity);
      if(!prior||String(check.at)>=String(prior.at)){target=calibratedTarget;progression='Цель рассчитана по последнему контрольному подходу.';}
    }
    const calibrated=check||prior?0:Number(p.pushupCapacity);
    if (strong && ['push','pause-push'].includes(x.id) && calibrated >= 1 && calibrated <= 100) {
      target = Math.min(target,Math.max(1,calibrated - (easy ? 4 : hard ? 2 : 3)));
    }
    const seconds = x.unit === 'sec' ? target * (x.sides ? 2 : 1) : 0;
    const tempo = strong ? workTempo(x,p.intensity) : '';
    return {id:x.id,name:x.name,slot,block,group:groups[block],target,seconds,sides:x.sides,cadence,tempo,kg,
      quantity:x.quantity || (kg ? 1 : 0),bandType:x.gear.includes('band') ? p.bandType : null,
      rest:autoRest(x,p.intensity,block),fullRest:true,
      reserve:strong && !seconds ? (x.id === 'grip-close' ? '3–4' : levels[p.intensity].reserve) : null,
      sets,progression,advance,volumeReady,previous:prior || null,poseVerified:verified.has(x.id)};
  }

  function skillResults(history,id,block,now=Date.now(),intensity=null) {
    const rows=history.flatMap((rec,index)=>{
      if(intensity && (rec.intensity||rec.mode) && (rec.intensity||rec.mode)!==intensity)return [];
      const logs=(rec.logs||[]).filter(l=>{
        if(l.id!==id||!occurred(rec,l,now)||l.skipped&&!l.reason)return false;
        const step=rec.steps?.[l.cursor];
        if(/^(?:4\.[4-9](?:\.|$)|5\.)/.test(rec.release||'') && !(l.skillTrack||step?.skillTrack))return false;
        return (l.block || step?.block)===block;
      });
      if(!logs.length)return [];
      const at=Math.max(...logs.map(l=>logTime(rec,l)).filter(Number.isFinite),-Infinity);
      const val=l=>Number(l.actualSeconds??l.rep??0);
      const target=Math.min(...logs.map(l=>Number(l.target)||0));
      const failed=logs.some(l=>l.reason||!l.skipped&&val(l)<Number(l.target));
      const hard=logs.some(l=>l.effort==='Тяжело');
      const expected=rec.steps?.filter(st=>st.id===id&&st.block===block&&(!rec.release||st.skillTrack)).length||0;
      const good=rec.finished&&!(recordTime(rec)>now)&&!failed&&!hard&&target>0&&logs.length>=expected&&logs.every(l=>!l.skipped&&l.technique===true);
      if(!failed&&!hard&&!good)return [];
      return [{date:Number.isFinite(at)?dateKey(new Date(at)):rec.date||String(index),at:Number.isFinite(at)?at:index,target,good,failed,hard,intensity:rec.intensity||rec.mode,actual:Math.min(...logs.map(val)),best:Math.max(0,...logs.filter(l=>!l.skipped&&!l.reason&&l.technique===true).map(val))}];
    }).sort((a,b)=>b.at-a.at);
    return distinctDays(rows,'at');
  }
  function skillDose(history,id,block,base,cap,now,ready=true,intensity=null) {
    const [last,prev]=skillResults(history,id,block,now);
    if(!last)return {target:base,progression:'Начальная ступень навыка.'};
    let target=clamp(last.target,1,cap);
    const timed=items[id].unit==='sec', inc=timed?(block==='skill'&&items[id].family==='box'?15:5):1;
    if(!last.good)return {target:Math.max(1,Math.min(target-inc,last.actual||base)),progression:'Уменьшаем цель до уверенной техники.'};
    if(last.at>1e11&&now-last.at>=21*86400000)return {target:Math.min(base,target),progression:'Возвращение после перерыва.'};
    if(ready&&prev?.good&&prev.target>=last.target&&now-prev.at<21*86400000&&
      (!intensity||(!last.intensity||last.intensity===intensity)&&(!prev.intensity||prev.intensity===intensity)))target=Math.min(cap,target+inc);
    return {target,progression:target>last.target?'Новая ступень: увеличиваем время или повторения.':'Закрепляем технику; не увеличивай амплитуду через боль.'};
  }
  const skillGoals={frontLeft:'Продольный шпагат · левая нога впереди',frontRight:'Продольный шпагат · правая нога впереди',middle:'Поперечный шпагат'};
  function splitMeasurements(s) {
    return Array.isArray(s.v4.splitMeasurements)?s.v4.splitMeasurements.filter(x=>own(skillGoals,x.kind)&&goodDate(x.date)&&Number.isFinite(x.cm)&&x.cm>=0&&x.cm<=150):[];
  }
  function saveSplit(s,kind,cm,date) {
    if(!own(skillGoals,kind)||!goodDate(date)||!Number.isFinite(cm)||cm<0||cm>150)return false;
    s.v4.splitMeasurements=[...splitMeasurements(s).filter(x=>x.kind!==kind||x.date!==date),{kind,cm,date}].sort((a,b)=>a.date.localeCompare(b.date));return true;
  }
  const measurementLabels={waist:'Талия',neck:'Шея',arm:'Плечо',hip:'Бедро'};
  const foodLabels={unknown:'Не указано',steady:'Обычно хватает',variable:'Доступ меняется',limited:'Часто не хватает'};
  function wellness(s) {
    const stored=s.v4.wellness;
    return {
      food:own(foodLabels,stored?.food)?stored.food:'unknown',
      measurements:Array.isArray(stored?.measurements)?stored.measurements.filter(x=>object(x)&&own(measurementLabels,x.kind)&&goodDate(x.date)&&Number.isFinite(x.cm)&&x.cm>0&&x.cm<=300):[],
    };
  }
  function saveWellness(s,food,measurement=null) {
    if(!own(foodLabels,food))return false;
    const data=wellness(s);
    if(measurement){
      const {kind,date,cm}=measurement;
      if(!own(measurementLabels,kind)||!goodDate(date)||!Number.isFinite(cm)||cm<=0||cm>300)return false;
      data.measurements=[...data.measurements.filter(x=>x.kind!==kind||x.date!==date),{kind,date,cm}].sort((a,b)=>a.date.localeCompare(b.date));
    }
    s.v4.wellness={...data,food};return true;
  }
  function massTrend(s,now=Date.now()) {
    const weeks=[-4,-3,-2,-1].map(offset=>{
      const from=periodStart(now,offset),until=periodStart(now,offset+1);
      const weights=s.weight.filter(x=>x.date>=from&&x.date<until);
      return {from,weightCount:weights.length,meanWeight:weights.length?weights.reduce((sum,x)=>sum+x.kg,0)/weights.length:null};
    });
    const measured=weeks.filter(x=>x.weightCount>=2);
    if(measured.length<3)return null;
    return {from:measured[0].from,to:measured.at(-1).from,change:measured.at(-1).meanWeight-measured[0].meanWeight};
  }
  const ladders={push:[['wall-push','incline-push','knee-push','push','pause-push'],['floor-press','pause-floor-press']],calf:[['calf','single-calf']],'abs-flex':[['crunch','db-crunch']],'side-core':[['knee-side','side-plank']],'abs-stability':[['dead-bug','tuck-extension','tuck','hollow']],hinge:[['bridge','long-bridge','single-bridge']]};
  function clearedPain(s,id,now=Date.now()){if(!items[id]||!painHold(records(s),id,now,profile(s).painCleared))return false;s.v4.painCleared={...profile(s).painCleared,[id]:now};return true;}
  function blockedPain(s,now=Date.now()){const p=profile(s);return Object.keys(items).filter(id=>painHold(records(s),id,now,p.painCleared));}
  function build(s, now = Date.now(), requestedDay = null) {
    const context=dailyContext(s,now),p=applyContext(profile(s),context),pos=position(s,p.program,now);
    const day=Number.isInteger(requestedDay)&&requestedDay>=0&&requestedDay<programs[p.program].days.length?requestedDay:pos.day;
    const cycle=pos.cycle,extra=day!==pos.day,scheduled=programs[p.program].days[day],bp=blueprint(p,day);
    const recovery=p.readiness==='recovery'||(bp?bp.recovery:isRecovery(scheduled));
    const focus=bp?[...bp.focus,...bp.abs]:strengthDays[p.program]?.[day]||[];
    let kind=recovery?'recovery':focus.length?'strength':bp?(bp.box||bp.gym?'skill':'mobility'):p.program==='mobility'?'mobility':'skill';
    const intensity=p.intensity,history=records(s),goals=personalGoals(s),goalBest=goalProgress(s,now);
    const unmet=id=>goalBest.find(x=>x.id===id)?.best<goals[id];
    const rest = 90;
    const gymSkill = ['parallette-shift','bear','scapular','wall-scap','bar-assist','balance'];
    const steps = [], missing = [], excluded = {}, warnings = [];
    const applied=contextNotes(context), stop=!!(context&&(context.dizzy||context.ill||context.pain||context.food==='none'));
    const workload=activityRows(s,now).filter(r=>r.block==='work'&&now-r.at<7*86400000);
    const stressed=(group,hours,secondary=false)=>workload.filter(r=>now-r.at<hours*3600000&&
      (r.group===group||secondary&&r.secondary.includes(group)));
    const usable = id => {
      const reasons = exclusions(items[id],p,now,history);
      if (reasons.length) excluded[id] = reasons;
      return !reasons.length;
    };
    const make = (id,block,slot=null,sets=1,target) => dose(items[id],p,history,rest,block,slot,sets,target,now);
    const expand = (x,n=x.sets) => Array.from({length:n},(_,i)=>({...x,set:i+1,total:n,sets:n}));
    function add(id,block,target,sets=1) {
      if (!usable(id)) return false;
      const entries = expand(make(id,block,null,sets,target));
      steps.push(...entries);
      return true;
    }
    function addSkill(id,base,cap,sets=1,block='skill') {
      if(!usable(id))return false;
      const d=skillDose(history,id,block,base,cap,now,p.readiness==='ready',p.intensity);
      if(p.readiness==='tired')d.target=Math.min(d.target,base);
      const entry=make(id,block,null,sets,d.target);
      entry.progression=d.progression;entry.skillTrack=true;
      if(block==='skill'&&items[id].family==='box')entry.rest=60;
      steps.push(...expand(entry));return true;
    }
    function gymBlock(which) {
      const clean=(id,n)=>{const last=skillResults(history,id,'skill',now).slice(0,2);return last.length===2&&last.every(x=>x.good&&x.target>=n&&now-x.at<=28*86400000);};
      if(which==='core') {
        const id=p.level===2&&clean('tuck',20)&&usable('hollow')?'hollow':usable('tuck')?'tuck':'dead-bug';
        const cap=id==='hollow'?clamp(goals.hollow,5,40):items[id].unit==='sec'?40:10;
        addSkill(id,Math.min(cap,items[id].unit==='sec'?15:5),cap,2);
      } else if(which==='angle') {
        if(p.level===2&&clean('parallette-shift',8)&&clean('seated-compression',8)&&usable('tuck-support'))addSkill('tuck-support',Math.min(8,goals.angle),Math.min(25,goals.angle),2);
        else if(usable('parallette-shift'))addSkill('parallette-shift',6,10,2);
        else if(usable('bear'))addSkill('bear',15,35,2);
        else addSkill('scapular',6,12,2);
        addSkill('seated-compression',6,12,2);
      } else {
        const id=p.level===2&&clean('bear',25)&&usable('taps')?'taps':gymSkill.find(usable);
        if(id)addSkill(id,items[id].unit==='sec'?15:6,items[id].unit==='sec'?35:12,2);
      }
    }
    function flexibility(which) {
      const ids=which==='front'?['hip-active','ham-active','hip-flexor','ham-stretch','front-split-prep']:which==='middle'?['adductor-active','adductor-stretch','middle-split-prep']:mobilityBlocks;
      for(const id of ids)addSkill(id,20,40,1,'stretch');
    }
    function boxingBlock(short=false) {
      const choices=day===5||p.program==='boxing'&&day===2?
        [['side-step','steps','shift'],['slip-jab','slip','guard-return'],['combo-exit','combo','cross'],['jab-exit','jab','shift'],['shadow','combo','jab'],['guard-return','stance']]:
        [['jab-exit','jab','guard-return'],['combo','cross','jab'],['side-step','steps','shift'],['slip-jab','slip','guard-return'],['double-jab','jab','shift'],['shadow','combo','jab']];
      const count=p.readiness==='tired'?1:short?2:intensity==='easy'?2:intensity==='medium'?4:6;
      const cap=clamp(goals.boxing,15,intensity==='hard'?180:intensity==='medium'?120:60);
      for(const options of choices.slice(0,count)){
        const id=(p.steps&&p.reach?options:['compact-guard',...options]).find(usable);
        if(id&&!(id==='compact-guard'&&steps.some(x=>x.id===id)))addSkill(id,Math.min(cap,p.readiness==='tired'?25:short?45:intensity==='hard'?90:intensity==='medium'?60:45),cap);
      }
    }
    if(stop){
      warnings.push('Сегодня лучше отдохнуть. Очередь тренировок сохранена.');
    }else if(recovery){
      add('cool-walk','warm',120);
      for(const id of ['standing-turn','hip-active','ham-active','hip-flexor','ham-stretch','adductor-stretch'])add(id,'recovery',20);
      if(!steps.some(x=>x.block==='recovery'))add('breathing','recovery',60);
    }else{
      const lower=focus.includes('squat')||focus.includes('split');
      for(const [id,n] of lower?[['march',90],['hinge',8],['squat',8]]:[['march',90],['shoulder-roll',40],['wrist-roll',30]])add(id,'warm',n);
      if(bp?.gym&&day===4)gymBlock(bp.gym);
      if(p.program==='gym')gymBlock(['angle','core','support'][day]||'support');
      const chosen=[];
      for(const slot of focus){
        const [name,ids,easy=[],hard=[]]=moves[slot];
        let candidates=[...new Set([...(intensity==='easy'?easy:intensity==='hard'?hard:[]),...ids])];
        if(slot==='push'&&day===0&&unmet('push')&&p.level===2&&intensity!=='easy')candidates=['push',...candidates];
        if(slot==='abs-stability'&&unmet('plank')&&day===2&&intensity!=='easy')candidates=['plank',...candidates];
        // Advanced push variants require demonstrated readiness or selected experience; otherwise choose a safe weighted/basic version.
        const allowed=id=>prerequisites(id,p,history,now);
        let id=candidates.filter(usable).find(id=>allowed(id)&&!chosen.some(x=>x.id===id)),promoted=false;
        const ladder=ladders[slot]?.find(path=>path.includes(id));
        if(id&&ladder&&intensity!=='easy'&&p.readiness==='ready'&&!(slot==='push'&&day===0&&unmet('push'))&&!(slot==='abs-stability'&&day===2&&unmet('plank'))){
          const acquired=ladder.slice(ladder.indexOf(id)+1).reverse().find(candidate=>{
            if(!ladder.includes(id)||!usable(candidate)||!allowed(candidate)||chosen.some(x=>x.id===candidate))return false;
            const item=items[candidate],weight=trainingLoad(item,p,history,now);
            const [last]=exerciseHistory(history,item,weight,null,now,p);
            return last?.good&&now-last.stamp<21*86400000;
          });
          if(acquired)id=acquired;
          const index=ladder.indexOf(id),next=ladder[index+1],item=items[id],kg=trainingLoad(item,p,history,now);
          const d=adaptiveDose(item,p,history,kg,item.base,now),h=exerciseHistory(history,item,kg,p.intensity,now,p).slice(0,2);
          if(index>=0&&next&&d.volumeReady&&h.length===2&&h.every(v=>v.good&&v.easy)&&usable(next)&&allowed(next)&&!chosen.some(x=>x.id===next)){id=next;promoted=true;}
        }
        if(!id){missing.push(name+' · нет подходящей безопасной замены');continue;}
        const abs=bp?.abs.includes(slot);
        let sets=id==='grip-close'||slot==='grip'?1:abs?(intensity==='easy'?1:bp.q.abs===2&&day!==4&&slot!=='side-core'&&slot!=='abs-stability'?3:2):intensity==='easy'?2:3;
        if(bp&&day===0&&slot==='pull')sets=Math.min(sets,2);
        if(p.program==='core'&&day===1)sets=Math.min(sets,2);
        if(!abs&&['split','calf','triceps','curl','raise-extra','rear-delt'].includes(slot))sets=Math.min(sets,intensity==='easy'?1:2);
        if(p.readiness==='tired')sets=Math.max(1,sets-1);
        const entry=make(id,'work',slot,sets);
        const goalKey={push:'push',plank:'plank',hollow:'hollow'}[id];
        if(goalKey&&entry.target>goals[goalKey]){
          entry.target=goals[goalKey];
          if(entry.seconds)entry.seconds=entry.target*(entry.sides?2:1);
          entry.advance=false;entry.progression='Цель подхода ограничена твоей целью в статистике.';
        }
        if(p.readiness==='tired'){
          entry.target=Math.max(1,Math.floor(entry.target*.8));
          if(entry.seconds)entry.seconds=entry.target*(entry.sides?2:1);
          if(entry.reserve)entry.reserve='4+';
          entry.reduced=true;
        }
        const group=muscleGroup(items[id],entry),secondary=secondaryMuscles(items[id],group);
        const recent=stressed(group,36),linked=stressed(group,20,true),heavyWeek=stressed(group,168).filter(x=>x.effort==='Тяжело'||x.reason);
        if(!['neck','grip'].includes(group)&&(recent.length>=2||linked.length>=4||heavyWeek.length>=4||context?.soreness.some(g=>g===group||secondary.includes(g)))){
          if(chosen.some(x=>x.groupReduced&&muscleGroup(items[x.id],x)===group))continue;
          entry.sets=1;entry.target=Math.max(1,Math.floor(entry.target*.7));if(entry.seconds)entry.seconds=entry.target*(entry.sides?2:1);
          if(entry.reserve)entry.reserve='4+';
          entry.reduced=entry.groupReduced=true;entry.advance=false;entry.volumeReady=false;entry.progression='Лёгкий подход из-за недавней нагрузки, тяжёлых подходов за неделю или крепатуры.';
          const msg='Снижена работа: '+(muscleLabels[group]||group)+'.';if(!warnings.includes(msg))warnings.push(msg);
        }else if(promoted)entry.progression='Освоена предыдущая ступень; новая вариация с консервативной стартовой целью.';
        chosen.push(entry);
      }
      // One optional calibration per rolling seven days and cycle; never on neck/grip or timed work.
      const lastTest=history.some(rec=>(rec.logs||[]).some(l=>l.calibration&&!l.skipped&&l.technique&&!l.reason&&occurred(rec,l,now)&&(rec.program===p.program&&rec.cycle===cycle||now-logTime(rec,l)<7*86400000)));
      const preferred=[1,3,0,4,2][(cycle-1)%5]%Math.max(1,programs[p.program].days.length-1);
      const test=!context?.minutes&&!extra&&p.checkups!==false&&p.readiness==='ready'&&!lastTest&&day>=preferred?chosen.find(x=>!x.seconds&&!x.sides&&x.sets>=2&&!x.reduced&&!['grip','neck'].includes(x.slot)):null;
      for(const x of chosen){
        const entries=expand(x);
        if(test===x){entries[0]={...entries[0],calibration:true,rest:Math.max(120,x.rest),progression:'Контрольный подход: посчитай чистые повторения, остановись с запасом 1–2, не больше 30. Можно пропустить.'};}
        steps.push(...entries);
      }
      if(chosen.some(x=>['self-row','sock-row','prone-w','prone-t'].includes(x.id)))warnings.push('Сопротивление спины ограничено; гантели или подходящая резина дадут более измеримую нагрузку.');
      if(bp?.box||!bp&&p.program==='boxing')boxingBlock(!!bp&&bp.focus.length>0);
      if(bp?.gym&&day!==4)gymBlock(bp.gym);
      if(bp?.flex==='boxing'){for(const id of ['hip-switch','ankle-rock','thoracic','hip-flexor'])addSkill(id,20,35,1,'stretch');}
      else if(bp?.flex){flexibility(bp.flex);if(bp.flex==='both'){addSkill('front-split-prep',20,40,1,'stretch');addSkill('middle-split-prep',20,40,1,'stretch');}}
      if(!bp&&p.program==='mobility')flexibility('both');
      if(!bp&&p.program==='gym')flexibility(day===0?'front':'middle');
      if(!bp&&p.program==='boxing')for(const id of ['hip-switch','thoracic','hip-flexor'])addSkill(id,20,35,1,'stretch');
      if(bp?.neck){
        const recent=history.some(rec=>(rec.logs||[]).some(l=>['neck-front','neck-back','neck-side','db-shrug'].includes(l.id)&&!l.skipped&&occurred(rec,l,now)&&(!Number.isFinite(logTime(rec,l))||now-logTime(rec,l)<48*3600000)));
        if(!recent&&p.readiness==='ready'&&!p.avoid.includes('neck')&&!context?.soreness.some(g=>g==='neck'||g==='traps')){
          for(const id of ['neck-front','neck-back','neck-side'])add(id,'work',5,2);
          if(bp.q.neck===2)add('db-shrug','work',12,2);
        }else warnings.push('Шея: пропущено из-за отдыха, самочувствия или ограничения.');
      }
      if(p.cooldown??true)add('cool-walk','recovery',60);
      if(!steps.some(x=>['work','skill','stretch'].includes(x.block))){steps.length=0;warnings.push('Нет подходящих движений для выбранной цели и условий.');}
      else if(kind==='strength'&&!steps.some(x=>x.block==='work')){kind=steps.some(x=>x.block==='skill')?'skill':'mobility';warnings.push('Силовой блок недоступен при текущих ограничениях.');}
      else if(kind==='mobility'&&steps.some(x=>x.block==='work'))kind='strength';
    }
    if (!steps.length && kind === 'mobility') warnings.push('Доступных движений нет. Проверь ограничения и пространство.');
    const timeCap=context?.food==='little'?Math.min(context.minutes||12,12):context?.minutes;
    const limit=timeCap?timeCap*60:null;
    let shortened=false, fallback=false;
    if(limit&&estimate(steps)>limit){
      shortened=true;
      const first=steps.find(x=>x.block==='work'&&!x.calibration)||steps.find(x=>x.block==='skill'||x.block==='stretch');
      const removeLast=predicate=>{const i=steps.findLastIndex(predicate);if(i<0)return false;steps.splice(i,1);return true;};
      const optional=x=>x!==first&&(first?.block==='work'&&x.block==='skill'||['stretch','recovery'].includes(x.block)||x.calibration||
        ['raise-extra','rear-delt','curl','grip','triceps','calf','split'].includes(x.slot)||items[x.id]?.family==='neck');
      while(estimate(steps)>limit&&removeLast(optional)){}
      while(estimate(steps)>limit&&removeLast(x=>x!==first&&x.block!=='warm')){}
      if(estimate(steps)>limit||!steps.some(x=>x.block!=='warm')){
        steps.length=0;add('breathing','recovery',60);kind='recovery';fallback=true;
      }
      for(const x of steps){
        const same=steps.filter(y=>y.id===x.id&&y.slot===x.slot&&y.block===x.block);
        if(x.total>1){x.set=same.indexOf(x)+1;x.sets=x.total=same.length;}
      }
    }
    if(limit)applied.push('На занятие до '+timeCap+' мин. '+(fallback?'Предложено короткое восстановление.':shortened?'Сокращены подходы и дополнительные блоки, сохранены разминка и отдых между подходами.':'План помещается в это время по расчёту.'));
    return {release:'5.0',extra,title:stop?'День отдыха':fallback?'Короткое восстановление':p.readiness==='recovery'?'Восстановление по выбору':bp?.title||scheduled[0],kind,
      program:p.program,intensity,day,cycle,counts:!extra&&!stop&&!fallback && (p.readiness !== 'recovery' || (bp?bp.recovery:isRecovery(scheduled))),
      missing,excluded,warnings,steps,limit,context,applied};
  }

  function start(s, now = Date.now(), requestedDay = null) {
    if (active(s)) return active(s);
    const plan = build(s,now,requestedDay);
    if (!plan.steps.length) return null;
    s.v4.active = {...plan, id:makeId(), date:dateKey(new Date(now)), started:stamp(now),
      cursor:0, phase:'prep', deadline:null, left:null, logs:[], note:''};
    if(plan.context)s.v4.active.sessionProfile=applyContext(profile(s),plan.context);
    return s.v4.active;
  }

  function legacyPlan(s,date) {
    const source = s.sessions[date];
    if (!source) return null;
    const day = (dateFrom(date).getDay()+6)%7;
    const plan = TrainingLegacy.plan[day];
    const days = Math.round((Date.parse(date)-Date.parse(s.start))/86400000);
    const firstWeek = days < 7 && plan.type === 'Силовая';
    const steps = [];
    function append(x,i,group,total) {
      for (let set=1;set<=total;set++) steps.push({...x, i, group, set,total,
        target:x.seconds || Number(x.reps.match(/\d+/)?.[0] || 8),
        sides:/на (каждую|сторону)/.test(x.reps),
        checked:!!source.sets[i+':'+(set-1)]});
    }
    if (plan.type !== 'Отдых') TrainingLegacy.warm.forEach((x,i) => append(x,-i-1,'Разминка',1));
    plan.items.forEach((x,i) => append(x,i,plan.type === 'Отдых' ? 'Восстановление' : 'Основная часть',firstWeek ? Math.min(x.sets,2) : x.sets));
    return {day, title:plan.title, steps};
  }

  function resumeLegacy(s, date, now = Date.now()) {
    if (active(s) || !s.sessions[date] || s.sessions[date].finished) return null;
    const plan = legacyPlan(s,date);
    const steps = plan.steps.filter(x => !x.checked);
    s.v4.active = {...plan, steps:steps.length ? steps : plan.steps, id:makeId(), legacyDate:date, date,
      started:s.sessions[date].started || stamp(now), cursor:steps.length ? 0 : plan.steps.length,
      phase:steps.length ? 'prep' : 'summary', intensity:profile(s).intensity, counts:false,
      deadline:null, left:null, logs:[], note:s.sessions[date].note || ''};
    return s.v4.active;
  }

  const remaining = (a, now = Date.now()) => a.deadline == null
    ? Math.max(0,Math.ceil(a.left || 0)) : Math.max(0,Math.ceil((a.deadline - now)/1000));

  function expire(a,now = Date.now()) {
    if (a.deadline == null || remaining(a,now) > 0) return false;
    a.deadline = null;
    a.left = 0;
    return true;
  }

  function toggleTimer(a,now = Date.now()) {
    if (!['work','rest'].includes(a.phase) || !remaining(a,now)) return false;
    if (a.deadline != null) {
      a.left = remaining(a,now);
      a.deadline = null;
    } else a.deadline = now + a.left * 1000;
    return true;
  }

  function extend(a,seconds,now = Date.now()) {
    if (a.phase !== 'rest' || ![15,30].includes(seconds)) return false;
    const remainingMs = a.deadline == null ? remaining(a,now)*1000 : Math.max(0,a.deadline-now);
    a.left = Math.ceil(remainingMs/1000) + seconds;
    const wasPaused = a.release && a.deadline == null && remainingMs > 0;
    a.deadline = wasPaused ? null : now + remainingMs + seconds * 1000;
    a.restSeconds = Math.max(a.restSeconds || 0,a.left);
    return true;
  }

  function work(a,now = Date.now()) {
    if (a.phase !== 'prep') return false;
    const x = a.steps[a.cursor];
    if (a.release && a.logs.some(log=>log.id===x.id && log.reason==='Боль')) return false;
    a.phase = 'work';
    a.left = x.seconds || 0;
    a.deadline = x.seconds ? now + x.seconds * 1000 : null;
    return true;
  }

  function nextCursor(a) {
    let cursor=a.cursor+1;
    if(['4.7','5.0'].includes(a.release)){
      const painful=new Set(a.logs.filter(l=>l.reason==='Боль').map(l=>l.id));
      while(cursor<a.steps.length&&painful.has(a.steps[cursor].id))cursor++;
    }
    return cursor;
  }
  function next(a, now = Date.now(), force = false) {
    if (a.phase === 'summary' || a.phase === 'rest' && remaining(a,now) > 0 && !force) return false;
    a.cursor=nextCursor(a);
    a.phase = a.cursor >= a.steps.length ? 'summary' : 'prep';
    a.deadline = null;
    a.left = null;
    delete a.draftRep;
    delete a.draftKg;
    delete a.draftEffort;
    delete a.draftTechnique;
    delete a.draftReason;
    return true;
  }

  function mark(a, result, now = Date.now()) {
    const x = a.steps[a.cursor];
    if (!x || !(a.phase === 'work' || result.skipped && a.phase === 'prep')) return false;
    const target = x.target || x.seconds || Number(String(x.reps).match(/\d+/)?.[0]) || 8;
    const limit=x.calibration?30:x.seconds?3600:200;
    if (!result.skipped && (!Number.isInteger(result.value) || result.value < (a.release && result.reason ? 0 : 1) || result.value > limit
      || result.kg != null && (!Number.isFinite(result.kg) || result.kg < 0 || result.kg > 200))) return false;
    a.logs.push({...(a.release ? {reason:result.reason || '',prescribedKg:x.kg ?? null,block:x.block || (x.group==='Основная часть'?'work':null),skillTrack:x.skillTrack===true,calibration:x.calibration===true,bandType:x.bandType||null} : {}),...(a.release==='5.0'?{tempo:x.tempo||null,quantity:x.quantity??null,reduced:!!x.reduced}:{}),cursor:a.cursor,id:x.id,name:x.name,set:x.set,side:x.side, sides:x.sides,
      rep:!x.seconds && !result.skipped ? result.value : null, actualSeconds:x.seconds && !result.skipped ? result.value : null,
      kg:result.kg ?? null, target, effort:result.effort || '', technique:result.technique === true,
      skipped:result.skipped === true, seconds:x.seconds || 0, at:stamp(now)});
    if(x.calibration&&!result.skipped&&result.technique===true&&!result.reason){
      const n=calibrationTarget(result.value,a.intensity||a.mode||'medium');
      for(let i=a.cursor+1;i<a.steps.length;i++){const y=a.steps[i];if(y.id===x.id&&y.slot===x.slot&&y.kg===x.kg&&!y.calibration){a.steps[i]={...y,target:n,progression:'Скорректировано по контрольному подходу в этой тренировке.'};}}
    }
    let extraRest=0;
    if(['4.7','5.0'].includes(a.release)&&x.block==='work'&&!x.calibration&&result.reason!=='Боль'&&!['neck','grip'].includes(items[x.id]?.family)){
      const lower=['Техника','Тяжело'].includes(result.reason)||result.effort==='Тяжело'||!result.skipped&&result.value<target;
      if(lower){
        extraRest=30;
        const n=Math.max(1,Math.min(target-1,result.skipped?target-1:result.value));
        for(let i=a.cursor+1;i<a.steps.length;i++){
          const y=a.steps[i];if(y.id!==x.id||y.slot!==x.slot||y.kg!==x.kg)continue;
          const v=Math.min(y.target,n);a.steps[i]={...y,target:v,seconds:y.seconds?v*(y.sides?2:1):0,rest:y.rest+30,reduced:true,progression:'Цель уменьшена; отдых увеличен после тяжёлого или неполного подхода.'};
        }
      }
    }
    const rest = ((a.release ? restAfter(a.steps,a.cursor) : x.rest) || (!x.id && x.group === 'Основная часть' ? 60 : 0))+extraRest;
    if (rest && a.cursor + 1 < a.steps.length && (!result.skipped || a.phase === 'work')) {
      a.phase = 'rest';
      a.restSeconds = rest;
      a.left = rest;
      a.deadline = now + rest * 1000;
    } else next(a,now);
    return true;
  }

  function finish(s, completed, now = Date.now()) {
    const a = active(s);
    if (!a || completed && a.phase !== 'summary') return false;
    if (completed && !a.logs.some(l => !l.skipped && (a.release && a.kind === 'strength' ? a.steps[l.cursor]?.block === 'work' : !['Разминка','Заминка'].includes(a.steps[l.cursor]?.group)))
      && !a.legacyDate) return false;
    a.finished = completed;
    a.finishedAt = stamp(now);
    a.duration = Math.max(0,Math.round((now - Date.parse(a.started))/60000)) || 0;
    if (a.legacyDate) {
      const entry = s.sessions[a.legacyDate];
      for (const log of a.logs.filter(l => !l.skipped)) {
        const x = a.steps[log.cursor];
        entry.sets[x.i+':'+(x.set-1)] = true;
        const entryValue = log.rep ?? log.actualSeconds;
        if (entryValue != null) {
          const value = String(entryValue) + (log.seconds ? ' сек' : ' повт.') + (log.kg ? ' / '+log.kg+' кг' : '');
          entry.values[x.i] = [entry.values[x.i],value].filter(Boolean).join(' · ');
        }
      }
      entry.note = a.note;
      if (completed) Object.assign(entry,{finished:true,finishedAt:a.finishedAt});
      s.v4.active = null;
    } else {
      const store = s.v2?.active === a ? s.v2 : s.v4;
      store.records.push(a);
      store.active = null;
    }
    return true;
  }

  function alternatives(s, a, now = Date.now()) {
    const x = a.steps[a.cursor];
    if (a.release) {
      if (!['prep','work'].includes(a.phase) || x?.calibration || !x?.slot || !moves[x.slot]) return [];
      const p = {...(a.sessionProfile||profile(s)),intensity:a.intensity}, history = records(s);
      return moves[x.slot][1].filter(id=>id!==x.id && available(items[id],p,now,history)
        && !a.logs.some(l=>l.id===id && l.reason==='Боль')
        && prerequisites(id,p,history,now)
        && (id !== 'grip-close' || !a.logs.some(l=>l.id===id && !l.skipped))).map(id=>{
        const one = dose(items[id],p,history,x.rest,'work',x.slot,x.sets,x.reduced?Math.min(x.target,items[id].base):undefined,now);
        if(x.reduced){one.reduced=true;if(one.reserve)one.reserve='4+';}
        let gripUsed = false;
        const steps = a.steps.flatMap((y,i)=>{
          if (i < a.cursor || y.id !== x.id || y.slot !== x.slot) return [y];
          if (id === 'grip-close') {
            if (gripUsed) return [];
            gripUsed = true;
            return [{...y,...one,set:1,total:1,sets:1}];
          }
          return [{...y,...one}];
        });
        return {id,steps,over:a.limit == null ? 0 : Math.max(0,estimate(steps)-a.limit)};
      });
    }
    if (a.phase !== 'prep' || !x?.slot || !own(slots,x.slot) || !items[x.id]) return [];
    const p = profile(s);
    const history = records(s);
    const intensity = own(levels,a.intensity) ? a.intensity : 'medium';
    const options = [...new Set([...slots[x.slot], ...Object.values(items)
      .filter(y => y.family === items[x.id].family && y.pose).map(y => y.id)])];
    return options.filter(id => id !== x.id && available(items[id],p,now,history)).flatMap(id => {
      const one = prescription(items[id],p,intensity,history,clamp(Number(s.settings?.rest)||60,60,120),x.group,x.slot,false);
      const steps = a.steps.slice();
      for (let i = a.cursor; i < steps.length && steps[i].id === x.id && steps[i].slot === x.slot; i++) {
        steps[i] = {...steps[i], ...one};
      }
      return estimate(steps) <= (a.limit || 1800) ? [{id,steps}] : [];
    });
  }
  function prep(a) {
    a.phase='prep';
    a.deadline=null;
    a.left=null;
    for (const key of ['draftRep','draftKg','draftEffort','draftTechnique','draftReason']) delete a[key];
    return true;
  }
  function resetWork(a) {
    return a.phase === 'work' && !!a.steps[a.cursor]?.seconds && prep(a);
  }
  // Only recorded positive work is counted; plans, warmups and skipped sets are not work.
  const muscleLabels={chest:'Грудь',shoulders:'Плечи',back:'Спина',triceps:'Трицепсы',biceps:'Бицепсы',legs:'Ноги и ягодицы',calves:'Икры',core:'Пресс и корпус',grip:'Хват и предплечья',neck:'Шея',traps:'Трапеции',other:'Другое'};
  function muscleGroup(item,step) {
    const slot=step?.slot,id=item?.id;
    if(id==='db-shrug')return 'traps';if(item?.family==='neck')return 'neck';if(['raise','reverse-fly','band-open','prone-w','prone-t','prone-y','pike','pike-knee'].includes(id))return 'shoulders';
    if(slot==='triceps'||['close-press','close-push','close-knee','kickback'].includes(id))return 'triceps';
    if(slot==='curl'||['curl','hammer','band-curl','self-curl'].includes(id))return 'biceps';
    if(slot==='shoulders')return 'shoulders';
    return ({push:'chest',overhead:'shoulders',pull:'back',arms:'other',squat:'legs',lunge:'legs',hinge:'legs',calf:'calves',core:'core',support:'core',grip:'grip'})[item?.family]||'other';
  }
  function secondaryMuscles(item,primary){
    const map={push:['chest','shoulders','triceps','core'],overhead:['shoulders','triceps','core'],pull:['back','biceps','shoulders'],squat:['legs','core'],lunge:['legs','core'],hinge:['legs','core'],support:['core','shoulders','triceps']};
    const only={raise:[],'reverse-fly':['back'],'band-open':['back'],'prone-w':['back'],'prone-t':['back'],'prone-y':['back'],'db-shrug':['grip'],'pike':['triceps'],'pike-knee':['triceps']};
    return (only[item.id]||map[item.family]||[]).filter(g=>g!==primary);
  }
  function activityRows(s,now=Date.now()) {
    const today=dateKey(new Date(now));
    return records(s).flatMap(rec=>{
      const date=goodDate(rec.date)?rec.date:goodDate(String(rec.finishedAt||'').slice(0,10))?String(rec.finishedAt).slice(0,10):null;
      if(!date||date>today)return [];
      return (rec.logs||[]).flatMap(l=>{
        const step=rec.steps?.[l.cursor];
        const item=items[historicalId(l,step)];
        if(!item||l.skipped)return [];
        const block=l.block||step?.block||(step?.group==='Основная часть'&&['push','overhead','pull','arms','squat','lunge','hinge','calf','core','support','grip'].includes(item.family)?'work':null);
        const seconds=Number(l.actualSeconds), reps=Number(l.rep);
        const timed=item.unit==='sec',value=timed?seconds:reps;
        if(!Number.isFinite(value)||value<=0)return [];
        const at=Date.parse(l.at||'');if(Number.isFinite(at)&&at>now)return [];
        const actualDate=Number.isFinite(at)?dateKey(new Date(at)):date;
        const kg=l.kg==null||String(l.kg).trim()===''?null:Number(l.kg);
        if(kg!==null&&(!Number.isFinite(kg)||kg<0))return [];
        const group=muscleGroup(item,step);
        return [{date:actualDate,at:Number.isFinite(at)?at:Date.parse(date),id:item.id,name:item.name,block,group,secondary:secondaryMuscles(item,group),calibration:l.calibration===true||step?.calibration===true,value,timed,side:l.side||step?.side||null,sides:!!(l.sides??step?.sides??item.sides),kg,quantity:l.quantity??step?.quantity??null,tempo:l.tempo||step?.tempo||null,bandType:l.bandType||step?.bandType||null,skillTrack:l.skillTrack===true||step?.skillTrack===true,release:rec.release||'',technique:l.technique===true,reason:l.reason||'',effort:l.effort||'',finished:rec.finished===true}];
      });
    });
  }
  function periodStart(now,offset=0) {
    const d=new Date(now);d.setDate(d.getDate()-(d.getDay()+6)%7+offset*7);return dateKey(d);
  }
  function weekReport(s,now=Date.now(),offset=0) {
    const from=periodStart(now,offset),until=periodStart(now,offset+1),today=dateKey(new Date(now));
    const within=d=>goodDate(d)&&d>=from&&d<until&&d<=today;
    const rows=activityRows(s,now).filter(x=>within(x.date)),work=rows.filter(x=>x.block==='work');
    const completed=records(s).filter(x=>x.finished&&within(x.date)&&!(recordTime(x)>now));
    const legacy=Object.entries(s.sessions||{}).filter(([d,x])=>x.finished&&within(d));
    const dates=new Set([...rows.map(x=>x.date),...completed.map(x=>x.date),...legacy.map(([d])=>d)]);
    const strengthDates=new Set(work.map(x=>x.date));
    const muscles=Object.fromEntries(Object.keys(muscleLabels).map(g=>[g,work.filter(x=>x.group===g).length]));
    const secondary=Object.fromEntries(Object.keys(muscleLabels).map(g=>[g,work.filter(x=>x.secondary.includes(g)).length]));
    const weight=s.weight.filter(x=>within(x.date));
    const time=block=>rows.filter(x=>x.block===block&&x.timed).reduce((n,x)=>n+x.value*(x.sides?2:1),0);
    return {from,until,days:dates.size,completed:completed.length+legacy.length,workSets:work.length,muscles,secondary,strengthDays:strengthDates.size,boxingSeconds:rows.filter(x=>x.block==='skill'&&items[x.id]?.family==='box'&&x.timed).reduce((n,x)=>n+x.value*(x.sides?2:1),0),stretchSeconds:time('stretch'),recoverySessions:completed.filter(x=>x.kind==='recovery'||x.kind==='mobility').length,weightCount:weight.length,meanWeight:weight.length?weight.reduce((n,x)=>n+x.kg,0)/weight.length:null,hardSets:work.filter(x=>x.effort==='Тяжело').length,painSets:work.filter(x=>x.reason==='Боль').length,legacyCount:legacy.length,unclassified:rows.filter(x=>!x.block).length};
  }
  function exerciseTrend(s,id,now=Date.now()) {
    const rows=activityRows(s,now).filter(x=>x.id===id&&x.block==='work'&&x.technique&&!x.reason&&!x.calibration).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
    const last=rows.at(-1);if(!last)return null;
    const comparable=rows.filter(x=>x.kg===last.kg&&x.quantity===last.quantity&&x.timed===last.timed&&x.sides===last.sides&&x.side===last.side&&x.tempo===last.tempo&&x.bandType===last.bandType);
    const byDate=new Map();for(const x of comparable)byDate.set(x.date,Math.max(byDate.get(x.date)||0,x.value));
    return {id,kg:last.kg,quantity:last.quantity,timed:last.timed,side:last.side,sides:last.sides,tempo:last.tempo,bandType:last.bandType,points:[...byDate].map(([date,value])=>({date,value}))};
  }
  const goalSpecs={push:{name:'Обычные отжимания',unit:'повт.',default:30,max:200},plank:{name:'Планка на локтях',unit:'сек',default:120,max:600},boxing:{name:'Боксёрский раунд',unit:'сек',default:180,max:600},hollow:{name:'Hollow body',unit:'сек',default:30,max:120},angle:{name:'Подготовительный уголок',unit:'сек',default:20,max:120}};
  function personalGoals(s) {
    const g=s.v4.goals||{};return Object.fromEntries(Object.entries(goalSpecs).map(([id,spec])=>[id,Number.isInteger(g[id])&&g[id]>=1&&g[id]<=spec.max?g[id]:spec.default]));
  }
  function saveGoals(s,values) {
    if(!Object.entries(goalSpecs).every(([id,g])=>Number.isInteger(values[id])&&values[id]>=1&&values[id]<=g.max))return false;
    s.v4.goals={...values};return true;
  }
  function goalProgress(s,now=Date.now()) {
    const rows=activityRows(s,now).filter(x=>x.technique&&!x.reason),goals=personalGoals(s);
    const find=(id,block)=>Math.max(0,...rows.filter(x=>x.id===id&&x.block===block).map(x=>x.value));
    const best={push:find('push','work'),plank:find('plank','work'),boxing:Math.max(0,...rows.filter(x=>x.block==='skill'&&items[x.id]?.family==='box'&&x.timed&&(!/^(?:4\.[4-9](?:\.|$)|5\.)/.test(x.release)||x.skillTrack)).map(x=>x.value)),hollow:Math.max(find('hollow','skill'),find('hollow','work')),angle:find('tuck-support','skill')};
    return Object.entries(goalSpecs).map(([id,g])=>({id,...g,target:goals[id],best:best[id]}));
  }
    return {wellness,saveWellness,massTrend,measurementLabels,foodLabels,dailyContext,saveContext,sorenessGroups,historicalId,legacyBaseline,blockedPain,clearedPain,priorityLabels,normalizePriorities,daysFor,autoRest,muscleLabels,activityRows,weekReport,exerciseTrend,goalSpecs,personalGoals,saveGoals,goalProgress,skillResults,skillDose,skillGoals,splitMeasurements,saveSplit,adaptiveDose,exerciseHistory,prep,resetWork,restAfter,poseVerified:id=>verified.has(id),groups,modeName,breakdown,key,rollbackKey,levels,programs,defaults,backupDefaults,dateKey,dateFrom,goodDate,minute,
    migrate,profile,active,records,position,available,lastSets,build,estimate,start,legacyPlan,resumeLegacy,
    remaining,expire,toggleTimer,extend,work,next,nextCursor,mark,finish,alternatives,makeId};
})();
