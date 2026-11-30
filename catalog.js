/* Exercise names and technique for legacy entries live in legacy.js. */
window.TrainingCatalog = (() => {
  const items = Object.create(null);
  const links = {
    nhs: ['NHS · разминка', 'https://www.nhs.uk/live-well/exercise/strength-and-resistance/body-blast-warm-up/'],
    ace: ['ACE · библиотека упражнений', 'https://www.acefitness.org/resources/everyone/exercise-library/'],
    mayo: ['Mayo Clinic · силовые упражнения', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/fitness-basics/hlv-20049447'],
    row: ['Mayo Clinic · тяга гантели (видео)', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/bent-over-row/vid-20084680'],
    squat: ['Mayo Clinic · приседание (видео)', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/squat/vid-20084663'],
    crunch: ['Mayo Clinic · скручивание (видео)', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/abdominal-crunch/vid-20084664'],
    tubing: ['Mayo Clinic · тяга длинной трубки (видео)', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/bent-over-row/vid-20084668'],
    bridge: ['ACE · ягодичный мостик', 'https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/'],
    bird: ['ACE · противоположные рука и нога', 'https://www.acefitness.org/resources/everyone/exercise-library/14/bird-dog/'],
    plank: ['ACE · планка', 'https://www.acefitness.org/resources/everyone/exercise-library/32/front-plank/'],
    scapular: ['ACE · движение лопаток в опоре', 'https://www.acefitness.org/resources/everyone/exercise-library/259/ckc-parascapular-exercises/'],
    hand: ['NHS · движения пальцев', 'https://www.gatesheadhealth.nhs.uk/resources/hand-finger-function-exercises/'],
    box: ['England Boxing · домашние занятия', 'https://www.englandboxing.org/members/stay-active/'],
    footwork: ['England Boxing · руководство тренера', 'https://www.englandboxing.org/wp-content/uploads/2022/03/EB_Boxing-Coaching-Handbook-Part-1_v8-002.pdf'],
    shadow: ['England Boxing · бой с тенью', 'https://www.englandboxing.org/news_articles/shadow-boxing-drills-with-mick-driscoll/'],
  };
  const families = {
    warm: ['mobility', 'Всё тело', 'Координация', '', 'nhs'],
    mobility: ['mobility gym', 'Всё тело', 'Координация', '', 'nhs'],
    push: ['strength gym', 'Грудь, плечи', 'Трицепс, корпус', 'wrist shoulder', 'ace'],
    overhead: ['strength gym', 'Плечи', 'Трицепс, корпус', 'shoulder', 'mayo'],
    pull: ['strength', 'Спина', 'Бицепс, задняя часть плеча', 'shoulder back', 'mayo'],
    arms: ['strength', 'Руки', 'Предплечья', 'wrist shoulder', 'mayo'],
    squat: ['strength gym boxing', 'Бёдра, ягодицы', 'Корпус', 'knee', 'ace'],
    lunge: ['strength gym boxing', 'Бёдра, ягодицы', 'Икры, корпус', 'knee balance', 'ace'],
    hinge: ['strength gym', 'Ягодицы, задняя поверхность бедра', 'Спина', 'back', 'ace'],
    calf: ['strength gym', 'Икры', 'Стопы', 'balance', 'mayo'],
    core: ['core gym', 'Корпус', 'Ягодицы, плечи', 'back', 'ace'],
    support: ['gym core', 'Корпус, плечи', 'Бёдра', 'wrist shoulder', 'ace'],
    balance: ['gym mobility', 'Бёдра, ягодицы', 'Стопы, корпус', 'balance', 'ace'],
    box: ['boxing', 'Плечи, ноги', 'Корпус', 'shoulder knee balance', 'box'],
    grip: ['strength', 'Предплечья', 'Мышцы кисти', 'wrist', null],
  };
  const equip = {
    body: 'Собственный вес', mat: 'Коврик', dumbbell: 'Гантели', band: 'Длинная резина',
    gripper: 'Кистевой эспандер', bar: 'Турник', parallettes: 'Паралетсы', support: 'Устойчивая опора', wall: 'Стена', towel:'Полотенце',
  };

  function add(id, name, family, options = {}) {
    const [tags, primary, secondary, restrictions, reference] = families[family];
    const old = TrainingLegacy.details[name];
    const { setup, action, error, pose, ...extra } = options;
    const instruction = action ?? old?.[1] ?? '';
    items[id] = {
      id, name, family, tags: tags.split(' '), primary, secondary,
      restrictions: restrictions.split(' ').filter(Boolean), gear: ['body'], level: 1,
      room: 'spot', noise: 'quiet', unit: 'reps', base: 8, sides: false, cadence: 4,
      setup: setup ?? old?.[0] ?? '',
      steps: Array.isArray(instruction) ? instruction : instruction.split(/(?<=[.!?])\s+/),
      error: error ?? old?.[2] ?? '',
      breathing: ['box', 'warm', 'core', 'support', 'balance', 'mobility'].includes(family)
        ? 'Дыши ровно. Если приходится задерживать дыхание, отдохни.'
        : 'Выдох на усилии, вдох при плавном возврате.',
      pose: pose ?? null, source: reference, sourceStatus: reference ? 'общий источник' : 'требует проверки',
      ...extra,
    };
  }
  const timed = (base, options = {}) => ({unit: 'sec', base, ...options});
  const gear = (name, options = {}) => ({gear: ['body', name], ...options});

  add('march', 'Ходьба на месте', 'warm', timed(90, {pose:'march', sourceStatus:'движение описано'}));
  add('shoulder-roll', 'Круги плечами и руками', 'warm', timed(60, {pose:'shoulder', restrictions:['shoulder']}));
  add('wrist-roll', 'Круги кистями и локтями', 'warm', timed(30, {pose:'wrist', restrictions:['wrist']}));
  add('standing-turn', 'Повороты корпуса', 'mobility', timed(40, {pose:'turn', restrictions:['back']}));
  add('side-bend', 'Наклоны корпуса', 'mobility', timed(40, {pose:'bend', restrictions:['back']}));
  add('breathing', 'Спокойное дыхание', 'mobility', timed(60, {
    gear:[], pose:'breath', setup:'Встань или сядь устойчиво. Положи ладони на нижние рёбра.',
    action:['Расслабь плечи.', 'Сделай тихий вдох носом и почувствуй, как расходятся рёбра.', 'Мягко выдохни и повтори без паузы.'],
  }));
  add('cool-walk', 'Спокойная ходьба', 'mobility', timed(120, {
    pose:'walk', sourceStatus:'движение описано', setup:'Убери инвентарь с прохода.',
    action:['Начни шагать на месте.', 'Постепенно замедляй шаг.', 'Сохраняй естественное дыхание.'],
    error:'Если кружится голова или стало плохо, прекрати движение.',
  }));
  add('squat', 'Приседания без веса', 'squat', {pose:'squat',source:'squat',sourceStatus:'движение описано'});
  add('db-squat', 'Приседания с гантелями', 'squat', gear('dumbbell', {pose:'db-squat', quantity:2, level:2}));
  add('pause-squat', 'Приседания с паузой', 'squat', {
    pose:'pause-squat', cadence:5, level:2, setup:'Поставь стопы на ширине плеч. Вытяни руки перед собой.',
    action:['За три секунды опустись на удобную глубину.', 'Задержись на одну секунду, сохраняя опору на всю стопу.', 'Встань плавно.'],
  });
  add('split', 'Сплит-приседания', 'lunge', {pose:'split', level:2, sides:true, base:5});
  add('reverse-lunge', 'Выпады назад', 'lunge', {pose:'lunge', level:2, sides:true, base:5, room:'step'});
  add('hinge', 'Наклон с отведением таза', 'hinge', {
    pose:'hinge', setup:'Стопы на ширине таза. Положи ладони на бёдра.',
    action:['Слегка согни колени.', 'Отведи таз назад, скользя ладонями до уровня над коленями.', 'Вернись в стойку, сжимая ягодицы.'],
    error:'Если спина округляется, сократи наклон.',
  });
  add('rdl', 'Румынская тяга', 'hinge', gear('dumbbell', {pose:'rdl', quantity:2, level:2}));
  add('bridge', 'Ягодичный мостик', 'hinge', {pose:'bridge', room:'floor',source:'bridge',sourceStatus:'движение описано'});
  add('single-bridge', 'Ягодичный мостик на одной ноге', 'hinge', {level:2, sides:true, base:5, room:'floor'});
  add('calf', 'Подъём на носки', 'calf', {pose:'calf', base:10});
  add('single-calf', 'Подъём на носок одной ногой', 'calf', gear('wall', {level:2, sides:true, base:5}));
  add('knee-push', 'Отжимания с колен', 'push', {
    pose:'knee-push', room:'floor', base:6, setup:'Ладони чуть шире плеч. Колени на удобной поверхности, голени свободны.',
    action:['Выстрой прямую линию от головы до колен.', 'Согни локти по диагонали назад, приблизь грудь к полу.', 'На выдохе выпрями руки.'],
    error:'Если таз уходит назад или поясница прогибается, сократи глубину.',
  });
  add('wall-push', 'Отжимания от стены', 'push', gear('wall', {
    pose:'wall-push', setup:'Упрись ладонями в стену на уровне груди и сделай небольшой шаг назад.',
    action:['Держи тело прямым.', 'Согни локти и подай грудь к стене.', 'Мягко оттолкнись ладонями.'],
    error:'Не поднимай плечи к ушам.',
  }));
  add('incline-push', 'Отжимания от опоры', 'push', gear('support', {pose:'incline', room:'step'}));
  add('push', 'Отжимания', 'push', {pose:'push', level:2, room:'floor', base:6});
  add('pause-push', 'Отжимания с паузой', 'push', {pose:'pause-push', level:2, room:'floor', base:5, cadence:5});
  add('close-push', 'Отжимания узким хватом', 'push', {level:2, room:'floor', base:5});
  add('floor-press', 'Жим гантелей лёжа', 'push', gear('dumbbell', {pose:'floor-press', quantity:2, room:'floor', restrictions:['shoulder']}));
  add('close-press', 'Жим гантелей узким хватом', 'push', gear('dumbbell', {quantity:2, level:2, room:'floor'}));
  add('db-press', 'Жим гантелей вверх', 'overhead', gear('dumbbell', {quantity:2, level:2}));
  add('db-row', 'Тяга гантели одной рукой', 'pull', gear('dumbbell', {
    pose:'db-row', level:2, sides:true, base:5, source:'row', sourceStatus:'движение описано',
    setup:'Поставь одну стопу немного впереди. Свободной ладонью упрись в переднее бедро, гантель опусти под плечом.',
    action:['Сохраняй нейтральную спину.', 'Подтяни локоть с гантелью к поясу.', 'Плавно опусти. Повтори на другую сторону.'],
  }));
  add('db-row-two', 'Тяга гантелей в наклоне', 'pull', gear('dumbbell', {quantity:2, level:2}));
  add('band-row', 'Тяга эспандера к поясу', 'pull', gear('band', {
    pose:'band-row', level:2, bandTypes:['loop','tube'], source:'tubing',sourceStatus:'показан вариант с трубкой',
  }));
  add('prone-w', 'Подъём рук буквой W лёжа', 'pull', {
    pose:'prone-w', room:'floor', setup:'Ляг на живот. Направь локти по диагонали к поясу, ладони вперёд.',
    action:['Оставь шею на одной линии со спиной.', 'Слегка подними руки, сводя лопатки.', 'Опусти руки без удара.'],
    error:'Не поднимай грудь за счёт прогиба поясницы.',
  });
  add('band-open', 'Разведение лёгкой резины', 'pull', gear('band', {level:2, bandTypes:['loop','flat']}));
  add('curl', 'Подъём гантелей на бицепс', 'arms', gear('dumbbell', {quantity:2}));
  add('hammer', 'Молотковые сгибания', 'arms', gear('dumbbell', {quantity:2}));
  add('raise', 'Разведение рук в стороны', 'overhead');
  add('grip-close', 'Сжатие кистевого эспандера', 'grip', gear('gripper', {
    pose:'grip', level:2, sides:true, base:4, cadence:5, setup:'Сядь устойчиво. Упрись предплечьем в бедро, держи кисть прямо.',
    action:['Возьми рукоятки ладонью и четырьмя пальцами.', 'Плавно сведи рукоятки в доступной амплитуде, сохранив запас усилия.', 'Разожми кисть за три секунды. Повтори другой рукой.'],
    error:'Если рукоятки приходится дожимать рывком, отложи эспандер. При боли остановись.',
  }));
  add('finger-open', 'Мягкое разгибание пальцев', 'grip', {
    pose:'finger', sides:true, base:5, source:'hand',sourceStatus:'описано движение пальцев', setup:'Обопрись предплечьем о бедро, ладонь свободна.',
    action:['Собери пальцы в свободный кулак.', 'Медленно раскрой ладонь и выпрями пальцы.', 'Расслабь кисть, затем поменяй руку.'],
    error:'Не отгибай пальцы другой рукой и не сжимай кисть изо всех сил.',
  });
  add('crunch', 'Скручивания', 'core', {pose:'crunch', room:'floor',source:'crunch',sourceStatus:'движение описано'});
  add('db-crunch', 'Скручивания с гантелью', 'core', gear('dumbbell', {level:2, room:'floor'}));
  add('reverse-crunch', 'Обратные скручивания', 'core', {level:2, room:'floor'});
  add('knee-raise', 'Подъём согнутых ног лёжа', 'core', {level:2, room:'floor'});
  add('dead-bug', 'Мёртвый жук', 'core', {pose:'bug', room:'floor', sides:true, base:5});
  add('bird-dog', 'Птица-собака', 'core', {pose:'bird', room:'floor', sides:true, base:5, restrictions:['wrist','shoulder','knee','back'],
    source:'bird',sourceStatus:'движение описано'});
  add('plank', 'Планка на локтях', 'core', timed(25, {pose:'plank', room:'floor', restrictions:['shoulder','back'],
    source:'plank',sourceStatus:'движение описано'}));
  add('side-plank', 'Боковая планка', 'core', timed(18, {pose:'side', room:'floor', sides:true, restrictions:['shoulder','back'], level:2}));
  add('tuck', 'Удержание полулодочки', 'core', timed(20, {pose:'tuck', room:'floor'}));
  add('taps', 'Планка с касанием плеч', 'support', {level:2, room:'floor', sides:true, base:5});
  add('scapular', 'Движение лопаток на четвереньках', 'support', {
    pose:'scapular', room:'floor', restrictions:['wrist','shoulder','knee'], setup:'Кисти под плечами, колени под тазом. Руки прямые.',
    source:'scapular',sourceStatus:'родственное движение в опоре',
    action:['Слегка опусти грудную клетку между плечами.', 'Упрись ладонями в пол и раздвинь лопатки.', 'Вернись к нейтральной спине.'],
    error:'Не сгибай локти и не запрокидывай голову.',
  });
  add('bear', 'Упор с коленями над полом', 'support', timed(18, {
    pose:'bear', room:'floor', level:2, restrictions:['wrist','shoulder','knee','back'], setup:'Кисти под плечами, колени прямо под тазом, пальцы стоп упираются в пол.',
    action:['Упрись в ладони и носки.', 'Приподними колени на несколько сантиметров.', 'Ровно дыши, затем мягко опусти колени.'],
    error:'Не поднимай таз высоко и не удерживай позу через боль в кистях.',
  }));
  add('balance', 'Баланс на одной ноге', 'balance', timed(25, {
    pose:'balance', sides:true, setup:'Встань прямо. Убери предметы вокруг себя.',
    action:['Перенеси вес на всю стопу.', 'Чуть оторви свободную ногу от пола.', 'Смотри в неподвижную точку. Опусти стопу до потери равновесия и поменяй ногу.'],
    error:'Не закрывай глаза, не фиксируй колено в крайнем разгибании.',
  }));
  add('cat', 'Растяжка спины', 'mobility', timed(45, {pose:'cat', room:'floor', restrictions:['back','wrist','knee']}));
  add('leg-stretch', 'Растяжка ног', 'mobility', timed(25, gear('wall', {pose:'leg-stretch', sides:true, restrictions:['balance']})));
  add('shoulder-stretch', 'Растяжка груди и плеч', 'mobility', timed(25, {pose:'stretch', sides:true, restrictions:['shoulder']}));
  add('cool', 'Заминка', 'mobility', timed(120));
  add('stance', 'Боксёрская стойка', 'box', timed(40, {pose:'stance'}));
  add('steps', 'Перемещения в стойке', 'box', timed(50, {pose:'steps', room:'step',source:'footwork',sourceStatus:'движение описано'}));
  add('jab', 'Джеб', 'box', timed(50, {pose:'jab', room:'reach'}));
  add('cross', 'Кросс', 'box', timed(50, {pose:'cross', room:'reach'}));
  add('combo', 'Комбинация 1–2', 'box', timed(55, {pose:'combo', room:'reach', level:2}));
  add('slip', 'Уклоны', 'box', timed(45, {pose:'slip'}));
  add('shadow', 'Бой с тенью', 'box', timed(65, {pose:'shadow', room:'step', reach:true, level:2, source:'shadow', sourceStatus:'текстовое задание'}));
  add('step-guard', 'Тихий шаг с защитой', 'box', timed(45, {room:'step', level:2}));
  add('shift', 'Перенос веса в стойке', 'box', timed(45, {
    pose:'shift', setup:'Одна нога впереди, стопы на двух параллельных линиях. Кулаки у скул.',
    action:['Мягко согни оба колена.', 'Чуть перенеси вес вперёд, оставив опору на обе стопы.', 'Верни вес к центру, затем немного назад.'],
    error:'Не раскачивайся и не переноси весь вес на одну ногу.',
  }));

  const extra = [
    ['sit-stand','Вставание со стула','squat','support','Поставь устойчивый стул к стене. Сядь ближе к краю.', 'Поставь обе стопы под колени.|Наклони грудь чуть вперёд и встань без рывка.|Плавно сядь обратно.', 'Не падай на сиденье.'],
    ['goblet','Присед с гантелью у груди','squat','dumbbell','Удерживай одну гантель обеими руками у груди.', 'Отведи таз чуть назад.|Опустись между стопами.|Выпрямись, сохраняя пятки на полу.', 'Не отводи груз от груди.', {level:2}],
    ['wall-seat','Статический присед у стены','squat','wall','Прислонись спиной к стене, выставь стопы немного вперёд.', 'Скользни вниз на несколько сантиметров.|Удерживай опору на всю стопу.|Поднимись по стене.', 'Выбирай неглубокий угол.', timed(20)],
    ['side-lunge','Боковой перенос с приседом','lunge','','Поставь стопы шире плеч и направь носки вперёд.', 'Отведи таз назад к правой ноге.|Согни правое колено вдоль носка.|Встань в центр и повтори слева.', 'Сохраняй обе пятки на полу.', {level:2,sides:true}],
    ['supported-split','Сплит-присед с опорой','lunge','support','Прими разножку возле устойчивой опоры. Возьмись одной рукой.', 'Опусти таз между стопами.|Сохраняй вес на передней стопе.|Вернись вверх и поменяй ноги.', 'Опора помогает держать равновесие.', {sides:true}],
    ['staggered-hinge','Наклон в разножке','hinge','','Поставь одну стопу чуть позади и подними её пятку.', 'Перенеси основную опору на переднюю ногу.|Отведи таз назад.|Выпрямись плавно и поменяй ноги.', 'Не разворачивай таз.', {level:2,sides:true}],
    ['bridge-march','Мостик с поочерёдным отрывом стоп','hinge','','Ляг на спину, согни колени и подними таз.', 'Оторви одну стопу на несколько сантиметров.|Поставь стопу обратно.|Повтори с другой стороны и мягко опусти таз.', 'Сократи амплитуду, если таз качается.', {level:2,sides:true,room:'floor'}],
    ['long-bridge','Мостик с опорой на пятки','hinge','','Ляг на спину. Поставь пятки чуть дальше обычного мостика.', 'Мягко упрись пятками в пол.|Подними таз до комфортной высоты.|Опусти таз плавно.', 'Не выгибай поясницу.', {level:2,room:'floor'}],
    ['bent-calf','Подъём пяток с мягкими коленями','calf','wall','Встань рядом со стеной и слегка согни колени.', 'Упрись пальцами руки в стену.|Подними обе пятки, сохраняя сгиб коленей.|Опусти пятки мягко.', 'Сохраняй вес над большим и вторым пальцами.'],
    ['toe-up','Подъём носков у стены','mobility','wall','Прислонись к стене и выставь стопы немного вперёд.', 'Прижми пятки к полу.|Подними носки.|Опусти их не спеша.', 'Не вставай слишком далеко от стены.'],
    ['push-plus','Отжимание с движением лопаток','support','','Прими высокий упор на ладонях и носках.', 'Сохрани локти прямыми.|Упрись ладонями и раздвинь лопатки.|Дай лопаткам вернуться в нейтраль.', 'Не превращай движение в сгибание локтей.', {level:2,room:'floor'}],
    ['pike','Отжимания углом','overhead','','В упоре на ладонях подними таз, колени слегка согни.', 'Согни локти на небольшую глубину.|Направь макушку между ладонями, сохраняя зазор до пола.|Выпрями локти.', 'Не опирайся на голову.', {level:2,room:'floor',restrictions:['wrist','shoulder','back']}],
    ['wall-scap','Движение лопаток у стены','support','wall','Упрись прямыми руками в стену на уровне груди.', 'Приблизь грудь к стене за счёт движения лопаток.|Упрись ладонями и разведи лопатки.|Вернись в нейтраль.', 'Держи локти прямыми.'],
    ['reverse-fly','Разведения в наклоне','pull','dumbbell','Возьми две одинаковые лёгкие гантели. Отведи таз назад.', 'Оставь локти немного согнутыми.|Разведи руки до линии корпуса.|Опускай их медленно.', 'Пропусти упражнение, если доступные гантели вынуждают делать рывок.', {quantity:2,level:2}],
    ['prone-t','Подъём рук буквой Т лёжа','pull','','Ляг на живот, разведи руки в стороны, большие пальцы вверх.', 'Посмотри в пол.|Слегка подними прямые руки.|Плавно опусти их.', 'Не поднимай голову вместе с руками.', {room:'floor'}],
    ['prone-y','Подъём рук буквой Y лёжа','pull','','Ляг на живот. Направь руки по диагонали вперёд.', 'Оставь взгляд в пол.|Слегка оторви руки от пола.|Вернись без рывка.', 'Не прогибай поясницу.', {level:2,room:'floor'}],
    ['sock-row','Тяга полотенца с самосопротивлением','pull','towel','Сядь на пол и обхвати полотенцем середину стоп в обуви.', 'Плавно потяни концы к поясу.|Слегка противодействуй ногами, держи колени мягкими.|Ослабь усилие и повтори.', 'Проверь, что ткань целая и крепко удерживается.', {room:'floor'}],
    ['band-curl','Сгибание рук с длинной резиной','arms','band','Наступи обеими стопами на середину целой трубки с ручками.', 'Прижми локти к бокам.|Подними кисти к плечам.|Медленно опусти их.', 'Не направляй резину в лицо.', {bandTypes:['tube']}],
    ['kickback','Разгибание руки в наклоне','arms','dumbbell','Возьми лёгкую гантель одной рукой, свободную упрись в бедро.', 'Подними локоть вдоль бока.|Выпрями руку назад без рывка.|Согни локоть и после подхода смени сторону.', 'Плечо остаётся неподвижным.', {level:2,sides:true}],
    ['suitcase','Удержание гантели сбоку','grip','dumbbell','Встань прямо с гантелью в одной руке.', 'Равномерно распредели вес по стопам.|Удерживай груз у бедра и ровно дыши.|Поставь груз на пол и поменяй руку.', 'Не наклоняйся к грузу.', timed(20,{sides:true})],
    ['thumb-touch','Касания большим пальцем','grip','','Положи предплечье на бедро ладонью вверх.', 'Коснись большим пальцем указательного.|По очереди коснись остальных пальцев.|Разожми кисть и поменяй руку.', 'Сохраняй мягкое касание.', {sides:true,source:'hand'}],
    ['towel-grip','Мягкое сжатие полотенца','grip','towel','Сверни небольшое полотенце и возьми его в руку.', 'Держи кисть прямо.|Легко сожми ткань всей ладонью.|Плавно ослабь хват и поменяй руку.', 'Не сжимай ткань через боль.', {sides:true}],
    ['heel-tap','Касания пяткой пола','core','','Ляг на спину, колени над тазом и согнуты.', 'На выдохе опусти одну пятку к полу.|Верни ногу в исходное положение.|Повтори другой ногой.', 'Сократи амплитуду, если поясница прогибается.', {sides:true,room:'floor'}],
    ['heel-slide','Скольжение пятки лёжа','core','','Ляг на спину. Обе стопы стоят рядом на полу.', 'Выдохни и медленно сдвинь пятку вперёд.|Сохрани таз неподвижным.|Подтяни пятку обратно и смени сторону.', 'Не отрывай пятку от пола.', {sides:true,room:'floor'}],
    ['knee-side','Боковая планка с колен','core','','Ляг на бок, согни колени, поставь локоть под плечо.', 'Упрись в локоть и нижнее колено.|Приподними таз и дыши.|Мягко опустись и повернись на другой бок.', 'Оставь плечо над локтем.', timed(15,{sides:true,room:'floor',restrictions:['shoulder','knee','back']})],
    ['hollow','Удержание лодочки на спине','core','','Ляг на спину. Согни колени и подними лопатки.', 'Прижми поясницу к полу.|Частично выпрями ноги вперёд, сохраняя контакт с полом поясницей.|Ровно дыши, затем согни ноги и опустись.', 'Вернись к согнутым коленям, если поясница отрывается.', timed(15,{level:2,room:'floor'})],
    ['arch','Низкая лодочка на животе','core','','Ляг на живот, руки вдоль тела.', 'Мягко напряги ягодицы.|Слегка приподними грудь и держи взгляд в пол.|Подыши и опустись.', 'Избегай выраженного прогиба.', timed(12,{level:2,room:'floor'})],
    ['reverse-plank','Обратный упор','support','','Сядь, ноги вытянуты. Поставь ладони чуть позади таза.', 'Упрись пятками и ладонями.|Приподними таз, пока плечам комфортно.|Бережно верни таз на пол.', 'Не запрокидывай голову.', timed(15,{level:2,room:'floor',pose:'reverse-plank'})],
    ['seated-compression','Подъём пятки сидя','core','','Сядь, вытяни ноги вперёд. Ладони поставь рядом с бёдрами.', 'Выпрями спину настолько, насколько комфортно.|Оторви пятку на пару сантиметров.|Опусти её и повтори другой ногой.', 'Не отклоняйся назад ради высоты.', {sides:true,room:'floor'}],
    ['parallette-shift','Подготовка к углу на паралетсах','support','parallettes','Сядь между устойчивыми низкими паралетсами, стопы на полу.', 'Возьмись за ручки, опусти плечи.|Слегка разгрузи таз, оставив ноги на полу.|Плавно сядь.', 'Проверь устойчивость обеих опор.', {level:2,room:'floor'}],
    ['pike-lean','Перенос веса в упоре углом','support','','Поставь ладони на пол и подними таз. Колени можно согнуть.', 'Выпрями руки.|Смести грудь чуть вперёд, стопы оставь на полу.|Вернись назад.', 'Нагрузка на кисти должна оставаться комфортной.', {level:2,room:'floor'}],
    ['bar-assist','Разгрузка плеч у низкого турника','support','bar','Убедись, что турник закреплён и до него можно достать с пола.', 'Возьмись за перекладину.|Немного согни колени, оставив стопы на полу.|Отпусти хват после возврата веса на стопы.', 'Если нужно подпрыгнуть, пропусти вариант.', timed(15,{level:2,room:'reach'})],
    ['ankle-rock','Подача колена к стене','mobility','wall','Встань лицом к стене и выставь одну стопу немного вперёд.', 'Медленно направь колено к стене вдоль носка.|Сохрани пятку на полу.|Вернись и поменяй ногу.', 'Не продавливай движение.', {sides:true,restrictions:['knee']}],
    ['hip-switch','Повороты бёдер сидя','mobility','','Сядь, согнув колени. Стопы широко, ладони позади.', 'Мягко наклони оба колена в сторону.|Верни колени в центр.|Повтори в другую сторону.', 'Не прижимай колени руками.', {room:'floor',sides:true,restrictions:['knee','back']}],
    ['thoracic','Поворот грудной клетки на боку','mobility','','Ляг на бок, согни колени и вытяни руки вперёд.', 'Плавно отведи верхнюю руку назад.|Поверни грудную клетку, оставив колени вместе.|Вернись. Повтори на другую сторону.', 'Остановись до боли в плече.', {room:'floor',sides:true,restrictions:['shoulder','back']}],
    ['wall-slide','Скольжение рук по стене','mobility','wall','Встань спиной к стене, колени мягкие.', 'Подними локти до комфортного уровня.|Сдвинь руки немного вверх.|Опусти их, сохраняя рёбра над тазом.', 'Не прижимай кисти к стене силой.', {restrictions:['shoulder']}],
    ['wrist-rock','Перенос веса для кистей','mobility','','Встань на четвереньки, пальцы направь вперёд.', 'Плавно подай плечи чуть вперёд.|Оставь ладони прижатыми.|Вернись в исходное положение.', 'Сохраняй малую амплитуду.', {room:'floor',restrictions:['wrist','knee','shoulder']}],
    ['guard-return','Возврат рук в защиту','box','','Встань в стойку и расположи кулаки у скул.', 'Ненадолго убери переднюю руку на полпути вперёд.|Верни кулак к скуле.|Повтори задней рукой.', 'Свободная рука остаётся у лица.', timed(45,{room:'reach',level:1})],
    ['side-step','Боковой шаг в стойке','box','','Проверь, что рядом достаточно места.', 'Шагни ближайшей к направлению ногой.|Подтяни вторую стопу, сохраняя ширину стойки.|Вернись обратно тем же способом.', 'Не своди стопы и не подпрыгивай.', timed(45,{room:'step'})],
    ['step-jab','Джеб после шага','box','','Встань в стойке, убери предметы из зоны шага и вытянутой руки.', 'Сделай короткий шаг вперёд и восстанови стойку.|Выполни один спокойный джеб.|Верни руки к лицу и отступи.', 'Не выпрямляй локоть до упора.', timed(45,{room:'step',reach:true,level:2})],
    ['double-jab','Два спокойных джеба','box','','Прими стойку. Кулаки у скул, плечи свободны.', 'Выполни джеб передней рукой.|Полностью верни кулак в защиту.|Выполни второй джеб и сделай паузу.', 'Не форсируй скорость.', timed(45,{room:'reach',level:2})],
  ];
  for (const [id,name,family,required,setup,sequence,error,options] of extra) {
    add(id,name,family,{...(required ? gear(required) : {}),setup,action:sequence.split('|'),error,...options});
  }
  links.flex = ['Mayo Clinic · мягкая растяжка', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848'];
  links.coaching = ['England Boxing · руководство тренера', 'https://www.englandboxing.org/wp-content/uploads/2026/02/EB_Boxing-Coaching-Handbook-Part-1_09_02_26.pdf'];
  for (const item of Object.values(items)) {
    if (item.family === 'box') Object.assign(item,{source:'coaching',sourceStatus:'стойка, защита и шаги'});
  }
  add('split-db', 'Сплит-приседание с гантелью', 'lunge', gear('dumbbell', {
    sides:true, base:6, room:'step', setup:'Держи одну гантель у груди. Стопы в устойчивой разножке на двух параллельных линиях.',
    action:['Согни обе ноги, опуская таз вертикально.', 'Оставь переднюю пятку на полу и направь колено вдоль стопы.', 'Плавно встань. Смени ногу после подхода.'],
    error:'Если теряешь равновесие, сними отягощение.',
  }));
  add('self-row', 'Тяга с сопротивлением второй руки', 'pull', {
    sides:true, base:8, setup:'Встань прямо. Рабочий локоть слегка согнут перед корпусом. Другой рукой обхвати предплечье.',
    action:['Веди локоть к поясу, плавно противодействуя другой рукой.', 'Сохраняй сопротивление на возврате. Смени руку.'],
    error:'Не наклоняй корпус и не выкручивай кисть.', restrictions:['shoulder','wrist'], source:null,
  });
  add('self-curl', 'Сгибание руки с самосопротивлением', 'arms', {
    sides:true, base:8, primary:'Бицепс', setup:'Рабочий локоть у бока, ладонь вверх. Вторая ладонь на предплечье.',
    action:['Сгибай локоть, мягко противодействуя второй рукой.', 'Опускай предплечье медленно, сохраняя сопротивление. Смени руку.'],
    error:'Не дави на сустав и не раскачивай корпус.', source:null,
  });
  add('single-press', 'Жим одной гантели вверх', 'overhead', gear('dumbbell', {
    sides:true, base:6, room:'reach', setup:'Стопы устойчивы, гантель у плеча, локоть немного впереди корпуса.',
    action:['Выжми гантель вверх по удобной траектории.', 'Плавно опусти к плечу. Повтори другой рукой.'],
    error:'Не отклоняйся в сторону и не выгибай поясницу.',
  }));
  const hipMobility = [
    ['hip-active','Активный разгиб бедра стоя','spot',true,['balance','back'],'Встань ровно, руки на тазу, опорное колено мягкое.','Уведи прямую ногу немного назад, напрягая ягодицу. Верни и повтори. Смени ногу.','Не прогибай поясницу.'],
    ['ham-active','Активное разгибание колена лёжа','floor',true,['knee','back'],'Ляг на спину, одна стопа на полу. Поддержи другое бедро руками.','Медленно разгибай поднятую ногу до лёгкого натяжения и снова сгибай. Смени ногу.','Не тяни ногу рывком.'],
    ['adductor-active','Перенос таза назад для приводящих','floor',true,['wrist','knee','back'],'Встань на четвереньки, вытяни одну ногу в сторону, стопа на полу.','Мягко отведи таз назад до лёгкого натяжения внутренней стороны бедра. Вернись, повтори, смени сторону.','Двигайся без пружин и боли.'],
    ['hip-flexor','Мягкая растяжка сгибателей бедра','floor',true,['knee','back','balance'],'Одно колено на мягкой поверхности, другая стопа впереди.','Слегка подкрути таз и подай его вперёд до лёгкого натяжения. Дыши, затем смени сторону.','Не прогибай поясницу.'],
    ['ham-stretch','Мягкая растяжка задней части бедра','floor',true,['back'],'Ляг на спину, одна стопа на полу. Другую ногу подними с мягким коленом.','Поддержи бедро и приблизь его до лёгкого натяжения. Дыши, затем смени ногу.','Не отрывай таз от пола.'],
    ['adductor-stretch','Мягкая растяжка приводящих сидя','floor',false,['knee','back'],'Сядь, соедини подошвы, отодвинь стопы от таза до удобного положения.','Оставь колени свободными. Мягко наклонись от таза до лёгкого натяжения.','Не прижимай колени руками.'],
  ];
  for (const [id,name,room,sides,restrictions,setup,action,error] of hipMobility) {
    add(id,name,'mobility',timed(25,{room,sides,restrictions,setup,action,error,source:'flex',sourceStatus:'общие принципы мягкой растяжки'}));
  }
  Object.assign(items.march,{restrictions:['knee','balance']});
  Object.assign(items['cool-walk'],{restrictions:['knee','balance']});
  Object.assign(items['shoulder-roll'],{reach:true});
  Object.assign(items['db-press'],{room:'reach'});
  Object.assign(items.split,{room:'step'});
  Object.assign(items.balance,{restrictions:['balance','knee']});
  Object.assign(items['incline-push'],{restrictions:['wrist','shoulder','balance']});
  Object.assign(items['band-row'],{
    setup:'Проверь целостность петли или трубки. Наступи обеими стопами в обуви на середину и держи концы симметрично.',
    steps:['Отведи таз назад, сохраняя нейтральную спину.', 'Подтяни локти к поясу.', 'Плавно опусти руки, удерживая резину.'],
    error:'Если резина соскальзывает, выбери другую тягу.',
  });
  add('pike-knee','Жим плечами в упоре с колен','overhead',{room:'floor',base:6,restrictions:['wrist','shoulder','knee','back'],setup:'На четвереньках поставь ладони чуть шире плеч. Подними таз, оставив колени на полу.',action:['Согни локти и направь макушку между ладонями, не касаясь пола.','Выпрями руки.'],error:'Не опирайся на голову, остановись при боли.',sourceStatus:'вариант требует отдельной проверки'});
  add('close-knee','Узкие отжимания с колен','push',{room:'floor',base:8,restrictions:['wrist','shoulder','knee'],setup:'Упор на ладонях и коленях. Ладони под плечами, корпус прямой.',action:['Согни локти вдоль корпуса до комфортной глубины.','На выдохе выпрями руки.'],error:'Не прогибай поясницу.',sourceStatus:'вариант требует отдельной проверки'});
  add('self-grip','Сжатие пальцев с самосопротивлением','grip',{sides:true,base:6,setup:'Положи предплечье на бедро. Второй рукой мягко сопротивляйся сгибанию пальцев рабочей руки.',action:['Плавно согни пальцы против умеренного сопротивления.','Медленно разожми пальцы.','Повтори другой рукой.'],error:'Не дави на суставы и не добивайся максимального усилия.',sourceStatus:'лёгкая замена; не эквивалент 45 кг'});
  return {items, equip, links};
})();
