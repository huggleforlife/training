(() => {
  const T = Training, C = TrainingCatalog, P = TrainingPoses;
  const app = document.querySelector('#app'), nav = document.querySelector('#nav'), status = document.querySelector('#status');
  const e = value => String(value ?? '').replace(/[&<>"']/g,ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
  })[ch]);
  const option = (value,label,selected) => `<option value="${e(value)}"${value === selected ? ' selected' : ''}>${e(label)}</option>`;
  const action = (name,label,style='',value='',extra='') => `<button type="button" class="${style}" data-act="${name}" data-value="${e(value)}" ${extra}>${label}</button>`;
  const fmt = seconds => `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  const dateLabel = date => T.goodDate(date) ? T.dateFrom(date).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}) : '';
  const tabs = [['home','Тренировка'],['library','Библиотека'],['progress','Прогресс'],['profile','Профиль']];
  const paths = {
    home:'M3 12 12 4l9 8M5 11v9h14v-9m-10 9v-5h6v5',
    library:'M4 5h7v15H4zM13 5l4-1 4 14-4 1zM6 9h3',
    progress:'M4 19h16M7 15v-4m5 4V8m5 7V4',
    profile:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2z',
  };
  const gearIcons = {body:'◎', mat:'▤', dumbbell:'⇹', band:'∿', gripper:'✊', bar:'⊤', parallettes:'Π', support:'▰', wall:'▧',towel:'▱'};
  const limits = {neck:'Шея',wrist:'Кисти', shoulder:'Плечи', knee:'Колени', back:'Спина', balance:'Равновесие'};
  const effort = ['', 'Легко', 'В самый раз', 'Тяжело'];
  const disciplines = Object.entries(T.programs).filter(([id]) => id !== 'hybrid');
  const filters = {q:'',tag:'',muscle:'',gear:'',level:''};
  let selectedDay=null;
  let tab='home', state, seenRaw, saveBlocked=false, storageMessage='', waiting, registration, audio;
  let alternate = false, progressExercise = '';
  let playing = null;

  try {
    seenRaw = localStorage.getItem(T.key);
    state = T.migrate(seenRaw === null ? null : JSON.parse(seenRaw));
    const migrated = JSON.stringify(state);
    if (seenRaw && migrated !== seenRaw && !JSON.parse(seenRaw).v4) {
      if (localStorage.getItem(T.rollbackKey) === null) localStorage.setItem(T.rollbackKey,seenRaw);
      localStorage.setItem(T.key,migrated);
      seenRaw = migrated;
    }
  } catch {
    state ||= T.migrate(null);
    saveBlocked = true;
    storageMessage='Дневник недоступен для записи. Скачай исходные данные или восстанови копию в профиле.';
  }
  function commit(candidate) {
    try {
      if (saveBlocked) throw Error(storageMessage);
      if (localStorage.getItem(T.key) !== (seenRaw ?? null)) throw Error('Дневник изменился в другой вкладке. Перезагрузи страницу, чтобы продолжить.');
      const raw = JSON.stringify(candidate);
      localStorage.setItem(T.key,raw);
      seenRaw = raw;
      state = candidate;
      return true;
    } catch (err) {
      storageMessage = err.message || 'Не удалось сохранить дневник.';
      paintStatus();
      return false;
    }
  }
  function change(fn) {
    const candidate = JSON.parse(JSON.stringify(state));
    const result = fn(candidate,T.active(candidate));
    return result !== false && commit(candidate);
  }
  function announce(message) {
    storageMessage = message;
    paintStatus();
  }
  function paintStatus() {
    status.hidden = !storageMessage && !waiting;
    status.innerHTML = (storageMessage ? `<span>${e(storageMessage)}</span>` : '') +
      (waiting ? action('update','Обновить приложение','secondary') : '');
  }
  function paint(target = tab, focus = true) {
    stopDemonstration();
    tab = target;
    const focusId = !focus ? document.activeElement?.id : '';
    if (focus) {
      window.scrollTo(0,0);
      app.focus({preventScroll:true});
    }
    app.innerHTML = ({home,plan:sessionPreview,workout,library,progress,profile,legacy})[tab]();
    nav.innerHTML = tabs.map(([id,name]) => {
      const selected = tab === id || ['workout','plan'].includes(tab) && id === 'home' || tab === 'legacy' && id === 'progress';
      return action('tab',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>${name}`,
        selected ? 'nav-item selected' : 'nav-item',id,selected ? 'aria-current="page"' : '');
    }).join('');
    document.body.classList.toggle('in-workout',tab === 'workout');
    app.querySelectorAll('canvas[data-pose]').forEach(paintPose);
    paintStatus();
    if (focusId) document.getElementById(focusId)?.focus({preventScroll:true});
  }

  function pill(label) { return `<span class="pill">${e(label)}</span>`; }
  function heading(kicker,title) { return `<header class="page-title"><span class="eyebrow">${kicker}</span><h1>${title}</h1></header>`; }
  function dashboardActive(a) {
    const now=T.build(state);
    const restNotice=!now.steps.length&&now.context&&['dizzy','ill','pain'].some(k=>now.context[k])||now.context?.food==='none';
    return `<section class="hero active-hero"><p class="eyebrow">ЗАНЯТИЕ СОХРАНЕНО</p><h1>${e(title(a))}</h1>
      <p>Шаг ${Math.min(a.cursor+1,a.steps.length)} из ${a.steps.length} · ${dateLabel(a.date)}</p>
      ${restNotice?'<p class="callout">Сегодня лучше отдохнуть. Сохранённое занятие можно открыть позже.</p>':''}
      ${action('resume','Продолжить тренировку <span>↗</span>','primary full')}
      ${!a.release ? action('restart-old','Сохранить и начать по новому плану','secondary full') : ''}${a.release&&!a.logs.length&&a.phase==='prep'?action('rebuild-active','Пересобрать по текущему профилю','secondary full'):''}</section>`;
  }
  function title(a) {
    return a.title || TrainingLegacy.plan[a.day]?.title || 'Тренировка прежней версии';
  }
  function calendarStats(completed) {
    const dates=new Set([...completed.map(r=>r.date),...Object.entries(state.sessions).filter(([,r])=>r.finished).map(([d])=>d)].filter(T.goodDate));
    const today=new Date(), key=T.dateKey(today);let streak=0,d=new Date(today);
    if(!dates.has(key))d.setDate(d.getDate()-1);while(dates.has(T.dateKey(d))){streak++;d.setDate(d.getDate()-1);}
    const monday=new Date(today);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
    const week=Array.from({length:7},(_,i)=>{const x=new Date(monday);x.setDate(x.getDate()+i);const k=T.dateKey(x);return '<div class="calendar-day'+(dates.has(k)?' done':'')+(k===key?' today':'')+'"><small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small><b>'+x.getDate()+'</b><span>'+(dates.has(k)?'✓':'·')+'</span></div>';}).join('');
    return '<section class="card calendar"><div class="line between"><h2>Твоя неделя</h2><small class="muted">Завершённые занятия</small></div><div class="calendar-grid">'+week+'</div><div class="calendar-stats"><div><small>Серия дней</small><strong>'+streak+'</strong></div><div><small>Дней с тренировками</small><strong>'+dates.size+'</strong></div><div><small>Всего занятий</small><strong>'+(completed.length+Object.values(state.sessions).filter(r=>r.finished).length)+'</strong></div></div></section>';
  }
  function checkIn(plan) {
    const c=plan.context||{soreness:[],equipment:[],weights:[]};
    const checks={lowSleep:'Мало сна',lowEnergy:'Мало сил',lowWater:'Мало воды',ill:'Недомогание',dizzy:'Головокружение или выраженная слабость',pain:'Боль',quiet:'Нужна тишина',noFloor:'Нет места на полу',noSteps:'Нет места для шагов',noReach:'Мало места для рук'};
    const options=(entries,value)=>entries.map(([key,label])=>`<option value="${key}" ${key===value?'selected':''}>${label}</option>`).join('');
    const check=(name,label,checked,value='on')=>`<label class="check"><input type="checkbox" name="${name}" value="${value}" ${checked?'checked':''}> ${label}</label>`;
    return `<details class="card check-in"><summary><b>Условия на сегодня</b><small>${plan.context?'Изменить отметки':'По желанию · обычный ориентир 30 мин'}</small></summary>
      <form data-form="context">
        <div class="context-grid">
          <label>Время сегодня<select name="time-choice">${options([['','Без лимита'],...[10,15,20,30,45,60].map(n=>[String(n),n+' мин']),['custom','Своё время']], !c.minutes?'':[10,15,20,30,45,60].includes(c.minutes)?String(c.minutes):'custom')}</select></label>
          <label>Своё время, 10–130 мин<input name="minutes" type="number" min="10" max="130" inputmode="numeric" value="${c.minutes??''}"></label>
          <label>Где тренируешься<select name="location">${options([['home','Дома'],['hotel','В поездке · свой вес'],['temporary','В поездке · свой инвентарь']],c.location||'home')}</select></label>
          <label>Доступ к еде сегодня<select name="food">${options([['unknown','Не указано'],['adequate','Достаточно'],['little','Мало'],['none','Нет']],c.food||'unknown')}</select></label>
        </div>
        <fieldset><legend>Самочувствие и пространство</legend><div class="context-grid">${Object.entries(checks).map(([k,label])=>check(k,label,c[k])).join('')}</div></fieldset>
        <details><summary>Крепатура по группам</summary><div class="context-grid">${Object.entries(T.sorenessGroups).map(([k,label])=>check('soreness',label,c.soreness.includes(k),k)).join('')}</div></details>
        <details ${c.location==='temporary'?'open':''}><summary>Инвентарь в поездке</summary><p class="muted">Учитывается при выборе «В поездке · свой инвентарь».</p>
        <div class="context-grid">${['dumbbell','band','mat'].map(k=>check('equipment',C.equip[k],c.equipment.includes(k),k)).join('')}
        <label>Вес каждой гантели, кг<input name="weights" value="${e(c.weights.join('; '))}" placeholder="5; 5"></label>
        <label>Тип резины<select name="bandType">${options([['','Не указан'],...Object.entries(bandTypes)],c.bandType||'')}</select></label>
        <label>Номинал резины, кг<input name="bandKg" type="number" min="1" max="100" step="any" value="${c.bandKg??''}"></label></div></details>
        <button type="submit" class="primary full">Применить на сегодня</button>
        ${plan.context?action('clear-context','Сбросить условия на сегодня','text'):''}
      </form></details>`;
  }
  function appliedContext(plan) {
    return plan.applied?.length ? '<section class="card"><h2>Что изменилось сегодня</h2>'+plan.applied.map(x=>'<p class="callout">'+e(x)+'</p>').join('')+'</section>' : '';
  }
  function home() {
    const p=T.profile(state),a=T.active(state),today=T.build(state),program={...T.programs[p.program],days:T.daysFor(p)},completed=T.records(state).filter(r=>r.finished),last=state.weight.at(-1);
    const pending=Object.entries(state.sessions).filter(([,v])=>!v.finished&&(v.started||Object.keys(v.sets).length||Object.keys(v.values).length)).sort(([x],[y])=>y.localeCompare(x));
    const recent=completed.some(r=>{const elapsed=Date.now()-Date.parse(r.finishedAt||r.started);return elapsed>=0&&elapsed<24*3600000;});
    return heading('ТВОЯ ПОДГОТОВКА','Тренировки')+
      (a?dashboardActive(a):'<section class="hero"><div class="hero-content"><p class="eyebrow">'+e(program.name)+' · СЛЕДУЮЩЕЕ ЗАНЯТИЕ</p><h1>'+e(today.title)+'</h1><div class="hero-meta">'+pill('Цикл '+today.cycle+' · день '+(today.day+1)+'/'+program.days.length)+pill(T.levels[today.intensity].name)+pill('≈ '+T.minute(T.estimate(today.steps))+' мин')+'</div>'+action('choose-day','Открыть тренировку <span>↗</span>','primary full',today.day)+'</div></section>')+
      appliedContext(a||today)+checkIn(today)+calendarStats(completed)+(recent&&!a?'<p class="muted">Учитывай восстановление после недавнего занятия.</p>':'')+
      '<details class="card cycle-disclosure"><summary><b>Все тренировки · цикл '+today.cycle+'</b><small>Выбрать или повторить день</small></summary><div class="cycle-list">'+program.days.map(([name],i)=>{const current=i===today.day,past=i<today.day;return '<button type="button" class="cycle-row'+(current?' current':'')+'" data-act="choose-day" data-value="'+i+'"><span class="cycle-no">'+(past?'✓':i+1)+'</span><span class="cycle-name"><b>'+e(name)+'</b><small>'+(current?'Следующее':past?'Повторить':'Выбрать')+'</small></span><span aria-hidden="true">›</span></button>';}).join('')+'</div><p class="muted">Повтор или выбор другого дня не сдвигает основной цикл.</p></details>'+
      '<section class="card quick-links"><div><b>Настроить программу</b><small>Интенсивность и инвентарь</small></div>'+action('tab','Настройки','secondary','profile')+'</section>'+
      (pending.length?'<section class="card"><h2>Незавершённые старые занятия</h2>'+pending.map(([d])=>'<div class="line between"><span>'+dateLabel(d)+' · '+e(T.legacyPlan(state,d).title)+'</span>'+action('legacy',a?'Открыть':'Продолжить','text',d)+'</div>').join('')+'</section>':'');
  }
  function sessionPreview() {
    const plan=T.build(state,Date.now(),selectedDay),a=T.active(state);
    return action('tab','‹ Все тренировки','text','home')+'<section class="hero"><p class="eyebrow">'+e(T.programs[plan.program].name)+' · ДЕНЬ '+(plan.day+1)+'</p><h1>'+e(plan.title)+'</h1>'+planSummary(plan)+(plan.extra?'<p class="muted">Отдельное занятие. Основной цикл останется на текущем дне.</p>':'')+(a?action('resume','Продолжить активное занятие','primary full'):plan.steps.length?action('begin','Начать тренировку','primary full'):'<p class="callout">'+e(plan.warnings[0]||'Уточни условия и инвентарь.')+'</p>')+'</section>'+appliedContext(plan)+checkIn(plan)+planDetails(plan)+(a?'':plan.steps.length?action('begin','Начать тренировку','primary full'):'');
  }
  function doseLabel(x) {
    const item = C.items[x.id];
    let load = item?.gear.map(g=>C.equip[g]).join(' + ') || '';
    if (x.kg != null) {
      load = item?.gear.includes('dumbbell') ? `${x.quantity || item.quantity || 1} × ${x.kg} кг · гантели` :
        `${x.kg} кг · номинал ${item?.gear.includes('band') ? (bandTypes[x.bandType] || 'резины') : 'кистевого эспандера'}`;
    }
    return [x.target + (x.seconds ? ' сек' : ' повт.') + (x.sides ? ' на сторону' : ''),
      load, x.rest ? 'отдых '+x.rest+' сек' : '', x.tempo, x.reserve ? 'запас '+x.reserve+' повт.' : ''].filter(Boolean).join(' · ');
  }
  function planRows(plan) {
    const rows = new Map();
    plan.steps.forEach((x,i) => {
      const key = [x.block,x.id,x.target,x.rest,x.tempo,x.kg,x.quantity,x.bandType,x.reserve,x.calibration].join('|');
      const row = rows.get(key) || {...x,key,count:0,actualRests:new Set()};
      row.count++;
      row.actualRests.add(T.restAfter(plan.steps,i));
      rows.set(key,row);
    });
    return [...rows.values()];
  }
  function planSummary(plan) {
    const labels = {warm:'разминка',work:'работа',rest:'отдых',skill:'техника',stretch:'растяжка',recovery:'восстановление',setup:'переходы'};
    const mode = T.modeName[plan.kind]+(['skill','strength'].includes(plan.kind) ? ' · '+T.levels[plan.intensity].name : ' · мягкий темп');
    return `<p><b>${e(mode)}</b> · ${plan.steps.filter(x=>x.block==='work').length} рабочих подходов · ≈ ${T.minute(T.estimate(plan.steps))} мин</p>
      <details class="timing-details"><summary>Разбивка времени</summary><p class="muted">${Object.entries(T.breakdown(plan.steps)).filter(([,v])=>v>0).map(([k,v])=>labels[k]+' '+fmt(v)).join(' · ')}</p></details>`;
  }
  function planDetails(plan) {
    const rows = planRows(plan);
    return `<section class="card"><h2>План занятия</h2>
      ${plan.warnings.length ? '<details class="plan-notices"><summary>Рекомендации и ограничения</summary>'+plan.warnings.map(w=>'<p class="callout">'+e(w)+'</p>').join('')+'</details>' : ''}
      ${[...new Set(plan.steps.map(x=>x.block))].map(block=>{
        const label = T.groups[block];
        const grouped = rows.filter(x=>x.block===block);
        return grouped.length ? `<h3>${e(block==='work' ? 'Силовая работа' : label)}</h3><ul class="plan-list">${grouped.map(x=>`<li><b>${e(x.name)}</b><span class="plan-prescription">${x.calibration?'Контрольный подход':x.count+' × '+x.target+' '+(x.seconds?'сек':'повт.')}${x.sides?' на сторону':''}${x.kg!=null?' · '+e(x.kg)+' кг':''}</span><small>${e(x.reserve?'Запас '+x.reserve+' повт.':'')}${[...x.actualRests].some(Boolean) ? ' · паузы '+[...x.actualRests].filter(Boolean).sort((a,b)=>a-b).join(' / ')+' сек' : ''}</small>${x.progression ? `<br><small>${e(x.progression)}</small>` : ''}</li>`).join('')}</ul>` : '';
      }).join('')}
      ${plan.missing.length ? `<h3>Недостающая работа</h3><ul>${plan.missing.map(x=>`<li>${e(x)}</li>`).join('')}</ul>` : ''}
      ${Object.keys(plan.excluded).length ? `<details><summary>Другие варианты и причины недоступности</summary><ul>${Object.entries(plan.excluded).map(([id,reasons])=>`<li>${e(C.items[id].name)} · ${e(reasons.join(', '))}</li>`).join('')}</ul></details>` : ''}
      </section>`;
  }
  const bandTypes = {loop:'длинная петля',tube:'трубка с ручками',flat:'плоская лента'};
  function stepTechnique(x,open=false) {
    const original = C.items[x?.id];
    if (!original) return '';
    const card = x.poseVerified ? original : {...original,pose:null};
    return technique(card,x.side === 'правая',true,open);
  }
  function guidance(x) {
    if (x.block === 'work') return x.reserve ?
      'Сохраняй назначенный запас. Если тяжело, закончи раньше или выбери более лёгкий вариант. Если легко, отметь это для прогрессии.' :
      'Закончи удержание раньше, если теряешь положение или свободное дыхание. При необходимости сократи интервал или выбери более лёгкий вариант.';
    if (x.block === 'skill') return 'Работай в устойчивом темпе. Когда качество падает, отдохни или закончи раунд раньше.';
    if (x.block === 'warm') return 'Двигайся постепенно и оставляй достаточно сил для основных подходов.';
    return 'Мягкая амплитуда, спокойное дыхание. Остановись при боли, избегай рывков и пружин.';
  }
  const baselineHolds = new Set(['plank','side-plank','bear','balance','stance']);
  const demonstration = id => window.TrainingDemonstrations?.get(id);
  const oppositeSide = Object.freeze({левое:'правое',правое:'левое',левого:'правого',правого:'левого',
    левой:'правой',правой:'левой',левая:'правая',правая:'левая',влево:'вправо',вправо:'влево'});
  function phaseLabel(label, mirror) {
    return mirror ? label.replace(/(^|[^А-Яа-яЁё])(левое|правое|левого|правого|левой|правой|левая|правая|влево|вправо)(?=$|[^А-Яа-яЁё])/giu,
      (_, prefix, word) => {
        const lower = word.toLowerCase(), swapped = oppositeSide[lower];
        return prefix + (word === lower ? swapped : swapped[0].toUpperCase()+swapped.slice(1));
      }) : label;
  }
  function visual(x,mirror=false) {
    const demo = demonstration(x.id);
    const poseId = demo?.poseId ?? (demo?.pose ? x.id : x.pose ?? x.id);
    const count = demo?.labels.length ?? P.count(x.pose);
    if (!count) return '';
    const first = baselineHolds.has(x.id) || demo?.kind==='hold' ? count-1 : 0;
    const frameNames = demo?.labels ?? (baselineHolds.has(x.id) ? ['Подготовка','Удержание'] :
      x.id==='tuck-extension' ? ['Старт','Первая нога','Снова старт','Вторая нога'] :
      ['Старт','Движение','Финиш']);
    return `<figure class="visual"><canvas width="640" height="390" data-pose="${e(poseId)}" data-exercise="${e(x.id)}" data-frame="${first}" data-view="0"
      data-mirror="${mirror ? '1' : '0'}" role="img" aria-label="${e(x.name)} · ${e(phaseLabel(frameNames[first],mirror))}">Положение тела описано в инструкции ниже.</canvas>
      <figcaption><div class="frame-row" aria-label="Кадры упражнения">${Array.from({length:count},(_,i) =>
        count === 1 ? `<span>${e(phaseLabel(frameNames[0],mirror))}</span>` : action('frame',e(phaseLabel(frameNames[i],mirror)),i===first?'selected':'',i,`aria-pressed="${i===first}"`)).join('')}</div>
      <div class="line visual-controls">${demo?.sample ? action('demo-play','Воспроизвести','secondary') : ''}
      ${action('view','Ракурс','text')}${x.sides || x.family === 'box' ? action('mirror','Другая сторона','text','','aria-pressed="'+mirror+'"') : ''}</div>
      ${demo ? `<small class="muted demo-status">${e(demo.note ?? 'Эскиз техники · ожидает визуальной проверки')}<br>Упрощённая схема без медицинской проверки.</small>` : ''}</figcaption></figure>`;
  }
  function paintPose(canvas) {
    const {pose,exercise,frame,view,mirror,time} = canvas.dataset;
    const demo = demonstration(exercise);
    const model = time === undefined ? demo?.pose?.(Number(frame)) : demo?.sample?.(Number(time));
    P.render(canvas,pose,Number(frame || 0),Number(view || 0),mirror === '1',
      model && playing?.canvas === canvas ? {...model,preview:true} : model);
    if (canvas.hidden) {
      const label = canvas.getAttribute?.('aria-label');
      if (label) canvas.nextElementSibling?.setAttribute?.('aria-label',label);
      if (demo?.sample) {
        const play = canvas.closest('figure')?.querySelector('[data-act="demo-play"]');
        if (play) play.hidden = true;
      }
    }
  }
  function stopDemonstration() {
    if (!playing) return;
    const {button,frame} = playing;
    playing = null;
    cancelAnimationFrame(frame);
    button.textContent = 'Воспроизвести';
  }
  function playDemonstration(canvas,button) {
    const wasPlaying = playing?.canvas === canvas;
    stopDemonstration();
    if (wasPlaying || !window.requestAnimationFrame || canvas.hidden) return;
    const demo = demonstration(canvas.dataset.exercise);
    const start = Number(canvas.dataset.time ?? demo.times?.[Number(canvas.dataset.frame)] ?? (canvas.dataset.frame==='1' ? demo.peakTime : 0));
    const player = {canvas,button,frame:null,origin:null,last:-Infinity};
    playing = player;
    button.textContent = 'Пауза показа';
    const figure = button.closest('figure');
    for (const control of figure.querySelectorAll('[data-act="frame"]')) {
      control.classList.remove('selected');
      control.setAttribute('aria-pressed','false');
    }
    canvas.setAttribute('aria-label',canvas.getAttribute('aria-label').split(' · ')[0]+' · показ движения');
    function tickDemo(now) {
      if (playing !== player) return;
      if (!canvas.isConnected || document.hidden || canvas.closest('details:not([open])')) {
        stopDemonstration();
        return;
      }
      player.origin ??= now;
      if (now-player.last >= 33) {
        canvas.dataset.time = String(start + (now-player.origin)/1000);
        paintPose(canvas);
        player.last = now;
      }
      if (canvas.hidden) { stopDemonstration(); return; }
      player.frame = requestAnimationFrame(tickDemo);
    }
    player.frame = requestAnimationFrame(tickDemo);
  }
  function technique(x,mirror,planned=false,open=false) {
    if (!x) return '';
    const easier = C.items[x.easier];
    const harder = C.items[x.harder];
    return `${visual(x,mirror)}
      <details class="instructions" ${open ? 'open' : ''}><summary>Как выполнять</summary><div class="teaching">
      <p><b>${e(x.primary)}</b> · ${e(x.secondary)}</p><p>${e(x.setup)}</p>
      <ol>${x.steps.map(step => `<li>${e(step)}</li>`).join('')}</ol>
      <p>${e(x.breathing)}</p><p><b>Частая ошибка</b> · ${e(x.error)}</p>
      <p><b>Как изменить нагрузку</b> · ${e(planned ? 'Используй подсказку к назначению и доступные замены.' : easier ? 'Попробуй «'+easier.name+'».' : 'Начни с меньшей амплитуды и снизь темп.')}
      ${e(planned ? '' : harder ? ' Когда движение даётся уверенно, оцени «'+harder.name+'».' : ' Увеличивай нагрузку только при устойчивой технике.')}</p>
      <p class="muted">При боли, головокружении или недомогании прерви подход.</p>
      ${!x.pose && !demonstration(x.id)?'<small>Текстовая инструкция · без проверенной демонстрации.</small>':''}
      </div></details>`;
  }
  function timer(a) {
    const secs = T.remaining(a);
    const max = a.phase === 'rest' ? a.restSeconds || 60 : a.steps[a.cursor]?.seconds || 1;
    return `<div class="timer" style="--remaining:${Math.min(100,100*secs/max)}%"><div><small>${a.phase === 'rest' ? 'ОТДЫХ' : 'ВРЕМЯ ПОДХОДА'}</small>
      <strong id="clock">${fmt(secs)}</strong><span id="clock-state">${secs===0 ? 'Время вышло' : a.deadline ? 'Идёт отсчёт' : 'На паузе'}</span></div></div>
      ${secs ? action('timer',a.deadline ? 'Пауза таймера' : 'Продолжить таймер','secondary full','','id="clock-toggle"') : ''}`;
  }
  function workout() {
    const a = T.active(state);
    if (!a) return home();
    const x = a.steps[a.cursor], next = a.steps[T.nextCursor(a)];
    const intensity = T.levels[a.intensity || a.mode] || T.levels.medium;
    const label = a.release && ['recovery','mobility'].includes(a.kind) ? T.modeName[a.kind] : intensity.name;
    const h = `<div class="line between workout-heading"><span class="eyebrow">${e(a.program ? T.programs[a.program]?.name : 'Прежняя программа')} · ${e(label)}</span>
      ${action('tab','Сохранить и выйти','text','home')}</div>
      <div class="line between"><span>${e(title(a))}</span><span class="muted">${Math.min(a.cursor+1,a.steps.length)} / ${a.steps.length}</span></div>
      <progress max="${a.steps.length}" value="${a.cursor}" aria-label="Прогресс занятия"></progress>`;
    if (a.phase === 'summary') return h+`<section class="card finish"><p class="eyebrow">ИТОГ ЗАНЯТИЯ</p><h1>Тренировка завершена</h1>
      <p>${a.logs.filter(l => !l.skipped).length} выполнено · ${a.logs.filter(l => l.skipped).length} пропущено</p>
      <label for="note">Заметка</label><textarea id="note" rows="3" data-draft="note">${e(a.note)}</textarea>
      ${action('finish','Сохранить результат','primary full')}${action('abort','Сохранить как незавершённую','text full')}</section>`;
    if (a.phase === 'rest') return h+`<section class="card rest-screen"><h1>Восстанови дыхание</h1>${timer(a)}
      <div class="segmented">${action('extend','+15 сек','',15)}${action('extend','+30 сек','',30)}${action('skip-rest','Пропустить','text')}</div>
      <p class="next"><small>Далее</small><b>${e(next?.name || 'Итог занятия')}</b></p>
      ${a.release && next ? `<p>${e(doseLabel({...next,rest:T.restAfter(a.steps,T.nextCursor(a))}))}</p><p class="muted">${e(guidance(next))}</p>${stepTechnique(next,true)}` : ''}
      ${action('next', next?.name === x?.name ? 'Следующий подход' : 'Продолжить','primary full','',
       'id="next-set" '+(T.remaining(a)>0?'disabled':''))}
      <p class="muted">${a.release ? 'После отдыха откроется подготовка. Следующий подход начинается по кнопке.' : 'После сигнала нажми «Продолжить», когда будешь готов.'} На заблокированном экране iOS сигнал может не прозвучать.</p></section>`;
    if (a.release) return h+releaseStep(a,x);
    const aliases = {'Перемещения':'steps','Лёгкий бой с тенью':'shadow','Свободный бой с тенью':'shadow'};
    const item = C.items[x.id || aliases[x.name]] || Object.values(C.items).find(item => item.name === x.name);
    const card = item && T.poseVerified(item.id) ? item : item && {...item,pose:null};
    const target = x.target || x.seconds || Number(String(x.reps).match(/\d+/)?.[0]) || 8;
    const perSide = x.sides || /на (каждую|сторону)/.test(x.sideLabel || x.reps || '');
    const last = x.previous || (x.id ? T.lastSets(T.records(state),x.id)[0] :
      T.records(state).flatMap(r => r.logs).reverse().find(l => !l.skipped && l.name === x.name));
    const kg = x.kg ?? null;
    const load = kg ? ` · ${e(kg)} кг${card?.gear.includes('dumbbell') ? ' на гантель' : ''}` : '';
    return h+`<section class="card exercise-card"><div class="line between"><small class="eyebrow">${e(x.group)}</small>
      ${pill('Подход '+x.set+' / '+x.total)}</div><h1>${e(x.name)}</h1>
      <div class="target"><strong>${x.seconds ? e(fmt(target)) : e(target)}</strong><div>${x.seconds ? 'мин : сек' : 'повторений'}
      ${perSide ? '<br>на каждую сторону' : x.side ? '<br>'+e(x.side)+' сторона' : ''}${load}</div></div>
      ${perSide && x.seconds ? `<p class="muted">${x.id ? 'Таймер охватывает обе стороны. Поменяй сторону на середине отсчёта.' : 'Выполни указанный интервал на каждой стороне.'}</p>` : ''}
      ${last ? `<p class="muted past">Ранее · ${e(resultText(last))}</p>` : ''}
      ${a.phase === 'prep' ? `${technique(card,x.side === 'правая') || (x.tip ? '<p>'+e(x.tip)+'</p>' : '')}
      ${action('work','Начать '+(x.seconds ? 'таймер' : 'подход'),'primary full')}
      ${x.slot && !x.calibration && !alternate ? action('alternatives','Заменить упражнение','secondary full') : ''}
      ${alternate ? replacements(a) : ''}` : `
      ${x.seconds ? timer(a) : `<p class="muted">Двигайся плавно. В силовом подходе оставляй ${intensity.reserve} повторения в запасе.</p>`}
      <div class="form-grid"><label>${x.seconds ? 'Факт, секунд' : 'Факт, повторений'}${perSide ? ' на сторону':''}
        <input type="number" min="1" max="${x.seconds?3600:200}" inputmode="numeric" id="actual" data-draft="draftRep"
          value="${e(a.draftRep ?? (x.seconds && a.deadline ? '' : target))}"></label>
      ${kg || !x.id && !x.seconds ? `<label>Вес, кг<input type="number" min="0" max="200" step="0.1" inputmode="decimal" id="actual-kg" data-draft="draftKg" value="${e(a.draftKg ?? kg ?? last?.kg ?? '')}"></label>` : ''}</div>
      <label>Как дался подход?<select id="effort" data-draft="draftEffort">${effort.map(k => option(k,k || 'Не указано',a.draftEffort)).join('')}</select></label>
      <label class="check"><input id="technique" type="checkbox" data-draft="draftTechnique" ${a.draftTechnique ? 'checked' : ''}> Техника сохранялась до конца</label>
      ${action('mark','Записать подход','primary full')}
      <details class="instructions"><summary>Посмотреть технику</summary>${technique(card,x.side === 'правая') || e(x.tip || '')}</details>`}
      <div class="line between">${action('skip','Пропустить шаг','text')}${action('abort','Закончить досрочно','text')}</div></section>`;
  }
  function releaseStep(a,x) {
    const inWork = a.phase === 'work';
    const stoppedForPain = a.logs.some(log=>log.id===x.id && log.reason==='Боль');
    return `<section class="card exercise-card"><div class="line between"><small class="eyebrow">${e(x.group)}</small>
      ${pill('Подход '+x.set+' / '+x.total)}</div><h1>${e(x.name)}</h1>
      <div class="target"><strong>${x.calibration?'Тест':x.target}</strong><div>${x.calibration?'Чистые повторы с запасом':x.seconds?'секунд':'повторений'}${x.sides?' на сторону':''}${x.kg!=null?'<br>'+e(x.kg)+' кг':''}</div></div><p class="muted dose">${e([x.tempo,x.reserve?'Запас '+x.reserve+' повт.':'',T.restAfter(a.steps,a.cursor)?'Отдых '+T.restAfter(a.steps,a.cursor)+' сек':''].filter(Boolean).join(' · '))}</p>
      <p class="muted">${e(guidance(x))} При боли, головокружении или недомогании остановись. Боль и крепатура не показатель результата.</p>
      ${x.progression ? `<p class="muted">${e(x.progression)}</p>` : ''}
      ${x.seconds && x.sides ? `<p id="side-cue">${sideCue(a,x)}</p>` : ''}
      ${inWork && x.seconds ? timer(a)+action('reset-work','Сбросить таймер','secondary full') : ''}
      ${!inWork ? (stoppedForPain ? '<p class="callout">Это движение уже вызвало боль сегодня. Пропусти его или закончи занятие.</p>' : action('work',x.seconds ? 'Начать таймер' : 'Начать подход','primary full')) : `
      ${x.calibration?'<label>Чистых повторений (до 30)<input id="calibration-actual" type="number" min="1" max="30" inputmode="numeric" placeholder="Фактическое число"></label>'+action('calibration','Сохранить контрольный подход','primary full'):action('target','Выполнил назначение','primary full')}
      ${!x.calibration&&['work','skill','stretch'].includes(x.block) ? '<div class="effort-quick">'+action('target','Было легко','secondary','easy')+action('target','Было тяжело','secondary','hard')+'</div>' : ''}
      <details class="instructions" data-actual><summary>Не смог выполнить / уточнить результат</summary>
      <div class="form-grid"><label>${x.seconds ? 'Факт, секунд' : 'Факт, повторений'}${x.sides?' на сторону':''}
      <input id="actual" type="number" min="0" max="${x.seconds?3600:200}" value="${e(a.draftRep ?? x.target)}" data-draft="draftRep"></label>
      ${x.kg != null ? `<label>Фактический вес, кг<input id="actual-kg" type="number" min="0" max="200" step="0.1" value="${e(a.draftKg ?? x.kg)}" data-draft="draftKg"></label>` : ''}</div>
      <label>Причина<select id="reason" data-draft="draftReason">${['','Тяжело','Техника','Боль','Другая причина'].map(r=>option(r,r || 'Не указана',a.draftReason ?? '')).join('')}</select></label>
      <label>Усилие<select id="effort" data-draft="draftEffort">${effort.map(k=>option(k,k || 'Не указано',a.draftEffort ?? '')).join('')}</select></label>
      <label class="check"><input id="technique" type="checkbox" data-draft="draftTechnique" ${a.draftTechnique?'checked':''}> Техника сохранялась до конца</label>
      ${action('mark','Записать фактический результат','secondary full')}</details>`}
      ${stepTechnique(x,!inWork)}
      ${x.slot && !x.calibration && !alternate ? action('alternatives','Заменить упражнение','secondary full') : ''}
      ${alternate ? replacements(a) : ''}
      <div class="line between">${action('skip','Пропустить шаг','text')}${action('abort','Закончить досрочно','text')}</div></section>`;
  }
  function sideCue(a,x) {
    if (a.phase === 'prep') return 'По '+x.target+' сек на сторону. Таймер охватывает обе стороны.';
    const remaining = T.remaining(a);
    if (!remaining) return 'Обе стороны · время вышло';
    return remaining > x.target ? 'Первая сторона · до смены '+fmt(remaining-x.target) : 'Вторая сторона · '+fmt(remaining);
  }
  function replacements(a) {
    const options = T.alternatives(state,a);
    return `<div class="replacement"><h3>Замена для той же цели</h3>${options.map(({id,steps,over}) => `<div class="line between">
      <span>${e(C.items[id].name)}<small>${e(C.items[id].primary)} · ${e(doseLabel(steps[a.cursor]))} · план ${fmt(T.estimate(steps))}${over ? ' · сверх лимита на '+fmt(over) : ''}</small></span>
      ${action('replace','Выбрать','secondary',id)}</div>`).join('') || '<p>Подходящей замены для текущих настроек нет. Можно пропустить шаг.</p>'}
      ${action('alternatives','Закрыть','text')}</div>`;
  }

  function library() {
    const pick = (id,label,entries) => `<label>${label}<select data-filter="${id}">${option('','Все',filters[id])}
      ${entries.map(([k,v]) => option(k,v,filters[id])).join('')}</select></label>`;
    const muscles = [...new Set(Object.values(C.items).flatMap(x => x.primary.split(', ')))].sort((a,b) => a.localeCompare(b,'ru'));
    return heading('ТЕХНИКА ДВИЖЕНИЙ','Библиотека')+`<section class="card filter-card">
      <label for="query">Поиск упражнения</label><input id="query" type="search" data-filter="q" placeholder="Например, тяга или бокс" value="${e(filters.q)}">
      <div class="form-grid">${pick('tag','Дисциплина',disciplines.map(([id,p]) => [id,p.name]))}
      ${pick('muscle','Мышцы',muscles.map(x => [x,x]))}${pick('gear','Инвентарь',Object.entries(C.equip))}
      ${pick('level','Уровень',[['1','Начальный'],['2','Освоенная техника']])}</div></section>
      <div id="library-items">${libraryResults()}</div>`;
  }
  function libraryResults() {
    const q = filters.q.trim().toLowerCase().replaceAll('ё','е');
    const items = Object.values(C.items).filter(x =>
      (!q || [x.name,x.primary,x.secondary,...x.tags.map(t => T.programs[t]?.name)].join(' ').toLowerCase().replaceAll('ё','е').includes(q))
      && (!filters.tag || (filters.tag==='general'?x.tags.some(v=>['strength','core','mobility','gym'].includes(v)):x.tags.includes(filters.tag))) && (!filters.muscle || x.primary.split(', ').includes(filters.muscle))
      && (!filters.gear || (filters.gear === 'body' ? x.gear.every(g => g === 'body') : x.gear.includes(filters.gear)))
      && (!filters.level || x.level === Number(filters.level)));
    return `<p class="muted" role="status">Найдено упражнений · ${items.length}</p>
      <div class="library-grid">${items.map(x => `<details class="card library-item" data-entry="${e(x.id)}"><summary>
      <span><b>${e(x.name)}</b><small>${e(x.primary)} · ${e(x.gear.filter(g=>g!=='body').map(g=>C.equip[g]).join(', ') || 'Без инвентаря')}</small></span></summary>
      <div data-library-body></div></details>`).join('')}</div>`;
  }
  function resultText(l) {
    if (l.skipped) return 'Пропущено';
    const dose = l.actualSeconds != null ? l.actualSeconds + ' сек' : l.rep != null && l.rep !== '' ? l.rep + ' повт.' : 'Выполнено';
    return dose+(l.sides ? ' на сторону' : l.side ? ' · '+l.side : '')+(l.kg ? ' · '+l.kg+' кг' : '')+(l.effort ? ' · '+l.effort : '');
  }
  function nutritionPanel() {
    const data=T.wellness(state),trend=T.massTrend(state);
    const note={unknown:'Сон, вода и доступная еда помогают выдерживать нагрузку.',steady:'При регулярном питании оценивай изменения по нескольким неделям.',variable:'Когда еды мало, отмечай это перед занятием. В такие дни подойдёт облегчённая нагрузка или отдых.',limited:'При частой нехватке еды выбирай посильную нагрузку для поддержания формы. Для набора массы нужен устойчивый доступ к питанию.'}[data.food];
    return `<details class="card settings-section"><summary><b>Питание и замеры</b><small>По желанию · только на этом устройстве</small></summary>
      <p>${note}</p><p class="muted">${trend?'Разница средних от '+dateLabel(trend.from)+' до '+dateLabel(trend.to)+': '+(trend.change>0?'+':'')+trend.change.toFixed(1)+' кг.':'Для сравнения нужно несколько недель измерений.'} Вес может колебаться от дня к дню.</p>
      <form data-form="wellness"><div class="form-grid">
      <label>Обычный доступ к еде<select name="food">${Object.entries(T.foodLabels).map(([k,n])=>option(k,n,data.food)).join('')}</select></label>
      <label>Замер<select name="kind">${option('','Без замера','')}${Object.entries(T.measurementLabels).map(([k,n])=>option(k,n,'')).join('')}</select></label>
      <label>Дата<input name="date" type="date" value="${T.dateKey()}"></label>
      <label>Обхват, см<input name="cm" type="number" step="0.1" min="1" max="300" inputmode="decimal"></label></div>
      <button class="primary full">Сохранить</button></form>
      ${data.measurements.filter(x=>x.date<=T.dateKey()).slice(-8).reverse().map(x=>'<p class="history-row">'+dateLabel(x.date)+' · '+T.measurementLabels[x.kind]+' · '+e(x.cm)+' см</p>').join('')}</details>`;
  }
  let legacyDate;
  function legacy() {
    const entry = state.sessions[legacyDate], plan = T.legacyPlan(state,legacyDate);
    if (!entry || !plan) return progress();
    return heading('ПРЕЖНИЙ ДНЕВНИК',e(plan.title))+`<section class="card"><p>${dateLabel(legacyDate)} · ${entry.finished?'Завершено':'Не завершено'}</p>
      <p>${e(entry.note)}</p>${Object.entries(entry.values).map(([i,v]) => `<div class="history-row"><b>${e(plan.steps.find(x => x.i===Number(i))?.name || i)}</b>
        <small>${e(v)}</small></div>`).join('')}
      <p class="muted">${Object.values(entry.sets).filter(Boolean).length} отмеченных подходов</p>
      ${!entry.finished && !T.active(state) ? action('legacy','Продолжить','primary full',legacyDate) : ''}</section>`;
  }
  function skillPanel() {
    const history=T.records(state), measures=T.splitMeasurements(state);
    const best=(id,block)=>Math.max(0,...T.skillResults(history,id,block).map(x=>x.best));
    const boxing=Math.max(...['shadow','jab-exit','combo-exit','slip-jab','combo','jab','cross','steps','side-step'].map(id=>best(id,'skill')));
    const cards=[['Бокс','Самый длинный записанный раунд',boxing?boxing+' сек':'Нет результата'],['Гимнастика','Удержание hollow body',best('hollow','skill')?best('hollow','skill')+' сек':'Подготовка'],['Уголок','Подготовительный упор с согнутыми ногами',best('tuck-support','skill')?best('tuck-support','skill')+' сек':'Подготовка']];
    return '<section class="card"><h2>Мои навыки</h2>'+cards.map(([name,sub,value])=>'<div class="skill-stat"><div><b>'+name+'</b><small>'+sub+'</small></div><strong>'+value+'</strong></div>').join('')+'<p class="muted">Учитываются записанные уверенные подходы. Время раунда не является оценкой техники бокса.</p><details class="settings-section"><summary><b>Гибкость и шпагат</b><small>Замеры по желанию</small></summary>'+Object.entries(T.skillGoals).map(([kind,name])=>{
      const rows=measures.filter(x=>x.kind===kind),last=rows.at(-1),first=rows[0];
      return '<div class="skill-stat"><div><b>'+e(name)+'</b><small>'+(last?'Последний замер '+dateLabel(last.date):'Нет замеров')+(first&&last&&rows.length>1?' · изменение '+e((last.cm-first.cm).toFixed(1))+' см':'')+'</small></div><strong>'+(last?e(last.cm)+' см':'—')+'</strong></div>';
    }).join('')+'<p class="muted">Расстояние от таза до пола в одинаковой комфортной позиции. Замеряй после разогрева, с надёжной опорой, без попытки продавить шпагат. Достаточно раз в 2–4 недели.</p><form data-form="split"><label>Направление<select name="kind">'+Object.entries(T.skillGoals).map(([k,n])=>option(k,n,'frontLeft')).join('')+'</select></label><div class="form-grid"><label>Дата<input type="date" name="date" value="'+T.dateKey()+'" required></label><label>Расстояние, см<input name="cm" type="number" min="0" max="150" step=".1" required></label></div><button class="primary full">Записать замер</button></form></details></section>';
  }
  function trendChart(series,unit) {
    if(!series||series.points.length<2)return '<p class="muted">Для графика нужны два дня с одинаковой вариацией и нагрузкой.</p>';
    const points=series.points.slice(-20),values=points.map(x=>x.value),lo=Math.min(...values)-1,hi=Math.max(...values)+1;
    const dots=points.map((x,i)=>[15+290*i/(points.length-1),94-78*(x.value-lo)/(hi-lo)]);
    return '<svg viewBox="0 0 320 110" class="chart" role="img" aria-label="Изменение лучшего подхода: '+e(points[0].value)+' — '+e(points.at(-1).value)+' '+e(unit)+'"><path d="M15 16H305 M15 55H305 M15 94H305" stroke="var(--line)" fill="none"/><polyline points="'+dots.map(p=>p.join(',')).join(' ')+'" stroke="var(--accent)" fill="none" stroke-width="2.5"/>'+dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="var(--accent)"/>').join('')+'</svg><div class="line between"><small>'+dateLabel(points[0].date)+' · '+e(points[0].value)+' '+unit+'</small><small>'+dateLabel(points.at(-1).date)+' · '+e(points.at(-1).value)+' '+unit+'</small></div>';
  }
  function athleteReport() {
    const now=Date.now(),w=T.weekReport(state,now),prev=T.weekReport(state,now,-1),goals=T.goalProgress(state,now);
    const muscles=Object.entries(w.muscles).filter(([id,n])=>n>0||w.secondary[id]>0).sort((a,b)=>b[1]-a[1]),max=Math.max(1,...muscles.map(([id,n])=>n+w.secondary[id]));
    const delta=w.workSets-prev.workSets;
    const checks=T.activityRows(state,now).filter(x=>x.calibration&&x.technique&&!x.reason).sort((a,b)=>b.at-a.at).slice(0,5);
    const dateEnd=T.dateFrom(w.until);dateEnd.setDate(dateEnd.getDate()-1);
    const rows=goals.map(g=>'<div class="goal-row"><div class="line between"><b>'+e(g.name)+'</b><span>'+ (g.best?g.best+' / '+g.target+' '+g.unit:'Цель '+g.target+' '+g.unit)+'</span></div><progress max="'+g.target+'" value="'+Math.min(g.best,g.target)+'" aria-label="'+e(g.name)+'"></progress><small class="muted">'+(g.best>=g.target?'Цель выполнена по записям':g.best?'Лучший записанный результат':'Пока нет результата')+'</small></div>').join('');
    return '<section class="card athlete-report"><div class="line between"><h2>Эта неделя</h2><small class="muted">'+dateLabel(w.from)+' – '+dateLabel(T.dateKey(dateEnd))+'</small></div><div class="report-grid"><div><small>Занятий завершено</small><strong>'+w.completed+'</strong></div><div><small>Рабочих подходов</small><strong>'+w.workSets+'</strong></div><div><small>Активных дней</small><strong>'+w.days+'</strong></div><div><small>Бокс</small><strong>'+Math.round(w.boxingSeconds/60)+' <small>мин</small></strong></div></div><p class="muted">Прошлая неделя: '+prev.workSets+' рабочих подходов. Сравнение текущей неполной недели с полной прошлой — справочное.</p><details class="settings-section"><summary><b>Нагрузка по группам</b><small>Фактически выполненные рабочие подходы</small></summary>'+ (muscles.length?muscles.map(([id,n])=>'<div class="muscle-row"><div class="line between"><span>'+e(T.muscleLabels[id])+'</span><b>'+n+' прям. · '+w.secondary[id]+' косв.</b></div><div class="muscle-track"><span style="width:'+Math.round(n/max*100)+'%"></span><i style="width:'+Math.round(w.secondary[id]/max*100)+'%"></i></div></div>').join(''):'<p class="muted">Появится после записанных силовых подходов.</p>')+'<p class="muted">Каждый подход считается один раз в общей сумме. Прямые и косвенные группы показаны отдельно по приблизительной классификации движений. Разминка, пропуски и старые неразмеченные записи не включены. Изометрия шеи — короткие удержания, не эквивалент тяжёлых подходов.</p></details><details class="settings-section"><summary><b>Восстановление и масса</b></summary><p>Силовых дней: '+w.strengthDays+' · восстановительных занятий: '+w.recoverySessions+' · растяжка: '+Math.round(w.stretchSeconds/60)+' мин.</p><p>Тяжело отмечено: '+w.hardSets+' подходов'+(w.painSets?' · с болью: '+w.painSets:'')+'.</p><p class="muted">Отсутствие записей не доказывает восстановление. При боли остановись; при усталости не повышай нагрузку.</p><p>Средний записанный вес: '+(w.meanWeight==null?'—':w.meanWeight.toFixed(1)+' кг ('+w.weightCount+' замер.)')+'</p><p class="muted">Прошлая неделя: '+(prev.meanWeight==null?'—':prev.meanWeight.toFixed(1)+' кг')+'. Вес не обязателен для прогрессии.</p>'+(w.legacyCount||w.unclassified?'<p class="muted">Есть старые записи без подробной разбивки. Они сохранены, но не включены в точные показатели подходов.</p>':'')+'</details></section><details class="card settings-section"><summary><b>Мои цели</b><small>Сила, бокс и гимнастика</small></summary>' +rows+'<details><summary>Контрольные подходы</summary>'+(checks.length?checks.map(x=>'<div class="line between history-row"><span>'+e(x.name)+' · '+e(dateLabel(x.date))+'</span><b>'+x.value+' повт.</b></div>').join(''):'<p class="muted">Пока нет записанных контрольных подходов.</p>')+'</details><details><summary>Изменить цели</summary><form data-form="goals">'+goals.map(g=>'<label>'+e(g.name)+' · '+e(g.unit)+'<input name="'+g.id+'" type="number" min="1" max="'+g.max+'" step="1" value="'+g.target+'" required></label>').join('')+'<button class="primary full">Сохранить цели</button></form></details><p class="muted">Цели меняются вручную и не заставляют тренироваться до отказа. Бокс оценивается только по времени, не по качеству техники.</p></details>';
  }
  function progress() {
    const history = T.records(state).slice().sort((a,b) => String(b.finishedAt || b.date).localeCompare(String(a.finishedAt || a.date)));
    const weights = state.weight.slice().sort((a,b) => a.date.localeCompare(b.date));
    const last = weights.at(-1), first = weights[0];
    const old = Object.entries(state.sessions).sort(([a],[b]) => b.localeCompare(a));
    const done = history.filter(r => r.finished).length + old.filter(([,v]) => v.finished).length;
    const sessions = [...history.map(r=>({r,d:r.date,sort:r.finishedAt || r.date})),
      ...old.map(([d,entry])=>({entry,d,sort:entry.finishedAt || d}))].sort((a,b) => String(b.sort).localeCompare(String(a.sort)));
    const logged = history.flatMap(r => r.logs.filter(l => !l.skipped).map(l => ({...l,date:r.date})));
    const names = [...new Map(logged.filter(l => l.name).map(l => [l.id || l.name,l.name]))].sort((a,b)=>a[1].localeCompare(b[1],'ru'));
    const recent = logged.filter(l => (l.id || l.name) === progressExercise);
    const bestSec = Math.max(0,...recent.map(l => l.actualSeconds || 0));
    const bestRep = Math.max(0,...recent.filter(l => l.technique).map(l => Number(l.rep) || 0));
    const bestKg = Math.max(0,...recent.map(l => Number(l.kg) || 0));
    return heading('ДНЕВНИК АТЛЕТА','Прогресс')+`<div class="stats">
      <section class="card"><small>Завершено занятий</small><strong>${done}</strong></section>
      <section class="card"><small>Вес ${last ? '· '+dateLabel(last.date) : ''}</small><strong>${last ? e(last.kg)+' <small>кг</small>' : '—'}</strong></section></div>
      ${athleteReport()}${skillPanel()}<details class="card settings-section"><summary><b>Масса тела</b><small>Записывать необязательно</small></summary>${weights.length > 1 ? weightChart(weights) +
      `<p class="muted">Изменение с первой записи · ${e((last.kg - first.kg).toFixed(1))} кг</p>` : '<p class="muted">График появится после второй записи веса.</p>'}
      <p class="muted">Индивидуальная цель · ${e(state.settings?.goal ?? T.backupDefaults.goal)} кг</p>
      <form data-form="weight"><div class="form-grid"><label>Дата<input type="date" name="date" value="${T.dateKey()}" required></label>
      <label>Вес, кг<input type="number" step="0.1" min="20" max="300" name="kg" required inputmode="decimal"></label></div>
      <button class="primary full">Записать вес</button></form>
      ${weights.slice().reverse().map(w => `<div class="line between history-row"><span>${dateLabel(w.date)} · ${e(w.kg)} кг</span>
        ${action('delete-weight','Удалить','text',w.date)}</div>`).join('')}</details>
      <section class="card"><h2>Результаты упражнений</h2><p class="muted">Нагрузка адаптируется по выполненным подходам, даже без записей массы тела. Цикл — это завершённые дни программы, а не просто время с установки.</p>${names.length ? `<label>Упражнение<select id="history-exercise" data-history>
      ${option('','Выбери упражнение',progressExercise)}${names.map(([id,n]) => option(id,n,progressExercise)).join('')}</select></label>
      ${recent.length ? `<p class="line">${bestSec ? pill('Лучшее удержание · '+bestSec+' сек') : ''}
        ${bestRep ? pill('С чистой техникой · '+bestRep+' повт.') : ''}${bestKg ? pill('Записанная нагрузка · '+bestKg+' кг') : ''}</p>` : ''}
      ${progressExercise ? (()=>{const series=T.exerciseTrend(state,progressExercise);return series?'<h3>Динамика подходов</h3><p class="muted">'+(series.kg==null?'Без указанного отягощения':(series.quantity?series.quantity+' × ':'')+series.kg+' кг')+(series.side?' · '+e(series.side):series.sides?' · на сторону':'')+(series.tempo?' · '+e(series.tempo):' · темп не записан')+(series.bandType?' · '+e(bandTypes[series.bandType]||series.bandType):'')+' · лучшая чистая запись за день.</p>'+trendChart(series,series.timed?'сек':'повт.'):'<p class="muted">Нет сопоставимых чистых силовых подходов.</p>';})() : ''}
      ${recent.map(l => `<div class="history-row">${dateLabel(l.date)} · ${e(resultText(l))}</div>`).join('')}` :
      '<p class="muted">Здесь появятся записанные подходы, удержания и повторения.</p>'}</section>
      <details class="card settings-section"><summary><b>История тренировок</b><small>Все сохранённые занятия</small></summary>${sessions.map(({r,d,entry}) => r ? `<details class="history-row"><summary>
      ${dateLabel(d)} · ${e(title(r))} ${r.finished ? '✓' : '· Не завершено'}</summary><p>${e(r.note || '')}</p>
      ${r.logs.map(l => `<div class="history-row"><b>${e(l.name)}</b><small>${e(resultText(l))}</small></div>`).join('')}</details>` :
      `<div class="line between history-row"><span>${dateLabel(d)} · ${e(T.legacyPlan(state,d).title)}${entry.finished ? ' ✓' : ''}</span>
      ${action('open-legacy','Открыть','text',d)}</div>`).join('') || '<p class="muted">Завершённые и сохранённые занятия появятся здесь.</p>'}</details>
      ${nutritionPanel()}`;
  }
  function weightChart(weights) {
    const lo = Math.min(...weights.map(x=>x.kg))-.25, hi = Math.max(...weights.map(x=>x.kg))+.25;
    const start = Date.parse(weights[0].date), end = Date.parse(weights.at(-1).date);
    const points = weights.map(w => [12+296*(Date.parse(w.date)-start)/(end-start || 1),100-88*(w.kg-lo)/(hi-lo)]);
    return `<svg viewBox="0 0 320 112" role="img" aria-label="График массы тела, от ${e(weights[0].kg)} до ${e(weights.at(-1).kg)} кг" class="chart">
      <path d="M12 100H308 M12 56H308 M12 12H308" stroke="var(--line)" fill="none"/>
      <polyline points="${points.map(pt => pt.join(',')).join(' ')}" stroke="var(--accent)" fill="none" stroke-width="2"/>
      ${points.map(([x,y]) => `<circle cx="${x}" cy="${y}" r="3" fill="var(--accent)"/>`).join('')}</svg>`;
  }
  let profileDraft;
  const gearHelp = {
    body:'Разрешает упражнения с движением собственного тела, включая варианты с отягощением.',
    mat:'Для комфорта на полу; сам по себе коврик не увеличивает нагрузку. Место на полу задаётся отдельно.',
    dumbbell:'Разрешает жимы, тяги и работу ног с указанным весом.',
    band:'Разрешает тягу и сгибания при совместимом типе длинной резины.',
    gripper:'Разрешает один подход на хват после проверки готовности и 48 ч отдыха.',
    bar:'Турник добавляет опоры. Подтягивания только после отдельного подтверждения безопасности и готовности.',
    parallettes:'Две низкие устойчивые гимнастические ручки на полу для упоров и подготовки к L-sit.',
    support:'Прочная неподвижная скамья или стол. Поднимает руки выше пола для облегчённых отжиманий; помогает удерживать равновесие.',
    wall:'Открывает отжимания от стены и лёгкую работу лопаток.',
    towel:'Прочное полотенце для тяги с сопротивлением ног и работы хвата. Не подвешивайся на нём.',
  };
  const spaceFields = [
    ['quiet','Тихий режим','Исключает шумные варианты. Базовые планы уже собраны для квартиры.'],
    ['floor','Есть место на полу','Разрешает работу лёжа, на коленях и в упоре.'],
    ['steps','Есть место для коротких шагов','Разрешает перемещения, разножку и упражнения с опорой, требующей места.'],
    ['reach','Есть место вытянуть руки','Разрешает удары в воздух, жим вверх и широкие движения руками.'],
    ['cooldown','Короткая заминка','Добавляет минуту спокойной ходьбы после силовой части.'],
  ];
  const hint = text => `<small class="muted setting-help">${e(text)}</small>`;
  const recommend = (key,label='Рекомендовать') => action('recommend',label,'text',key);
  function profile() {
    const candidate = profileDraft ? {...state,v4:{...state.v4,profile:profileDraft.v4.profile},settings:profileDraft.settings} : state;
    const p = T.profile(candidate), settings = {...T.backupDefaults,...candidate.settings};
    const recommendedDose = p.program === 'hybrid' && p.intensity === 'medium';
    const select = (name,label,entries,value,help) => `<label>${label}<select name="${name}">${entries.map(([id,n])=>option(id,n,value)).join('')}</select>${hint(help)}</label>`;
    const gear = Object.entries(C.equip).map(([id,label]) => `<label class="gear"><span aria-hidden="true">${gearIcons[id]}</span><b>${e(label)}</b>
      <input name="gear-${id}" type="checkbox" ${p.gear[id]?'checked':''}>${hint(gearHelp[id])}</label>`).join('');
    return heading('НАСТРОЙКИ','Профиль')+`<form data-form="profile" id="profile-form">
      <section class="card"><h2>Назначение</h2>
      <p>Рекомендуемый профиль: Hybrid, средняя нагрузка. Время рассчитывается по упражнениям и отдыху. Проверь наличие коврика, двух гантелей по 5 кг, тип длинной резины 10 кг и кистевой эспандер 45 кг. Отметь подтверждённый инвентарь вручную.</p>
      <p><b>${recommendedDose ? 'Рекомендуемые направление и интенсивность' : 'Пользовательское назначение'}</b></p>
      ${recommend('all','Рекомендуемые настройки')}
      ${select('program','Направление',Object.entries(T.programs).filter(([k])=>k!=='mobility'||p.program==='mobility').map(([k,v])=>[k,v.name]),p.program,
        'Общая подготовка — всё тело без специальных навыков. Hybrid позволяет сочетать цели и выбирать приоритеты. Пресс — самостоятельное направление; гибкость входит в гимнастику и бокс.')}
      ${recommend('program')}
      <details class="settings-section" ${p.program==='hybrid'?'open':''}><summary><b>Приоритеты Hybrid</b><small>0 — выключить, 1 — обычный, 2 — повышенный</small></summary>${Object.entries(T.priorityLabels).map(([k,n])=>select('priority-'+k,n,[[0,'Выключено'],[1,'Обычный'],[2,'Приоритет']],p.priorities[k],k==='neck'?'Только мягкая изометрия; приоритет добавляет трапеции при наличии гантелей. Не выполнять при проблемах с шеей.':'Изменяет число и состав целевых блоков в цикле.')).join('')}</details>
      ${select('intensity','Интенсивность',Object.entries(T.levels).map(([k,v])=>[k,v.name]),p.intensity,
        'Лёгкая — проще движения и меньше объём. Средняя — умеренная работа. Жёсткая — более сложные доступные вариации и запас 1–2 повтора; отдых рассчитывается автоматически.')}
      ${recommend('intensity')}
      ${select('readiness','Готовность',[['ready','Готов к нагрузке'],['tired','Есть усталость'],['recovery','Выбираю восстановление']],p.readiness,
        'Усталость показывает предупреждение. Восстановление по выбору ставит мягкие движения и сохраняет позицию цикла, кроме запланированного дня восстановления.')}
      ${recommend('readiness')}
      <p class="muted">Ориентировочное время рассчитывается для каждого занятия. Подходы не сокращаются ради 30 минут. Если времени мало, сохрани тренировку и продолжи позже.</p>
      ${select('level','Уровень техники',[[1,'Осваиваю движения'],[2,'Базовая техника освоена']],p.level,
        'Уровень влияет на боксерские комбинации, баланс и гимнастическую опору. Обычные силовые упражнения доступны на обоих уровнях.')}
      ${recommend('level')}
      <label class="check"><input type="checkbox" name="checkups" ${p.checkups!==false?'checked':''}> Контрольные подходы</label><p class="muted">Контрольный подход появляется в цикле автоматически. Запиши чистые повторения с запасом 1–2; до отказа не нужно.</p></section>
      <details class="card settings-section"><summary><b>Инвентарь</b><small>Гантели, резина, опора и другое</small></summary><div class="gear-grid">${gear}</div>
      <label>Вес каждой гантели, кг<input name="weights" placeholder="5; 5" value="${e(p.weights.join('; '))}">
      ${hint('Укажи через точку с запятой. Для парных движений нужна пара одинакового веса. Сначала безопасный вес, затем небольшой шаг повышения после уверенных записей.')}</label>
      ${recommend('weights')}
      ${select('bandType','Тип длинной резины',[['','Уточни тип'],...Object.entries(bandTypes)],p.bandType,
        'Петля и трубка подходят для тяги к поясу. Для сгибания рук нужна трубка с ручками. Подтверди тип перед включением резины.')}
      <label>Длинная резина, кг<input type="number" name="bandKg" inputmode="decimal" step="0.1" min="0.1" max="100" value="${e(p.bandKg)}">
      ${hint('Укажи номинал производителя. Усилие зависит от растяжения.')}</label>${recommend('bandKg')}
      <label>Кистевой эспандер, кг<input type="number" name="gripperKg" inputmode="decimal" step="0.1" min="0.1" max="200" value="${e(p.gripperKg)}">
      ${hint('Номинал производителя. Изменение номинала снимает подтверждение готовности.')}</label>${recommend('gripperKg')}
      <label class="check"><input type="checkbox" name="gripReady" ${p.gripReady?'checked':''}> Могу плавно сжать и разжать 4 раза каждой рукой без боли и с запасом</label>
      ${hint('Включай после проверки на этом эспандере. Пропусти хват при боли или необходимости дожимать рывком.')}${recommend('gripReady','Снять подтверждение')}
      <label class="check"><input type="checkbox" name="pullupReady" ${p.pullupReady?'checked':''}> Турник надёжно закреплён, могу выполнить минимум 3 чистых подтягивания и безопасно сойти</label>${hint('Включай только при наличии безопасного турника. Подтягивания доступны при освоенной технике.')}<label>Другой инвентарь<textarea name="additional" maxlength="240" rows="2">${e(p.additional)}</textarea>
      ${hint('Свободная заметка; не меняет назначения автоматически. Для изменения плана используй флажки и числовые поля.')}</label></details>
      <details class="card settings-section"><summary><b>Условия и безопасность</b><small>Место и ограничения</small></summary>${recommend('space','Рекомендуемые условия')}
      ${spaceFields.map(([id,label,help])=>`<label class="check"><input type="checkbox" name="${id}" ${(p[id] ?? true)?'checked':''}> ${label}</label>${hint(help)}`).join('')}
      <fieldset><legend>Исключить нагрузку на</legend>
      ${hint('Флажки убирают движения, нагружающие выбранную область или требующие равновесия. При боли остановись.')}
      ${Object.entries(limits).map(([id,n])=>`<label class="check"><input type="checkbox" name="avoid" value="${id}" ${p.avoid.includes(id)?'checked':''}> ${n}</label>`).join('')}</fieldset></details>
      <details class="card settings-section"><summary><b>Отдых и дневник</b><small>Паузы, вес, звук</small></summary>
      <p class="muted">Отдых автоматический: для тяжёлых базовых движений до 150 сек, для вспомогательных обычно 60–90 сек. Таймер можно продлить.</p>
      <label>Цель веса тела, кг<input type="number" name="goal" min="20" max="300" step="0.1" value="${e(settings.goal)}">
      ${hint('Используется в графике дневника. Записи текущего веса также служат для наблюдения за динамикой. Оба значения оставляют нагрузку прежней: масса тела сама по себе не определяет силу.')}</label>
      <label class="check"><input type="checkbox" name="sound" ${settings.sound?'checked':''}> Звуковой сигнал и вибрация</label>
      ${hint('Влияет только на оповещение. На заблокированном экране iOS сигнал может не прозвучать.')}${recommend('sound')}</details>
      <section class="card sticky-preview"><button class="primary full">Применить настройки</button><details><summary>Посмотреть изменения в тренировке</summary><div id="settings-preview" aria-live="polite">${settingsPreview(candidate)}</div></details>${action('cancel-draft','Отменить изменения','text full')}</section>
      </form>
      ${T.blockedPain(state).length?'<section class="card"><h2>Ограничения после боли</h2><p>Движения исключены из новых планов. Возвращайся только после восстановления.</p>'+T.blockedPain(state).map(id=>'<div class="line between"><span>'+e(C.items[id].name)+'</span>'+action('clear-pain','Снять ограничение','text',id)+'</div>').join('')+'</section>':''}<details class="card settings-section"><summary><b>Резервная копия и обновления</b></summary><p>Дневник хранится в этом браузере. Импорт заменяет текущие записи после подтверждения.</p>
      <div class="line">${action('export','Скачать дневник','secondary')}${seenRaw ? action('export-original','Скачать исходные данные','text') : ''}</div>
      <label>Восстановить из JSON<input type="file" id="import" accept=".json,application/json"></label>
      ${localRollback() ? action('rollback','Восстановить предыдущую копию','secondary full') : ''}
      ${action('check-update','Проверить обновление','text full')}</details>`;
  }
  function settingsPreview(candidate) {
    if (!candidate) return '<p>Проверь введённые значения.</p>';
    const now = Date.now(), current = T.build(state,now), draft = T.build(candidate,now);
    const oldRows = planRows(current), newRows = planRows(draft);
    const differences = (from,to) => from.flatMap(row=>{
      const count = row.count - (to.find(x=>x.key===row.key)?.count || 0);
      return count > 0 ? [`<li>${e(row.name)} × ${count} · ${e(doseLabel(row))}</li>`] : [];
    });
    const added=differences(newRows,oldRows),removed=differences(oldRows,newRows);
    const cycleRows=s=>T.daysFor(T.profile(s)).map((_,d)=>T.build(s,now,d));
    const totals=plans=>({work:plans.flatMap(p=>p.steps).filter(x=>x.block==='work').length,abs:plans.flatMap(p=>p.steps).filter(x=>x.block==='work'&&C.items[x.id]?.family==='core').length,box:plans.flatMap(p=>p.steps).filter(x=>C.items[x.id]?.family==='box').length,gym:plans.flatMap(p=>p.steps).filter(x=>x.block==='skill'&&C.items[x.id]?.family!=='box').length,neck:plans.flatMap(p=>p.steps).filter(x=>C.items[x.id]?.family==='neck').length});
    const oldTotal=totals(cycleRows(state)),newTotal=totals(cycleRows(candidate));
    return `<h3>Весь цикл: сейчас → после применения</h3><p>Рабочие подходы: ${oldTotal.work} → ${newTotal.work} · пресс: ${oldTotal.abs} → ${newTotal.abs} · бокс: ${oldTotal.box} → ${newTotal.box} · гимнастика: ${oldTotal.gym} → ${newTotal.gym} · шея: ${oldTotal.neck} → ${newTotal.neck}</p><p class="muted">Это расчёт будущего цикла, а не фактическая статистика. Часть опций действует лишь на отдельные дни.</p><h3>Сейчас · ${e(current.title)}</h3>${planSummary(current)}
      <details><summary>Текущие упражнения и причины исключений</summary>${planDetails(current)}</details>
      <h3>Черновик · ${e(draft.title)}</h3>${planSummary(draft)}
      ${added.length ? '<h4>Добавится</h4><ul>'+added.join('')+'</ul>' : ''}
      ${removed.length ? '<h4>Уберётся</h4><ul>'+removed.join('')+'</ul>' : ''}
      ${!added.length && !removed.length ? '<p>Ближайшее назначение совпадает. Изменения могут затронуть другие дни цикла.</p>' : ''}
      ${T.active(state) ? '<p>Начатый план сохранён. Если в нём ещё нет подходов, на главной можно пересобрать его по новым настройкам.</p>' : ''}${planDetails(draft)}`;
  }
  function readProfile(data) {
    const raw = String(data.get('weights') ?? '').trim();
    const weights = raw ? raw.split(';').map(n=>Number(n.trim().replace(',','.'))) : [];
    if (weights.length > 8 || weights.some(n=>!Number.isFinite(n) || n <= 0 || n > 200)) return null;
    const candidate = {...state,v4:{...state.v4,profile:{...state.v4.profile}}}, p = candidate.v4.profile;
    p.gear = Object.fromEntries(Object.keys(C.equip).map(id=>[id,data.has('gear-'+id)]));
    p.weights = weights;
    for (const k of ['quiet','floor','steps','reach','gripReady','cooldown','pullupReady','checkups']) p[k]=data.has(k);
    for (const k of ['level','bandKg','gripperKg']) p[k]=Number(data.get(k));
    for (const k of ['additional','bandType','program','intensity','readiness']) if (data.has(k)) p[k]=String(data.get(k));
    const priorities=Object.fromEntries(Object.keys(T.priorityLabels).map(k=>[k,data.has('priority-'+k)?Number(data.get('priority-'+k)):T.profile(state).priorities[k]]));
    if(p.program==='hybrid'&&!Object.values(priorities).some(Boolean))return null;
    p.priorities=T.normalizePriorities(priorities);if(!p.gear.bar)p.pullupReady=false;
    if ((p.pushupCapacity != null &&
      (!Number.isInteger(p.pushupCapacity) || p.pushupCapacity < 0 || p.pushupCapacity > 100)) ||
      !(p.bandKg > 0 && p.bandKg <= 100) || !(p.gripperKg > 0 && p.gripperKg <= 200)) return null;
    p.avoid = data.getAll('avoid');
    candidate.settings = {...state.settings,sound:data.has('sound'),goal:Number(data.get('goal'))};
    return candidate;
  }
  function previewInput(input) {
    if (input.form?.dataset.form !== 'profile') return;
    const candidate = readProfile(new FormData(input.form));
    if (candidate) profileDraft = candidate;
    const node = document.querySelector('#settings-preview');
    if (node) node.innerHTML = settingsPreview(candidate);
  }
  function setRecommendation(key) {
    profileDraft = JSON.parse(JSON.stringify(profileDraft || state));
    const p = profileDraft.v4.profile, settings = profileDraft.settings ||= {};
    const recommended = {program:'hybrid',intensity:'medium',minutes:30,weights:[5,5],bandKg:10,gripperKg:45,gripReady:false,
      level:1,readiness:'ready',pushupCapacity:null,quiet:true,floor:true,steps:true,reach:true,cooldown:true,rest:60,sound:true};
    const space = ['quiet','floor','steps','reach','cooldown'];
    const keys = key === 'all' ? ['program','intensity','weights','bandKg','gripperKg','gripReady',...space] : key === 'space' ? space : [key];
    for (const name of keys) {
      if (key === 'all' && (['floor','steps','reach'].includes(name) && p[name] === false
        || ({weights:p.gear?.dumbbell,bandKg:p.gear?.band,gripperKg:p.gear?.gripper})[name])) continue;
      (name === 'rest' || name === 'sound' ? settings : p)[name] = recommended[name];
    }
    if (key === 'all') p.gear = {...p.gear,body:true};
    if (keys.includes('gripperKg')) p.gripReady = false;
    paint('profile',false);
  }

  function localRollback() { try { return localStorage.getItem(T.rollbackKey); } catch { return null; } }
  function restore(raw) {
    let candidate;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed) throw Error();
      candidate = T.migrate(parsed);
    } catch {
      announce('Файл не похож на резервную копию Training.');
      return;
    }
    if (!confirm('Восстановить дневник из этой копии? Текущий дневник будет сохранён для отката.')) return;
    try {
      const previous = localStorage.getItem(T.key);
      if (previous != null) localStorage.setItem(T.rollbackKey,previous);
      const next = JSON.stringify(candidate);
      localStorage.setItem(T.key,next);
      seenRaw = next;
      state = candidate;
      profileDraft = undefined;
      saveBlocked = false;
      announce('Дневник восстановлен.');
      paint('home');
    } catch { announce('Не удалось сохранить восстановленный дневник.'); }
  }
  function download(raw) {
    const url = URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'training-backup-'+T.dateKey()+'.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url),5000);
  }
  function unlock() {
    if ((state.settings?.sound ?? true) === false) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume().catch(() => {});
    } catch { /* Audio is optional. */ }
  }
  function beep() {
    if ((state.settings?.sound ?? true) === false || document.hidden) return;
    try {
      if (audio?.state === 'running') {
        const oscillator = audio.createOscillator(), gain = audio.createGain();
        oscillator.connect(gain).connect(audio.destination);
        oscillator.frequency.value = 740;
        gain.gain.value = .1;
        oscillator.start();
        oscillator.stop(audio.currentTime+.18);
      }
      navigator.vibrate?.([130,60,130]);
    } catch { /* A visual timer is always available. */ }
  }
  function tick() {
    const a = T.active(state);
    if (tab !== 'workout' || !a || !['work','rest'].includes(a.phase) || a.deadline == null) return;
    const secs = T.remaining(a), clock = document.querySelector('#clock');
    if (clock) {
      const cue = document.querySelector('#side-cue');
      if (cue) cue.textContent = sideCue(a,a.steps[a.cursor]);
      clock.textContent = fmt(secs);
      clock.closest('.timer').style.setProperty('--remaining',Math.min(100,100*secs/(a.phase === 'rest' ? a.restSeconds || 60 : a.steps[a.cursor].seconds || 1))+'%');
    }
    if (!secs) {
      if (a.release && a.phase === 'rest') {
        if (change((s,current)=>T.next(current))) { beep(); paint('workout',false); }
        return;
      }
      if (!change((s,copy) => T.expire(copy))) return;
      beep();
      if (clock) {
        document.querySelector('#clock-state').textContent = 'Время вышло';
        const toggle = document.querySelector('#clock-toggle');
        if (toggle) toggle.disabled = true;
        const next = document.querySelector('#next-set');
        if (next) next.disabled = false;
        const result = document.querySelector('#actual');
        if (result && !result.value) result.value = String(a.steps[a.cursor].target || a.steps[a.cursor].seconds);
      }
    }
  }

  function mark(skipped) {
    const a = T.active(state), x = a.steps[a.cursor];
    if (skipped && !confirm('Пропустить этот шаг?')) return;
    const secs = T.remaining(a);
    if (!a.release && !skipped && x.seconds && secs && !confirm('Записать подход до окончания таймера?')) return;
    const input = document.querySelector('#actual'), weight = document.querySelector('#actual-kg');
    if (!skipped && (!input?.reportValidity() || weight && !weight.reportValidity())) return;
    const reason = document.querySelector('#reason')?.value;
    if (a.release && !skipped && Number(input.value) < x.target && !reason) {
      announce('Выбери причину, чтобы записать результат ниже цели.'); return;
    }
    const result = {skipped, reason, value:Number(input?.value || (x.seconds ? Math.floor((x.seconds - secs)/(x.id && x.sides ? 2 : 1)) : NaN)),
      kg:weight?.value ? Number(weight.value) : a.release ? x.kg : null, effort:document.querySelector('#effort')?.value,
      technique:document.querySelector('#technique')?.checked};
    if (change((s,current) => T.mark(current,result))) {
      alternate = false;
      paint();
    } else if (!storageMessage) announce('Укажи фактические повторения или секунды.');
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-act]');
    if (!button) return;
    const {act,value} = button.dataset, a = T.active(state);
    const go = fn => { if (change(fn)) paint(); };
    switch (act) {
    case 'tab': alternate=false; paint(value); break;
    case 'choose-day': selectedDay=Number(value); paint('plan'); break;
    case 'clear-context': go(s=>T.saveContext(s,null)); break;
    case 'begin':
      if (T.build(state,Date.now(),tab==='plan'?selectedDay:null).intensity === 'hard' && !confirm('Оставляй 1–2 правильных повторения в запасе. При боли или головокружении остановись. Начать?')) return;
      if (change(s => T.start(s,Date.now(),tab==='plan'?selectedDay:null) || false)) { unlock(); paint('workout'); }
      break;
    case 'recommend': setRecommendation(value); break;
    case 'duration':
      profileDraft = {...(profileDraft || state),v4:{...state.v4,profile:{...(profileDraft || state).v4.profile,minutes:Number(value)}}};
      paint('profile',false);
      break;
    case 'cancel-draft': profileDraft=undefined; paint('profile',false); break;
    case 'restart-old': {
      if (!a || a.release || !confirm('Сохранить прежнее занятие как незавершённое и начать новый план?')) break;
      if (change(s=>T.finish(s,false) && !!T.start(s))) { unlock(); paint('workout'); }
      else if (!storageMessage) announce('Сначала настрой доступный план.');
      break;
    }
    case 'resume': unlock(); paint('workout'); tick(); break;
    case 'calibration': {const x=a?.steps[a.cursor],input=document.querySelector('#calibration-actual'),n=Number(input?.value);if(!x?.calibration||a.phase!=='work'||!Number.isInteger(n)||n<1||n>30){announce('Введи фактическое число от 1 до 30.');break;}go((s,current)=>T.mark(current,{value:n,kg:x.kg,technique:true,effort:'В самый раз'}));break;}
    case 'clear-pain': {if(confirm('Подтверждай только если движение снова безопасно и не вызывает боли. При сохраняющейся боли обратись к специалисту. Снять ограничение?')){if(change(s=>T.clearedPain(s,value)))paint('profile',false);}break;}
    case 'rebuild-active': {if(!a?.release||a.logs.length||a.phase!=='prep')break;if(confirm('Заменить ещё не начатый план текущими настройками?')){if(change(s=>{const old=T.active(s);if(!old||old.logs.length||old.phase!=='prep')return false;const day=old.program===T.profile(s).program?old.day:null;const now=Date.now();if(!T.build(s,now,day).steps.length){announce('При текущих условиях новое занятие недоступно.');return false;}s.v4.active=null;return !!T.start(s,now,day);}))paint('workout');}break;}
    case 'target': {
      const x = a?.steps[a.cursor];
      if (!a?.release || a.phase !== 'work' || !x || x.calibration) break;
      if (x.seconds && T.remaining(a) && !confirm('Таймер ещё идёт. Записать полный назначенный интервал?')) break;
      go((s,current)=>T.mark(current,{value:x.target,kg:x.kg,technique:true,effort:value==='easy'?'Легко':value==='hard'?'Тяжело':value==='normal'?'В самый раз':''}));
      break;
    }
    case 'reset-work':
      if (a?.release && confirm('Сбросить отсчёт и вернуться к подготовке?')) go((s,x)=>T.resetWork(x));
      break;
    case 'work': unlock(); go((s,x) => T.work(x)); break;
    case 'timer': unlock(); go((s,x) => T.toggleTimer(x)); break;
    case 'extend': unlock(); go((s,x) => T.extend(x,Number(value))); break;
    case 'next': go((s,x) => T.next(x)); break;
    case 'skip-rest': if (confirm('Пропустить оставшийся отдых?')) go((s,x) => T.next(x,Date.now(),true)); break;
    case 'mark': mark(false); break;
    case 'skip': mark(true); break;
    case 'finish':
    case 'abort':
      if (act === 'abort' && !confirm('Сохранить занятие как незавершённое? День программы сохранится.')) return;
      if (change(s => T.finish(s,act==='finish'))) paint('home');
      else if (!storageMessage) announce('Запиши хотя бы один основной шаг или сохрани занятие как незавершённое.');
      break;
    case 'alternatives': alternate=!alternate; paint(tab,false); break;
    case 'replace': {
      const replacement = T.alternatives(state,a).find(x=>x.id===value);
      if (replacement) {
        alternate=false;
        if (replacement.over && !confirm('План превысит лимит на '+fmt(replacement.over)+'. Принять замену?')) break;
        go((s,x) => { x.steps=replacement.steps; if (x.release) T.prep(x); });
      }
      break;
    }
    case 'demo-play':
    case 'frame':
    case 'view':
    case 'mirror': {
      const figure = button.closest('figure'), canvas = figure.querySelector('canvas');
      if (act === 'demo-play') { playDemonstration(canvas,button); break; }
      if (act === 'frame') {
        stopDemonstration();
        delete canvas.dataset.time;
        canvas.dataset.frame=value;
        for (const control of figure.querySelectorAll('[data-act="frame"]')) {
          control.classList.toggle('selected',control===button);
          control.setAttribute('aria-pressed',String(control===button));
        }
        canvas.setAttribute('aria-label', canvas.getAttribute('aria-label').split(' · ')[0]+' · '+button.textContent);
      }
      if (act === 'view') canvas.dataset.view=String((Number(canvas.dataset.view)+1)%3);
      if (act === 'mirror') {
        canvas.dataset.mirror=canvas.dataset.mirror==='1'?'0':'1';
        const mirror = canvas.dataset.mirror==='1';
        button.setAttribute('aria-pressed',String(mirror));
        const labels = demonstration(canvas.dataset.exercise)?.labels;
        if (labels?.length > 1) {
          for (const control of figure.querySelectorAll('[data-act="frame"]')) {
            const original = labels[Number(control.dataset.value)];
            if (original) control.textContent = phaseLabel(original, mirror);
          }
          if (canvas.dataset.time === undefined) {
            const original = labels[Number(canvas.dataset.frame)];
            if (original) canvas.setAttribute('aria-label',
              canvas.getAttribute('aria-label').split(' · ')[0]+' · '+phaseLabel(original, mirror));
          }
        }
      }
      paintPose(canvas);
      break;
    }
    case 'open-legacy': legacyDate=value; paint('legacy'); break;
    case 'legacy':
      legacyDate=value;
      if (a) { paint('legacy'); return; }
      if (change(s => T.resumeLegacy(s,value) || false)) paint('workout');
      break;
    case 'delete-weight':
      if (confirm('Удалить запись веса?')) go(s => { s.weight=s.weight.filter(w => w.date!==value); });
      break;
    case 'export': download(JSON.stringify(state,null,2)); break;
    case 'export-original': if (seenRaw) download(seenRaw); break;
    case 'rollback': { const raw=localRollback(); if (raw) restore(raw); break; }
    case 'check-update':
      if (!registration) announce('Проверка обновлений доступна при запуске через HTTP или HTTPS.');
      else registration.update().then(() => { if (!waiting) announce('Проверка обновлений завершена.'); })
        .catch(() => announce('Нет связи с сервером обновлений.'));
      break;
    case 'update': waiting?.postMessage({type:'ACTIVATE'}); break;
    }
  });
  document.addEventListener('input', event => {
    const input = event.target;
    if (input.name === 'gripperKg' && input.form?.elements.gripReady) input.form.elements.gripReady.checked = false;
    previewInput(input);
    if (input.dataset.draft && T.active(state)) {
      change((s,a) => { a[input.dataset.draft] = input.type === 'checkbox' ? input.checked : input.value; });
    }
    if (input.dataset.filter === 'q') {
      filters.q=input.value;
      document.querySelector('#library-items').innerHTML=libraryResults();
    }
  });
  document.addEventListener('change', async event => {
    const input = event.target;
    previewInput(input);
    if (input.dataset.filter && input.dataset.filter !== 'q') {
      filters[input.dataset.filter]=input.value;
      document.querySelector('#library-items').innerHTML=libraryResults();
    }
    if (input.hasAttribute('data-history')) { progressExercise=input.value; paint(tab,false); }
    if (input.id === 'import' && input.files?.[0]) {
      try { restore(await input.files[0].text()); } catch { announce('Не удалось открыть файл.'); }
      input.value='';
    }
  });
  document.addEventListener('toggle',event => {
    const details = event.target;
    if (!details.open || !details.dataset.entry) return;
    const box = details.querySelector('[data-library-body]');
    if (box.childNodes.length) return;
    const x = C.items[details.dataset.entry];
    box.innerHTML = `<p class="muted">Начальная цель · ${x.base} ${x.unit === 'sec' ? 'сек' : 'повт.'}${x.sides ? ' на сторону' : ''}</p>` + technique({...x,pose:T.poseVerified(x.id) ? x.pose : null});
    box.querySelectorAll('canvas[data-pose]').forEach(paintPose);
  },true);
  document.addEventListener('submit', event => {
    const form=event.target, data=new FormData(form);
    if (!form.dataset.form) return;
    event.preventDefault();
    if(form.dataset.form==='context'){
      const choice=data.get('time-choice');
      const minutes=choice==='custom'?Number(data.get('minutes')):Number(choice);
      if(choice==='custom'&&(!Number.isInteger(minutes)||minutes<10||minutes>130)){announce('Укажи от 10 до 130 минут.');return;}
      const input=Object.fromEntries(['location','food','bandType','bandKg'].map(k=>[k,data.get(k)]));
      for(const k of ['lowSleep','lowEnergy','lowWater','ill','dizzy','pain','quiet','noFloor','noSteps','noReach'])input[k]=data.get(k)==='on';
      for(const k of ['equipment','soreness'])input[k]=data.getAll(k);
      input.weights=String(data.get('weights')||'').trim().split(/[;\s]+/).filter(Boolean).map(n=>Number(n.replace(',','.')));
      if(input.location==='temporary'&&input.equipment.includes('dumbbell')&&(!input.weights.length||input.weights.length>8||input.weights.some(n=>!Number.isFinite(n)||n<=0||n>200))){announce('Укажи вес каждой гантели, например 5; 5.');return;}
      if(input.location==='temporary'&&input.equipment.includes('band')&&(!input.bandType||!(Number(input.bandKg)>0&&Number(input.bandKg)<=100))){announce('Укажи тип и номинал резины.');return;}
      if(change(s=>T.saveContext(s,{...input,minutes})))paint(tab,false);
      return;
    }
    if(form.dataset.form==='goals'){const values=Object.fromEntries(Object.keys(T.goalSpecs).map(k=>[k,Number(data.get(k))]));if(!change(s=>T.saveGoals(s,values))){announce('Проверь значения целей.');return;}paint('progress',false);return;}
    if(form.dataset.form==='wellness'){
      const kind=data.get('kind'),cm=data.get('cm');
      if((!kind&&cm)||!change(s=>T.saveWellness(s,data.get('food'),kind?{kind,date:data.get('date'),cm:Number(cm)}:null))){announce('Проверь дату, вид замера и обхват.');return;}
      paint('progress',false);return;
    }
    if(form.dataset.form==='split'){const cm=data.get('cm');if(cm==null||String(cm).trim()===''||!change(s=>T.saveSplit(s,String(data.get('kind')),Number(cm),String(data.get('date')))))return;paint('progress',false);return;}
    if (form.dataset.form === 'weight') {
      const date=String(data.get('date')),kg=Number(data.get('kg'));
      if (!T.goodDate(date) || !Number.isFinite(kg) || kg < 20 || kg > 300) return;
      if (change(s => { s.weight=[...s.weight.filter(w=>w.date!==date),{date,kg}].sort((a,b)=>a.date.localeCompare(b.date)); })) paint(tab,false);
      return;
    }
    const candidate = readProfile(data);
    if (!candidate) { announce('Проверь числовые поля, список гантелей и оставь хотя бы один приоритет Hybrid.'); return; }
    if (commit(candidate)) {
      profileDraft = undefined;
      announce(T.active(state)?'Профиль сохранён. Начатый план не изменён.':'Профиль сохранён. Следующая тренировка пересчитана.');
      paint('home');
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === T.key || event.key === null) announce('Дневник изменился в другой вкладке. Перезагрузи страницу перед следующим изменением.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopDemonstration();
    else tick();
  });
  window.addEventListener('pagehide',stopDemonstration);
  window.addEventListener('pageshow',tick);
  setInterval(tick,250);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let controller = navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const current = navigator.serviceWorker.controller;
      const updated = controller && current && current !== controller;
      controller = current;
      if (updated) location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then(reg => {
      registration=reg;
      const show = () => { waiting=reg.waiting; paintStatus(); };
      show();
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange',show));
    }).catch(() => announce('Офлайн-кэш недоступен в этом браузере.'));
  }
  paint('home',false);
  tick();
})();
