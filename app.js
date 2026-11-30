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
  const limits = {wrist:'Кисти', shoulder:'Плечи', knee:'Колени', back:'Спина', balance:'Равновесие'};
  const effort = ['', 'Легко', 'В самый раз', 'Тяжело'];
  const disciplines = Object.entries(T.programs).filter(([id]) => id !== 'hybrid');
  const filters = {q:'',tag:'',muscle:'',gear:'',level:''};
  let tab='home', state, seenRaw, saveBlocked=false, storageMessage='', waiting, registration, audio;
  let alternate = false, progressExercise = '';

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
    tab = target;
    const focusId = !focus ? document.activeElement?.id : '';
    if (focus) {
      window.scrollTo(0,0);
      app.focus({preventScroll:true});
    }
    app.innerHTML = ({home,workout,library,progress,profile,legacy})[tab]();
    nav.innerHTML = tabs.map(([id,name]) => {
      const selected = tab === id || tab === 'workout' && id === 'home' || tab === 'legacy' && id === 'progress';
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
    return `<section class="hero active-hero"><p class="eyebrow">ЗАНЯТИЕ СОХРАНЕНО</p><h1>${e(title(a))}</h1>
      <p>Шаг ${Math.min(a.cursor+1,a.steps.length)} из ${a.steps.length} · ${dateLabel(a.date)}</p>
      ${action('resume','Продолжить тренировку <span>↗</span>','primary full')}</section>`;
  }
  function title(a) {
    return a.title || TrainingLegacy.plan[a.day]?.title || 'Тренировка прежней версии';
  }
  function home() {
    const p = T.profile(state), a = T.active(state), today = T.build(state);
    const program = T.programs[p.program], last = state.weight.at(-1);
    const completed = T.records(state).filter(r => r.finished);
    const done = completed.length + Object.values(state.sessions).filter(r => r.finished).length;
    const recent = completed.some(r => {
      const elapsed = Date.now()-Date.parse(r.finishedAt || r.started);
      return elapsed >= 0 && elapsed < 24*3600000;
    });
    const pending = Object.entries(state.sessions).filter(([,v]) => !v.finished && (v.started || Object.keys(v.sets).length || Object.keys(v.values).length))
      .sort(([x],[y]) => y.localeCompare(x));
    const selectedGear = Object.entries(C.equip).filter(([id]) => p.gear[id] && id !== 'body').map(([,label]) => label);
    const nextPose = C.items[today.steps.find(x => x.group === 'Основная часть')?.id]?.pose || 'breath';
    return `${a ? dashboardActive(a) : `<section class="hero">
      <canvas class="hero-pose" data-pose="${nextPose}" width="520" height="420" aria-hidden="true"></canvas>
      <div class="hero-content"><p class="eyebrow">${e(program.name)} / ЦИКЛ ${today.cycle}</p>
      <h1>${e(today.title)}</h1><div class="hero-meta">${pill('≈ '+T.minute(T.estimate(today.steps))+' мин')}${pill(T.levels[today.intensity].name)}</div>
      ${action('begin','Начать тренировку <span>↗</span>','primary full')}</div></section>`}
      ${recent && !a ? '<p class="callout">За последние сутки уже было занятие. Если мышцы не восстановились, выбери лёгкий день.</p>' : ''}
      ${today.missing.length && !a ? '<p class="callout">План укорочен с учётом инвентаря, места, ограничений или времени.</p>' : ''}
      <section class="card choices"><div><label for="program">Направление</label><select id="program" data-setting="program">
      ${Object.entries(T.programs).map(([id,v]) => option(id,v.name,p.program)).join('')}</select></div>
      <div><label for="readiness">Готовность</label><select id="readiness" data-setting="readiness">
      ${[['ready','Готов к нагрузке'],['tired','Есть усталость'],['recovery','Нужно восстановление']].map(([id,n]) => option(id,n,p.readiness)).join('')}</select></div>
      <div class="span"><h2>Интенсивность</h2><div class="segmented">${Object.entries(T.levels).map(([id,v]) => action('intensity',v.name,
        p.intensity===id?'selected':'',id,`aria-pressed="${p.intensity===id}"`)).join('')}</div>
      <p class="muted">Запас ${T.levels[p.intensity].reserve} правильных повторения в силовых подходах.</p></div>
      <div class="span line between"><span>${e(selectedGear.join(' · ') || (p.gear.body ? 'Собственный вес' : 'Инвентарь выключен'))}</span>
      ${action('tab','Инвентарь','text','profile')}</div></section>
      <div class="stats"><section class="card"><small>Завершено занятий</small><strong>${done}</strong></section>
      <section class="card"><small>Последний вес</small><strong>${last ? e(last.kg)+' <small>кг</small>' : '—'}</strong></section></div>
      ${pending.length ? `<section class="card"><h2>Незавершённые занятия из дневника</h2>${pending.map(([d]) =>
        `<div class="line between"><span>${dateLabel(d)} · ${e(T.legacyPlan(state,d).title)}</span>${action('legacy',a?'Открыть':'Продолжить','text',d)}</div>`).join('')}</section>` : ''}
      <section class="card"><div class="line between"><h2>План цикла</h2>${pill('День '+(today.day+1)+' / '+program.days.length)}</div>
      <ol class="route">${program.days.map(([name],i) => `<li ${i === today.day ? 'aria-current="step"' : ''}><span>${i < today.day?'✓':i+1}</span><b>${e(name)}</b></li>`).join('')}</ol></section>
      <p class="muted safety-note">При боли, головокружении или недомогании остановись. Возвращайся к тренировке, когда восстановишься.</p>`;
  }

  function visual(x,mirror=false) {
    if (!x?.pose || !P.count(x.pose)) return '';
    const count = P.count(x.pose);
    return `<figure class="visual"><canvas width="640" height="390" data-pose="${e(x.pose)}" data-frame="0" data-view="0"
      data-mirror="${mirror ? '1' : '0'}" role="img" aria-label="${e(x.name)} · исходное положение">Положение тела описано в инструкции ниже.</canvas>
      <figcaption><div class="frame-row" aria-label="Кадры упражнения">${Array.from({length:count},(_,i) =>
        action('frame',i===0?'Старт':i===1?'Движение':'Финиш',i===0?'selected':'',i,`aria-pressed="${i===0}"`)).join('')}</div>
      <div class="line">${action('view','Ракурс','text')}${x.sides || x.family === 'box' ? action('mirror','Другая сторона','text') : ''}</div></figcaption></figure>`;
  }
  function paintPose(canvas) {
    P.render(canvas,canvas.dataset.pose,Number(canvas.dataset.frame || 0),Number(canvas.dataset.view || 0),canvas.dataset.mirror === '1');
  }
  function technique(x,mirror) {
    if (!x) return '';
    const source = C.links[x.source];
    const variants = Object.values(C.items).filter(y => y.family === x.family && y.id !== x.id);
    const easier = variants.find(y => y.level <= x.level && y.gear.length <= x.gear.length);
    const harder = variants.find(y => y.level > x.level || y.gear.length > x.gear.length);
    return `${visual(x,mirror)}
      <details class="instructions"><summary>Как выполнять</summary><div class="teaching">
      <p><b>${e(x.primary)}</b> · ${e(x.secondary)}</p><p>${e(x.setup)}</p>
      <ol>${x.steps.map(step => `<li>${e(step)}</li>`).join('')}</ol>
      <p>${e(x.breathing)}</p><p><b>Частая ошибка</b> · ${e(x.error)}</p>
      <p><b>Как изменить нагрузку</b> · ${e(easier ? 'Попробуй «'+easier.name+'».' : 'Начни с меньшей амплитуды и снизь темп.')}
      ${e(harder ? ' Когда движение даётся уверенно, оцени «'+harder.name+'».' : ' Увеличивай нагрузку только при устойчивой технике.')}</p>
      <p class="muted">При боли, головокружении или недомогании прерви подход.</p>
      ${source ? `<a href="${e(source[1])}" rel="noopener noreferrer" target="_blank">${e(source[0])}</a> <small>· ${e(x.sourceStatus)}</small>` : '<small>Источник для этого варианта требует проверки.</small>'}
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
    const x = a.steps[a.cursor], next = a.steps[a.cursor+1];
    const intensity = T.levels[a.intensity || a.mode] || T.levels.medium;
    const h = `<div class="line between workout-heading"><span class="eyebrow">${e(a.program ? T.programs[a.program]?.name : 'Прежняя программа')} · ${e(intensity.name)}</span>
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
      ${action('next', next?.name === x?.name ? 'Следующий подход' : 'Продолжить','primary full','',
       'id="next-set" '+(T.remaining(a)>0?'disabled':''))}
      <p class="muted">После сигнала нажми «Продолжить», когда будешь готов. На заблокированном экране iOS сигнал может не прозвучать.</p></section>`;
    const aliases = {'Перемещения':'steps','Лёгкий бой с тенью':'shadow','Свободный бой с тенью':'shadow'};
    const card = C.items[x.id || aliases[x.name]] || Object.values(C.items).find(item => item.name === x.name);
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
      ${x.slot && !alternate ? action('alternatives','Заменить упражнение','secondary full') : ''}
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
  function replacements(a) {
    const options = T.alternatives(state,a);
    return `<div class="replacement"><h3>Замена для той же цели</h3>${options.map(({id}) => `<div class="line between">
      <span>${e(C.items[id].name)}<small>${e(C.items[id].primary)} · ${e(C.items[id].gear.map(g => C.equip[g]).join(', ') || 'Без инвентаря')}</small></span>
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
      && (!filters.tag || x.tags.includes(filters.tag)) && (!filters.muscle || x.primary.split(', ').includes(filters.muscle))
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
      <section class="card"><h2>Масса тела</h2>${weights.length > 1 ? weightChart(weights) +
      `<p class="muted">Изменение с первой записи · ${e((last.kg - first.kg).toFixed(1))} кг</p>` : '<p class="muted">График появится после второй записи веса.</p>'}
      <p class="muted">Индивидуальная цель · ${e(state.settings?.goal ?? T.backupDefaults.goal)} кг</p>
      <form data-form="weight"><div class="form-grid"><label>Дата<input type="date" name="date" value="${T.dateKey()}" required></label>
      <label>Вес, кг<input type="number" step="0.1" min="20" max="300" name="kg" required inputmode="decimal"></label></div>
      <button class="primary full">Записать вес</button></form>
      ${weights.slice().reverse().map(w => `<div class="line between history-row"><span>${dateLabel(w.date)} · ${e(w.kg)} кг</span>
        ${action('delete-weight','Удалить','text',w.date)}</div>`).join('')}</section>
      <section class="card"><h2>Результаты упражнений</h2>${names.length ? `<label>Упражнение<select id="history-exercise" data-history>
      ${option('','Выбери упражнение',progressExercise)}${names.map(([id,n]) => option(id,n,progressExercise)).join('')}</select></label>
      ${recent.length ? `<p class="line">${bestSec ? pill('Лучшее удержание · '+bestSec+' сек') : ''}
        ${bestRep ? pill('С чистой техникой · '+bestRep+' повт.') : ''}${bestKg ? pill('Записанная нагрузка · '+bestKg+' кг') : ''}</p>` : ''}
      ${recent.map(l => `<div class="history-row">${dateLabel(l.date)} · ${e(resultText(l))}</div>`).join('')}` :
      '<p class="muted">Здесь появятся записанные подходы, удержания и повторения.</p>'}</section>
      <section class="card"><h2>История тренировок</h2>${sessions.map(({r,d,entry}) => r ? `<details class="history-row"><summary>
      ${dateLabel(d)} · ${e(title(r))} ${r.finished ? '✓' : '· Не завершено'}</summary><p>${e(r.note || '')}</p>
      ${r.logs.map(l => `<div class="history-row"><b>${e(l.name)}</b><small>${e(resultText(l))}</small></div>`).join('')}</details>` :
      `<div class="line between history-row"><span>${dateLabel(d)} · ${e(T.legacyPlan(state,d).title)}${entry.finished ? ' ✓' : ''}</span>
      ${action('open-legacy','Открыть','text',d)}</div>`).join('') || '<p class="muted">Завершённые и сохранённые занятия появятся здесь.</p>'}</section>
      <section class="card"><h2>Питание и восстановление</h2><p>Для набора массы добавляй еду постепенно. Включай в рацион достаточное количество белка и давай себе время на сон и восстановление.</p>
      <p><a href="https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/" rel="noopener noreferrer" target="_blank">NHS · набор веса</a></p>
      <p><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" rel="noopener noreferrer" target="_blank">ACSM 2026 · рекомендации по силовой нагрузке</a></p></section>`;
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
  function profile() {
    const p = T.profile(state), settings = {...T.backupDefaults,...state.settings};
    return heading('НАСТРОЙКИ','Профиль')+`<form data-form="profile">
      <section class="card"><h2>Инвентарь</h2><div class="gear-grid">${Object.entries(C.equip).map(([id,label]) =>
        `<label class="gear"><span aria-hidden="true">${gearIcons[id]}</span><b>${e(label)}</b><input name="gear-${id}" type="checkbox" ${p.gear[id]?'checked':''}></label>`).join('')}</div>
      <label>Вес каждой гантели, кг<input name="weights" placeholder="5; 5" value="${e(p.weights.join('; '))}"></label>
      <small>Перечисли веса через точку с запятой. Количество определяется по списку.</small>
      <div class="form-grid"><label>Тип длинной резины<select name="bandType">${[['loop','Петля'],['tube','Трубка с ручками'],['flat','Лента']].map(([id,n]) => option(id,n,p.bandType)).join('')}</select></label>
      <label>Длинная резина, кг<input type="number" name="bandKg" inputmode="decimal" step="0.1" min="0.1" max="100" value="${e(p.bandKg)}"></label></div>
      <label>Кистевой эспандер, кг<input type="number" name="gripperKg" inputmode="decimal" step="0.1" min="0.1" max="200" value="${e(p.gripperKg)}"></label>
      <label class="check"><input type="checkbox" name="gripReady" ${p.gripReady?'checked':''}> Могу плавно сжать и разжать 4 раза каждой рукой без боли и с запасом усилия</label>
      <p class="muted">Кистевой эспандер служит для хвата. Если 45 кг пока тяжело, оставь проверку выключенной и начни с мягкого разгибания пальцев.</p>
      <label>Другой инвентарь<textarea name="additional" maxlength="240" rows="2">${e(p.additional)}</textarea></label></section>
      <section class="card"><h2>Условия тренировки</h2>
      <div class="form-grid"><label>Время, мин<input type="number" name="minutes" min="10" max="30" inputmode="numeric" required value="${e(p.minutes)}"></label>
      <label>Уровень<select name="level">${option(1,'Осваиваю движения',p.level)}${option(2,'Базовая техника освоена',p.level)}</select></label></div>
      ${[['quiet','Тихий режим'],['floor','Есть место, чтобы лечь'],['steps','Есть место для коротких шагов'],['reach','Есть место вытянуть руки']].map(([id,label]) =>
        `<label class="check"><input type="checkbox" name="${id}" ${p[id]?'checked':''}> ${label}</label>`).join('')}
      <fieldset><legend>Исключить нагрузку на</legend>${Object.entries(limits).map(([id,n]) =>
        `<label class="check"><input type="checkbox" name="avoid" value="${id}" ${p.avoid.includes(id)?'checked':''}> ${n}</label>`).join('')}</fieldset></section>
      <section class="card"><h2>Таймер и цель</h2><div class="form-grid">
      <label>Силовой отдых<select name="rest">${[...new Set([60,75,90,120,Number(settings.rest)])].filter(n => Number.isFinite(n)).sort((a,b)=>a-b)
        .map(n=>option(n,n+' сек',Number(settings.rest))).join('')}</select></label>
      <label>Цель веса, кг<input type="number" name="goal" min="20" max="300" step="0.1" inputmode="decimal" value="${e(settings.goal)}"></label></div>
      <label class="check"><input type="checkbox" name="sound" ${settings.sound?'checked':''}> Звуковой сигнал и вибрация</label>
      <p class="muted">При блокировке экрана iOS звук может не сработать. Таймер сверяется с часами при возвращении.</p>
      <button class="primary full">Сохранить профиль</button></section></form>
      <section class="card"><h2>Резервная копия</h2><p>Дневник хранится в этом браузере. Импорт заменяет текущие записи после подтверждения.</p>
      <div class="line">${action('export','Скачать дневник','secondary')}${seenRaw ? action('export-original','Скачать исходные данные','text') : ''}</div>
      <label>Восстановить из JSON<input type="file" id="import" accept=".json,application/json"></label>
      ${localRollback() ? action('rollback','Восстановить предыдущую копию','secondary full') : ''}
      ${action('check-update','Проверить обновление','text full')}</section>
      <section class="card"><h2>Гимнастическая подготовка</h2><p>Сначала освой безболезненную опору и контроль корпуса у пола. Переход к перевёрнутым положениям обсуждай очно с тренером на оборудованной площадке.</p></section>`;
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
    if (!a || !['work','rest'].includes(a.phase) || a.deadline == null) return;
    const secs = T.remaining(a), clock = document.querySelector('#clock');
    if (clock) {
      clock.textContent = fmt(secs);
      clock.closest('.timer').style.setProperty('--remaining',Math.min(100,100*secs/(a.phase === 'rest' ? a.restSeconds || 60 : a.steps[a.cursor].seconds || 1))+'%');
    }
    if (!secs) {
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
    if (!skipped && x.seconds && secs && !confirm('Записать подход до окончания таймера?')) return;
    const input = document.querySelector('#actual'), weight = document.querySelector('#actual-kg');
    if (!skipped && (!input.reportValidity() || weight && !weight.reportValidity())) return;
    const result = {skipped, value:Number(input?.value || (x.seconds ? Math.floor((x.seconds - secs)/(x.id && x.sides ? 2 : 1)) : NaN)),
      kg:weight?.value ? Number(weight.value) : null, effort:document.querySelector('#effort')?.value,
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
    case 'begin':
      if (T.build(state).intensity === 'hard' && !confirm('Оставляй 1–2 правильных повторения в запасе. При боли или головокружении остановись. Начать?')) return;
      if (change(s => T.start(s))) { unlock(); paint('workout'); }
      break;
    case 'resume': unlock(); paint('workout'); tick(); break;
    case 'intensity': go(s => { s.v4.profile.intensity=value; }); break;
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
        go((s,x) => { x.steps=replacement.steps; });
      }
      break;
    }
    case 'frame':
    case 'view':
    case 'mirror': {
      const figure = button.closest('figure'), canvas = figure.querySelector('canvas');
      if (act === 'frame') {
        canvas.dataset.frame=value;
        for (const control of figure.querySelectorAll('[data-act="frame"]')) {
          control.classList.toggle('selected',control===button);
          control.setAttribute('aria-pressed',String(control===button));
        }
        canvas.setAttribute('aria-label', canvas.getAttribute('aria-label').split(' · ')[0]+' · '+button.textContent);
      }
      if (act === 'view') canvas.dataset.view=String((Number(canvas.dataset.view)+1)%3);
      if (act === 'mirror') canvas.dataset.mirror=canvas.dataset.mirror==='1'?'0':'1';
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
    if (input.name === 'gripperKg' && Number(input.value) !== Number(T.profile(state).gripperKg)) {
      input.form.elements.gripReady.checked=false;
    }
    if (input.dataset.setting) {
      if (change(s => { s.v4.profile[input.dataset.setting]=input.value; })) paint(tab,false);
    }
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
    box.innerHTML = `<p class="muted">Начальная цель · ${x.base} ${x.unit === 'sec' ? 'сек' : 'повт.'}${x.sides ? ' на сторону' : ''}</p>` + technique(x);
    box.querySelectorAll('canvas[data-pose]').forEach(paintPose);
  },true);
  document.addEventListener('submit', event => {
    const form=event.target, data=new FormData(form);
    if (!form.dataset.form) return;
    event.preventDefault();
    if (form.dataset.form === 'weight') {
      const date=String(data.get('date')),kg=Number(data.get('kg'));
      if (!T.goodDate(date) || !Number.isFinite(kg) || kg < 20 || kg > 300) return;
      if (change(s => { s.weight=[...s.weight.filter(w=>w.date!==date),{date,kg}].sort((a,b)=>a.date.localeCompare(b.date)); })) paint(tab,false);
      return;
    }
    const raw=String(data.get('weights')).trim();
    const weights=raw ? raw.split(';').map(n=>Number(n.trim().replace(',','.'))) : [];
    if (weights.length > 8 || weights.some(n=>!Number.isFinite(n) || n <= 0 || n > 200)) {
      announce('Укажи вес каждой гантели через точку с запятой, например «5; 5».'); return;
    }
    if (change(s => {
      const p = s.v4.profile;
      p.gear=Object.fromEntries(Object.keys(C.equip).map(id=>[id,data.has('gear-'+id)]));
      p.weights=weights;
      for (const key of ['quiet','floor','steps','reach','gripReady']) p[key]=data.has(key);
      for (const key of ['level','minutes','bandKg','gripperKg']) p[key]=Number(data.get(key));
      for (const key of ['additional','bandType']) p[key]=String(data.get(key));
      p.avoid=data.getAll('avoid');
      s.settings={...s.settings, sound:data.has('sound'),rest:Number(data.get('rest')),goal:Number(data.get('goal'))};
    })) { announce('Профиль сохранён.'); paint(tab,false); }
  });
  window.addEventListener('storage', event => {
    if (event.key === T.key || event.key === null) announce('Дневник изменился в другой вкладке. Перезагрузи страницу перед следующим изменением.');
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('pageshow',tick);
  setInterval(tick,250);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (controlled && waiting) location.reload();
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
