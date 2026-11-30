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
      ['Жим, опора и корпус', 'support', 'push', 'push-extra', 'core'],
      ['Ноги и работа ног', 'balance', 'footwork', 'squat', 'split', 'hinge'],
      ['Бокс и стабильность', 'stance', 'straight', 'round', 'side-core'],
      ['Спина и хват', 'pull', 'upper-back', 'grip', 'shoulder'],
      ['Всё тело и контроль', 'support', 'squat', 'push', 'pull', 'hinge'],
      ['Лёгкая техника', 'stance', 'footwork', 'defence', 'shoulder'],
      ['Восстановление', 'mobility', 'shoulder', 'ankle', 'breath'],
    ]},
    strength: {name:'Масса', days:[
      ['Грудь и плечи', 'push', 'push-extra', 'pull'],
      ['Ноги и ягодицы', 'squat', 'split', 'hinge', 'calf'],
      ['Спина и хват', 'pull', 'upper-back', 'grip'],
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
    core: {name:'Корпус', days:[
      ['Устойчивый корпус', 'core', 'side-core', 'support', 'hinge'],
      ['Контроль таза', 'side-core', 'core', 'balance', 'hinge'],
      ['Разгрузка', 'mobility', 'shoulder', 'breath'],
    ]},
    mobility: {name:'Мобильность', days:[
      ['Плечи, кисти и спина', 'shoulder', 'wrist', 'mobility', 'breath'],
      ['Таз, стопы и баланс', 'balance', 'ankle', 'mobility', 'breath'],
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
    program:'hybrid', intensity:'medium', readiness:'ready', level:1, quiet:true, minutes:30,
    floor:true, steps:true, reach:true, avoid:[], gear:defaultGear, weights:[5,5],
    bandType:'loop', bandKg:10, gripperKg:45, gripReady:false, additional:'',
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
      program:own(programs,p.program) ? p.program : 'hybrid',
      intensity:own(levels,p.intensity) ? p.intensity : 'medium',
      readiness:['ready','tired','recovery'].includes(p.readiness) ? p.readiness : 'ready',
      weights:Array.isArray(p.weights) ? p.weights.filter(x => Number.isFinite(x) && x > 0 && x <= 200).slice(0,8) : [],
      avoid:Array.isArray(p.avoid) ? p.avoid : [],
      minutes:clamp(Number(p.minutes)||30,10,30), level:p.level === 2 ? 2 : 1,
    };
  }

  function position(s, program) {
    const days = programs[program].days;
    const count = s.v4.records.filter(r => r.finished && r.program === program && r.counts !== false).length
      + (program === 'hybrid' ? (s.v2?.records || []).filter(r => r.finished).length : 0);
    return {day:count % days.length, cycle:Math.floor(count / days.length) + 1};
  }

  function available(x, p, now, history = []) {
    if (!x || !x.gear.every(g => p.gear[g]) || x.level > p.level || p.quiet && x.noise !== 'quiet'
      || x.restrictions.some(r => p.avoid.includes(r)) || x.room === 'floor' && !p.floor
      || x.room === 'step' && !p.steps || (x.room === 'reach' || x.reach) && !p.reach) return false;
    if (x.gear.includes('dumbbell') && (p.weights.length < (x.quantity || 1)
      || x.quantity === 2 && !p.weights.some((kg,i) => p.weights.indexOf(kg) !== i))) return false;
    if (x.gear.includes('band') && (!x.bandTypes?.includes(p.bandType) || !(p.bandKg > 0 && p.bandKg <= 100))) return false;
    if (x.gear.includes('gripper') && (!p.gripReady || !(p.gripperKg > 0 && p.gripperKg <= 200)
      || history.some(r => r.logs.some(l => l.id === x.id && !l.skipped
      && (!Number.isFinite(Date.parse(l.at)) || now - Date.parse(l.at) < 48 * 3600000))))) return false;
    return true;
  }

  function lastSets(history, id) {
    return history.flatMap(r => r.logs).filter(l => l.id === id && !l.skipped)
      .sort((a,b) => String(b.at).localeCompare(String(a.at)));
  }

  function trainingLoad(x, p) {
    if (x.gear.includes('dumbbell')) {
      const matching = p.weights.filter((kg,i) => p.weights.indexOf(kg) !== i);
      return Math.min(...(x.quantity === 2 ? matching : p.weights));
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

  function estimate(steps) {
    return steps.reduce((total, x, i) => total + (x.seconds || x.target * (x.cadence || 4) * (x.sides ? 2 : 1))
      + (i < steps.length - 1 ? x.rest || 0 : 0) + 8, 0);
  }

  function build(s, now = Date.now()) {
    const p = profile(s);
    const {day,cycle} = position(s,p.program);
    const scheduled = programs[p.program].days[day];
    const recovery = p.readiness === 'recovery' || isRecovery(scheduled);
    const [title,...focus] = p.readiness === 'recovery' && !isRecovery(scheduled) ? programs.mobility.days[2] : scheduled;
    const intensity = p.readiness === 'ready' && !recovery && !(p.program === 'hybrid' && day === 5) ? p.intensity : 'easy';
    const history = records(s);
    const usable = id => available(items[id],p,now,history);
    const rest = clamp(Number(s.settings?.rest)||60,60,120);
    const main = recovery ? 'Восстановление' : 'Основная часть';
    const limit = p.minutes * 60;
    const steps = [];
    const missing = [];
    function phase(id, group, seconds) {
      if (!usable(id)) return;
      steps.push({...prescription(items[id],p,intensity,history,rest,group,null,false), set:1,total:1,sets:1,seconds,target:seconds,rest:0});
    }
    phase('march','Разминка',180);
    phase('shoulder-roll','Разминка',60);
    phase('wrist-roll','Разминка',60);
    const warmLength = steps.length;
    phase('cool-walk','Заминка',180);
    phase('breathing','Заминка',120);
    const cool = steps.splice(warmLength);
    const reps = [];
    for (const slot of focus) {
      let options = slots[slot];
      if (slot === 'push' && intensity === 'hard') options = ['pause-push',...options];
      if (slot === 'push' && intensity === 'easy') options = ['wall-push','incline-push','knee-push','floor-press','push'];
      if (slot === 'squat' && intensity === 'hard') options = ['pause-squat',...options];
      if (slot === 'round' && (day+cycle)%2 === 0) options = ['shadow',...options];
      const id = options.find(id => usable(id) && !reps.some(q => q.id === id));
      if (!id) {
        missing.push(slot);
        continue;
      }
      reps.push(prescription(items[id],p,intensity,history,rest,main,slot,reps.length < 2));
    }
    // Retain one set per selected movement before investing the remaining time in volume.
    const counts = reps.map(() => 1);
    function flatten() {
      return reps.flatMap((x,i) => Array.from({length:counts[i]},(_,j) => ({
        ...x, set:j+1, total:counts[i],
      })));
    }
    while (reps.length && estimate([...steps,...flatten(),...cool]) > limit) {
      missing.push(reps.pop().slot);
      counts.pop();
    }
    if (!reps.length) {
      let seconds = Math.min(180, Math.max(30, limit - estimate([...steps,...cool])-8));
      return {title:'Облегчённое восстановление', program:p.program, intensity:'easy', day,cycle,
        counts:recovery, missing, steps:[...steps.slice(0,1), {...prescription(items.breathing,p,'easy',[],rest,'Восстановление','breath',false),
          seconds,target:seconds,set:1,total:1,rest:0}], limit};
    }
    for (let round = 2; round <= 6; round++) {
      for (let i = 0; i < counts.length; i++) {
        const x = reps[i];
        const lowImpact = ['box','support','balance','mobility'].includes(items[x.id].family) || x.id === 'breathing';
      const max = recovery ? (x.id === 'breathing' ? 3 : 4) : lowImpact ? (p.program === 'boxing' ? 4 : 2) : x.sets;
        if (round > max || counts[i] !== round - 1) continue;
        if (round > x.sets && estimate([...steps,...flatten(),...cool]) >= 1200) continue;
        counts[i]++;
        if (estimate([...steps,...flatten(),...cool]) > limit) counts[i]--;
      }
    }
    return {title, program:p.program, intensity, day,cycle, counts:p.readiness !== 'recovery' || isRecovery(scheduled),
      missing, steps:[...steps,...flatten(),...cool], limit};
  }

  function start(s, now = Date.now()) {
    if (active(s)) return active(s);
    const plan = build(s,now);
    s.v4.active = {...plan, id:makeId(), date:dateKey(new Date(now)), started:stamp(now),
      cursor:0, phase:'prep', deadline:null, left:null, logs:[], note:''};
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
    a.deadline = now + remainingMs + seconds * 1000;
    a.restSeconds = Math.max(a.restSeconds || 0,a.left);
    return true;
  }

  function work(a,now = Date.now()) {
    if (a.phase !== 'prep') return false;
    const x = a.steps[a.cursor];
    a.phase = 'work';
    a.left = x.seconds || 0;
    a.deadline = x.seconds ? now + x.seconds * 1000 : null;
    return true;
  }

  function next(a, now = Date.now(), force = false) {
    if (a.phase === 'summary' || a.phase === 'rest' && remaining(a,now) > 0 && !force) return false;
    a.cursor++;
    a.phase = a.cursor >= a.steps.length ? 'summary' : 'prep';
    a.deadline = null;
    a.left = null;
    delete a.draftRep;
    delete a.draftKg;
    delete a.draftEffort;
    delete a.draftTechnique;
    return true;
  }

  function mark(a, result, now = Date.now()) {
    const x = a.steps[a.cursor];
    if (!x || !(a.phase === 'work' || result.skipped && a.phase === 'prep')) return false;
    const target = x.target || x.seconds || Number(String(x.reps).match(/\d+/)?.[0]) || 8;
    const limit = x.seconds ? 3600 : 200;
    if (!result.skipped && (!Number.isInteger(result.value) || result.value < 1 || result.value > limit
      || result.kg != null && (!Number.isFinite(result.kg) || result.kg < 0 || result.kg > 200))) return false;
    a.logs.push({cursor:a.cursor,id:x.id,name:x.name,set:x.set,side:x.side, sides:x.sides,
      rep:!x.seconds && !result.skipped ? result.value : null, actualSeconds:x.seconds && !result.skipped ? result.value : null,
      kg:result.kg ?? null, target, effort:result.effort || '', technique:result.technique === true,
      skipped:result.skipped === true, seconds:x.seconds || 0, at:stamp(now)});
    const rest = x.rest || (!x.id && x.group === 'Основная часть' ? 60 : 0);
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
    if (completed && !a.logs.some(l => !l.skipped && !['Разминка','Заминка'].includes(a.steps[l.cursor]?.group))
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
  return {key,rollbackKey,levels,programs,defaults,backupDefaults,dateKey,dateFrom,goodDate,minute,
    migrate,profile,active,records,position,available,lastSets,build,estimate,start,legacyPlan,resumeLegacy,
    remaining,expire,toggleTimer,extend,work,next,mark,finish,alternatives,makeId};
})();
