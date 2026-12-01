# Training 4.1 · Hybrid Athlete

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
