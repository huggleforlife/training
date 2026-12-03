# Training 5.0 · Adaptive Coach

## 5.0

- В «Условиях на сегодня» можно указать время, самочувствие, питание и инвентарь в поездке. Отметки действуют до конца местного дня. Настройки дома применяются автоматически в следующий день.
- Лимит времени задаётся на сегодня. Приложение сокращает дополнительные упражнения и подходы, сохраняет разминку и паузы между оставшимися подходами. При недомогании, боли, головокружении или отсутствии еды предлагается отдых.
- Прогрессия опирается на сопоставимые подходы в разные дни. Тяжёлый или неполный подход снижает ближайшую цель и увеличивает отдых. Если отмечена боль, движение блокируется до явного подтверждения в профиле.
- Добавлены шесть карточек, включая тихий раунд для небольшого пространства и схему поочерёдного вытягивания ноги. В статистике можно по желанию указать обычный доступ к еде и обхваты, посмотреть средние значения массы за несколько недель.
- Итоги проверок и примеры назначений приведены в [QA-отчёте 5.0](docs/training-5-qa.md).

Автономный дневник тихих домашних тренировок. Hybrid чередует силовые занятия, технику бокса, гимнастическую подготовку, работу корпуса и восстановление. Пять отдельных направлений ведут собственные циклы.

## Локальный запуск

```powershell
node tests/serve.cjs
```

Открой `http://127.0.0.1:4173/training/`. Для установки PWA там, где она уже используется, сохраняется прежний путь `/training/` и идентификатор манифеста. Каталог, тренировки и таймеры работают из локального кэша после установки service worker. Записи хранятся в браузере, экспорт и восстановление доступны в профиле.

## Изменения в 4.1

- Четыре силовых дня Hybrid, два дня техники и один день восстановления. Силовые подходы получают приоритет в лимите времени. Сопротивление, темп, запас и отдых указаны в назначении.
- Профиль сравнивает текущие и черновые назначения до применения. Лимит от 10 до 130 минут. Подтверждённый инвентарь задаётся в профиле.
- Экран отдыха показывает подготовку к следующему подходу. Есть сброс таймера, равноценные замены и запись назначения одним нажатием.
- Идентификатор PWA, путь и ключ дневника сохранены. Прежние занятия открываются по сохранённому плану.

## Изменения в 4.0

- Шесть программ с независимыми циклами, три интенсивности и адаптация к готовности, инвентарю, пространству и ограничению времени.
- 104 карточки, покадровые локальные 3D-модели для новых планов, запись фактической нагрузки, пауза и восстанавливаемый отдых.
- Дневник веса и результатов. Миграция добавляет `v4` под ключом `quiet-training-v1` и сохраняет прежние структуры. Перед миграцией сохраняется предыдущая копия для отката.

## Проверки

```powershell
node --test tests/training.test.cjs tests/ui.test.cjs
node tests/browser.cjs
```

Для второй команды оставь локальный сервер запущенным. Она использует установленный Chromium-браузер через DevTools. Путь к нему можно указать через `TRAINING_CHROME`. Результаты текущего прогона и границы проверки описаны в [отчёте QA](docs/training-4.1-qa.md).


## 4.2
Календарь, серия занятий, отдельный просмотр и повтор дня без изменения очереди. Время рассчитывается по упражнениям, старые minutes сохранены без влияния на назначение. Читаемый инвентарь, дополнительные замены. Отложены фотографии инвентаря и полная визуальная проверка замен. Физический iPhone не проверен.


## 4.3
Adaptive training uses completed exercise exposures, matching equipment load and intensity; body mass is not an input. Two distinct successful sessions at a stable target, or a clean session marked easy, increase reps/seconds within bounds. Incomplete/pain/poor technique reduces target; high effort/tired holds, long break reduces; one optional extra set after ceiling and completed cycles, bounded. No forced weekly increases. Default UI shows next workout, calendar, collapsible cycle, simplified preview and equipment/settings sections. Sources: https://help.fitbod.me/hc/en-us/articles/43489869175063-How-does-Fitbod-decide-my-sets-reps-and-weight ; https://help.hevyapp.com/hc/en-us/articles/38385724273047-Hevy-Trainer-Explained-How-It-Builds-Your-Workout-Program ; https://pubmed.ncbi.nlm.nih.gov/41843416/ . Device testing and new exercise imagery deferred.


## 4.4
Целевые раунды бокса, адаптивные удержания и гимнастические опоры, подготовка к продольному и поперечному шпагату, необязательные замеры трёх направлений. Повышение после двух уверенных занятий, пауза при усталости, снижение после неудачи. Сохранены данные и адрес. Новые варианты имеют текстовые инструкции, 3D и очная проверка техники отложены.


## 4.5
Недельная аналитика по фактически записанным подходам, основным группам мышц, активным дням, боксу и растяжке; недельное среднее записанного веса; настраиваемые цели; график лучших сопоставимых чистых подходов по упражнению и нагрузке. Старые записи сохранены, неизвестная разбивка не выдумывается. Без автоматической оценки восстановления, состава тела или качества техники. Правило разработки владельца: небольшие изменения делать напрямую, сложные архитектурные задачи передавать Codex. Полный визуальный релиз и новые 3D остаются отдельной задачей.


## 4.5.1
Графики сравнивают только одинаковый вес, количество снарядов, тип резины и темп. Даты подходов учитывают реальное время записи, в том числе переход через полночь. Короткие технические упражнения не сбивают адаптивную длительность раунда в новых версиях. Данные дневника сохранены.


## 4.6
Hybrid configurable priorities (mass/abs/boxing/gym/neck); general preparation; direct abdominal work; automatic rest; optional rotation of clean-repetition calibration, no failure; gentle optional neck work. Russian UI, external exercise links removed. Sources for development: ACSM 2026 https://pubmed.ncbi.nlm.nih.gov/41843416/; rest https://pubmed.ncbi.nlm.nih.gov/39205815/; Russian https://t-j.ru/abs-workouts/ ; https://t-j.ru/rest-for-muscles/ ; https://mi-clinic.ru/blog/uprazhneniya-dlya-shei/ . Visuals for new movements pending. Existing storage unchanged.

### Проверка 4.6
Нагрузка Hybrid пересчитана по 242 непустым комбинациям приоритетов и двум наборам оборудования. Обычный пресс: 10 прямых подходов; повышенный: 14 (Hard, пример профиля, без истории). Контрольный подход пересчитывает оставшиеся подходы того же движения; не включён в сравнение обычных подходов. Отдельно прямые и косвенные группы. Подтягивания требуют подтверждения. Новые визуальные демонстрации не готовы; в приложении остаются встроенные текстовые инструкции, внешние ссылки на упражнения убраны.

#### Проверка влияния настроек
Сравнение полного цикла при одном изменении в профиле (с полным инвентарём, Hard): {"program":true,"intensity":true,"level":true,"readiness":true,"floor":true,"steps":true,"reach":true,"quiet":false,"cooldown":true,"checkups":false,"weights":true,"bandKg":true,"bandType":false,"gripperKg":true,"gripReady":true,"pullupReady":true,"avoid":true,"additional":false,"gear.body":true,"gear.dumbbell":true,"gear.band":true,"gear.mat":false,"gear.gripper":true,"gear.bar":true,"gear.parallettes":true,"gear.support":true,"gear.wall":true,"gear.towel":false,"priority.mass":true,"priority.abs":true,"priority.boxing":true,"priority.gym":true,"priority.neck":true}. Значение false означает отсутствие различия в этом конкретном сценарии; инвентарь применяется только при подходящей задаче, а не для искусственного изменения плана. Коврик и заметки не влияют на дозировку. Все тесты генератора проверены программно; визуальная проверка iPhone и полный Node suite не выполнены в этом сеансе.


## 4.7 — Adaptive Engine
Provisional bodyweight evidence from name-matched legacy logs; no inference of missing weights or actual timer duration. Cross-mode transfer with no automatic increase. Distinguish skipped sets from failures, respect unfinished negative evidence. Hold painful movements until explicit clearance; reduce subsequent sets after under-target work. Conservative recent-work adjustment, selected exercise ladders and push/plank goals participate in the plan. Profile saves return home; unstarted active plan can be rebuilt with current settings. Existing records and storage identity preserved. No personal backup included. Full physiologic recovery model, richer progression ladders and actual iPhone validation remain future work.
