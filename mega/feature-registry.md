# Реестр продукта • ruEGE v1

Сверка: [be95be8](https://github.com/sanek130/ruEGE/tree/be95be83d7afeb57ae222b5129e342ff7e2ec3fe). Это план функций, не обещание работающего UI. R = russian, P = math-profil, B = math-basic, I = informatics, * = все номера четырёх предметов. Уровень показывает владельца UX. Поля без префикса относятся к Task, `@` — **вне Task**: состояние сессии, профиль, события или отдельная сущность. Список номеров означает применимость, не разрешение в экзамене. Включение = наличие данных ∩ реализованный инструмент ∩ режим ∩ разрешение пользователя.

## A. Инструменты номера

В shared/engine/multi-subject-tools.js фактически 23 ID. Ниже снимок привязок из toolsForTask; регистрация не означает наличие компонента. Для каждой строки дополнительно нужны tools и render.enabledTools. Справа — входы адаптера, не новые требования к старому банку.

|ID|Уровень|UX|Поля|Номера|
|---|---|---|---|---|
|rule-popup|task|Клик по орфограмме → всплывает правило с примерами|rules|russian все|
|stress-dict|task|Встроенный словарь ударений/паронимов с поиском|body|russian 4|
|morph-highlight|task|Выдели слово → подсветка приставки/корня/суффикса/окончания|body|russian 9,10,11,12|
|error-finder|task|Тренажёр: найди все ошибки в тексте с постепенной подсветкой|body,matching|russian 13,14,15|
|essay-helper|task|Счётчик слов + клише по критериям К1-К12 + структура сочинения|rubric|russian 27|
|word-spoiler|task|Режим «закрыть переводом»: спойлер значения слова|passage|russian 2,5,25|
|param-slider|task|Тянешь ползунок a → парабола/экспонента едет|assets.formula,assets.simulation|math-profil 8,11,18|
|step-solver|task|Показать следующий шаг решения (3 уровня: намёк → схема → полное)|solutions|math-profil 1,3,6,7,12|
|geo-drawing|task|Динамический чертёж: двигай точки → углы пересчитываются|assets.graph|math-profil 1,3,14,17|
|answer-checker|task|Проверить ответ в любом формате: 2.5 = 2,5 = 5/2|answer,grading|math-profil 1,2,3,4,5,6,7,9,10,11,12|
|prob-tree|task|Визуализатор дерева исходов с подписями вероятностей|assets.simulation|math-profil 4,5|
|hint-spoiler|task|3 уровня: намёк → схема → полное решение|hints|math-profil 13,14,15,16,17,18,19|
|interactive-graph|task|Клик по рёбрам подсвечивает пути, счётчик найденных путей|assets.graph|informatics 1,20,21,22|
|live-filter-table|task|Пересчёт таблицы при изменении фильтра + мини-полоса «сколько строк прошло»|assets.tables|informatics 2,3|
|base-converter|task|Пошаговый конвертер систем счисления с разбором по разрядам|body|informatics 4,5,7,11,14|
|truth-table-builder|task|Конструктор ТИ с автоподсветкой противоречий|assets.tables|informatics 2,15|
|turtle-visualizer|task|Анимация команд Черепахи с трекером координат|body|informatics 6|
|fano-tree|task|Калькулятор мощности алфавита и дерево Фано по клику|body|informatics 4|
|ip-calculator|task|IP-маска калькулятор с побитовым разбором октетов|body|informatics 13|
|code-runner|task|Запуск Python кода + пошаговый дебаг-трейс по циклам|assets.code,runtime|informatics 17,24,25,26,27|
|recursion-visualizer|task|Дерево вызовов F(n) с анимацией|solutions|informatics 16,23|
|game-tree|task|Визуальное игровое дерево с анализом выигрышных позиций|body|informatics 19,20,21|
|mt-visualizer|task|Анимация состояний МТ и ленты, шаговое выполнение|assets.tables|informatics 12|

### Восемь новых модулей A и функции B–P

Модули A — надстройки, а не незарегистрированные ID в текущих tools[]. В русской панели переиспользовать rule-popup/stress-dict/essay-helper, в математической — step-solver/geo-drawing. Универсальные `universalToolIds = [timer,notebook,calculator]` задают кандидатов, не экзаменационное разрешение; notebook — карандаш, ластик, миллиметровка, сохранение черновика отдельно от ответа. У B список formula/graphPlot/calculator из planned-core.js не является ответом toolsForTask.

## A. Новые инструменты

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|trace-lab|task|Шаг и назад по трассе Python; стек, куча и дерево вызовов синхронизированы со строкой. При отсутствии трассы только редактор.|assets.code,runtime,@trace.frames|I5,16,17,23–27|
|kege-files|task|Выбрать файл задания, открыть таблицу или текст только для чтения, подставить подтверждённый источник ввода.|assets.files,@fileBinding|I3,9,10,17,18,22,24,26,27|
|logic-inspector|task|Выбор узла дерева операций подсвечивает конфликтующие строки таблицы; переключение ДНФ/КНФ сохраняет переменные.|assets.tables,assets.formula,@logicState|I2,15|
|math-desk|task|Шпаргалка по номеру, конвертер с проверкой размерности и графический калькулятор. Ползунок пересчитывает график в заданных границах.|assets.formula,assets.simulation,@referenceByN|P1–19,B1–21|
|proof-board|task|Привязать точку к чертежу и основание к шагу; воспроизвести переходы доказательства с паузой.|assets.graph,solutions,@proofSteps|P1,3,14,17; B6,11–13|
|chance-lab|task|Повторять опыт с фиксированным seed и сравнивать частоты, не заменяя точное доказательство.|assets.simulation,@sampleSeed|P4,5; B7|
|orthography-lab|task|Клик по орфограмме открывает правило, по ударению — словарь; собрать пропуски из отмеченных автором диапазонов.|body,rules,@spanMap|R1,4,7,9–15|
|essay-studio|task|Переставить пункты плана, связать абзац с критерием и пройти рубрику самопроверки без автооценки содержания.|passage,rubric,@outline|R27|

## B. Разбор

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|video-map|task|Карточка под ответом, постер обязателен, null URL показывает «Скоро». Главы переключают связанные решения.|assets.media.video.chapters,solutions|*|
|video-fork|task|Пауза для самопроверки: дальше или назад; подсветка редактора, графика, формулы по времени.|assets.media.video.checkpoints,assets.media.video.interactiveFlags|*|
|video-series|subject|Плейлист номера, субтитры и переход к похожей задаче после просмотра.|n,type,assets.media.video,@videoProgress|*|

## C. Адаптивность

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|repeat-first|subject|Показать «Сначала повтори №N» для первой неосвоенной зависимости; циклы не включать в маршрут.|engagement.prerequisiteSlugs,engagement.followUpSlugs,@mastery|*|
|difficulty-adjust|subject|После двух самостоятельных ошибок подряд предложить уровень ниже, не менять текущий вариант. После трёх успехов — выше, границы 1–3.|difficulty,type,@attempt|*|
|spaced-review|platform|Очередь повторов по навыку через 1,3,7,14 дней или интервалы плана; ошибка возвращает первый интервал.|skillTags,studyPlanHints.reviewDays,@dueAt|*|
|weak-spots|platform|Из последних самостоятельных попыток собрать слабые навыки и рекомендовать номера с ними; новые темы помечать «нет данных».|skillTags,@profile.weakSpots|*|

## D. Игровые режимы

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|streak|platform|Один завершённый день по часовому поясу профиля независимо от числа сессий.|@timezone,@streak,@attempt|*|
|honest-xp|platform|Начислять один раз за первый верный самостоятельный ответ на версию. Подсказка, готовое решение или просмотр разбора снимают бонус.|seedKey,@assistance,@xpLedger|*|
|slide-deck|subject|Колода по образцу prototypes/ege-study: следующая карточка, возврат, история без потери ответа.|render,@deck.cursor|*|
|focus|platform|Запустить таймер на номер или пункт, свернуть отвлекающие панели; выход сохраняет черновик.|multiPart,engagement.estimatedMinutes,@focus|*|
|strict-exam|platform|Выключить помощь, применить разрешённые экзаменом средства и лимит запусков; таймер сдаёт автоматически.|runtime.limits,@examSession.policy|*|

## E. Контент

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|similar|task|Выбрать другое задание того же типа и сложности, исключить текущий ключ.|type,difficulty,seedKey|*|
|error-review|task|После попытки показать проверенную причину совпавшей ошибки, не приписывать причину без совпадения.|mistakePatterns,@attempt|*|
|task-variants|subject|Подставлять только авторские наборы параметров с проверенным ключом; результат отдельный draft с новым seedKey.|variantTemplate,answer,@revision|*|
|audio-stimulus|task|Аудиоплеер с повтором по политике предмета, отдельно от синтеза речи.|assets.textBlock.audioUrl,@examPolicy|* с аудио|
|alternate-keys|task|Принять любой подтверждённый вариант целиком; различать перестановку и альтернативу.|answerVariants,grading.mode|* авто|

## F. Учитель

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|review-queue|platform|После сдачи назначить одну работу проверяющему, показать статус ожидания до оценки.|manual,@reviewQueue,@attempt|R27,P13–19|
|rubric-mark|task|Клик К1–К3 подсвечивает связанные фрагменты; показать также все остальные критерии конкретной рубрики и зависимости.|rubric,@criterionMarks|R27,P13–19|
|assign-batch|platform|Выбрать класс, вариант, срок; повторная отправка не дублирует назначение.|@class,@assignment,seedKey|*|
|class-topics|subject|Сводка ошибок по тегу с числом попыток и переходом к номеру.|skillTags,@class,@attempt|*|
|teacher-notes|platform|Выбрать шаблон, отредактировать, привязать комментарий к шагу или критерию и отправить ученику.|@commentTemplates,@comments,@attempt|* после сдачи|

## G. Доступность и офлайн

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|voice-read|task|Читать только условие, пауза и изменение скорости, без автоматического чтения ключа.|assets.voice|*|
|accessible-ui|platform|Крупный шрифт, контраст, видимый фокус, обход блоков Tab, кнопочные альтернативы жестам.|render.blocks,@preferences|*|
|offline-pwa|platform|Установить PWA и скачать выбранные условия с постерами по хешу. Хранить локальные попытки до синхронизации по eventId, не кэшировать ключи и скрытые тесты.|@offlinePack,@syncQueue,seedKey|* тренировка|

## H. Метрики

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|time-on-task|platform|Сумма активных секунд в видимой вкладке до отправки; после 60 секунд бездействия остановить до ввода.|@event.focus,@event.idle,@event.submit|*|
|abandon-map|subject|abandonRate = открытые без отправки за 24 ч / все открытия с полным окном, по уникальным attemptId. Теплокарта последнего блока по номеру.|@event.blockId,@event.kind,n|*|
|hint-ab|platform|Закрепить вариант подсказки, сравнить долю верных следующих попыток за сутки среди открывших подсказку.|hints,@experiment,@event|* тренировка|
|video-conversion|platform|Доля завершивших просмотр, у которых первая следующая попытка того же seedKey за сутки верна; без попытки — неуспех. Не трактовать как причинность.|@videoProgress,@attempt,seedKey|*|

## I. Полный КИМ

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|exam-build|subject|Из variant.json собрать опубликованные задания по n, создать попытку на каждый номер. Один таймер deadlineAt = startedAt + duration минут по записи года; неполный вариант не запускать.|@variant,@subject.exams,@examSession|*|
|clean-sheet|task|Часть 2 до сдачи — только условие, штатные стимулы и чистый лист. Никаких подсказок и разбора.|manual,render,@examSession|R27,P13–19|
|exam-draft|platform|Автосохранение при изменении и смене номера, отметка «Не уверен», переходы по номерам, сводка пропусков перед сдачей.|@attempt.draft,@attempt.uncertain,@attempt.revision|*|
|exam-submit|platform|Сдать вручную или по времени один раз, заблокировать редактирование. Часть 1 проверить автоматически, ручные работы в очередь.|grading,manual,@reviewQueue,@examSession|*|
|exam-protocol|subject|Пока есть ручные работы — предварительный результат. Затем сумма первичных → scale[] → сравнение с attestat/vuz. Показать max(0,порог−результат) в той же шкале.|@subject.exams.scale,@subject.exams.thresholds,@attempt.score|*|

## J. Тьютор поверх задания

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|faq-retrieval|task|Найти одобренную пару вопрос–ответ в пределах версии задачи, показать дословно, при промахе предложить учителя.|faq,seedKey,@revision|* тренировка|
|mistake-coach|subject|Собрать обезличенные повторяющиеся ошибки номера, дать методисту подтвердить соответствие X → Y. Выдача только после ответа.|mistakePatterns,@errorClusters|* тренировка|
|explain-again|task|Кнопка «Объясни иначе» меняет уровень формулировки одного решения, не генерирует новый ответ.|solutions.explanations|* после попытки|
|socratic-gate|platform|В examMode запрещены решения, ключи и генерация. В нестрогой учебной симуляции разрешены только заранее проверенные направляющие вопросы без фактов решения. В строгом КИМ тьютор отключён.|@examSession.policy,@socraticPrompts|*|

## K. Социальные функции

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|class-room|platform|Учитель управляет составом класса, назначает работы и видит матрицу номер × ошибка только своей группы.|@class.teacherId,@class.members,@assignment,@attempt|*|
|weekly-challenge|platform|Общий набор на неделю; opt-in рейтинг по честным баллам, равный результат — равное место.|@challenge.seedKeys,@xpLedger|* тренировка|
|share-result|platform|После согласия создать карточку «№N · набрано баллов» с постером и ссылкой на задачу без имени и ответа.|n,seedKey,assets.media.video.poster,@attempt.score|* после оценки|
|friend-session|platform|Одна версия варианта двум участникам, скрыть прогресс до обеих сдач, сравнить время и ошибки.|@duel,@variant,@attempt|* тренировка|

## L. Авторский конвейер

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|editor-flow|platform|Live preview глазами ученика, диагностика при сохранении, запрос проверки, diff до утверждения. Черновик с пропусками сохраняется.|editorProfile.livePreview,editorProfile.validations,editorProfile.diffBase,editorProfile.reviewRequested,pipelineStatus|*|
|instruction-ab|platform|Два проверенных равнозначных текста; completionRate = отправившие / начавшие за 24 ч по веткам, исключить незрелые когорты.|editorProfile.instructionDrafts,@experiment,@event|* тренировка|
|media-manager|platform|Заменить постер или запись через каталог без ручной правки Task. Проверить v2, переключить снимок, сохранить откат к v1.|assets.media.video.mediaId,assets.media.video.version,@mediaCatalog|*|
|kim-import|platform|PDF/DOCX → извлечение с координатой источника → сырой JSON → draft → ручная сверка и повторная сборка gaps.|meta.sourceRef,meta.gaps,confidence,@importJob|*|

## M. Персональная траектория

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|diagnostic|subject|Выбрать 3–5 утверждённых заданий разных навыков, вернуть предварительную карту; непройденные темы не считать ошибками.|studyPlanHints.diagnostic,skillTags,@diagnostic|*|
|study-plan|platform|Разложить дефициты и зависимости в топологическом порядке на N недель с учётом минут и дней повторения. Перегруз показать, не прятать.|engagement,studyPlanHints,@diagnostic,@profile.studyPlan|*|
|my-level|subject|Выбирать easy/medium/hard = 1/2/3 только внутри одного type. Если нужного уровня нет, оставить ближайший и обозначить замену.|difficulty,type,@mastery|*|

## N. Телефон

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|thumb-deck|platform|Свайп, полноэкранный режим и кнопки в нижней трети с safe-area; не перехватывать жесты ввода и графика.|render.layout,@deck,@preferences|*|
|vertical-resume|task|Портрет 9:16, поверх постера «Продолжить с места» для той же версии, без автозапуска.|assets.media.video.verticalUrl,@videoProgress|*|
|study-push|platform|Напоминать о тренировке только после opt-in, соблюдать тихие часы и отключение в один шаг.|@pushConsent,@timezone,@dueAt|*|

## O. Надёжность

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|quality-gate|platform|Показать уверенность извлечения и пробелы, запретить публикацию с critical, сохранить историю статусов.|confidence,pipelineStatus,meta.gaps,@revision|*|
|solution-signoff|task|Для manual показать проверяющего и дату у каждого решения редактору. Изменение решения снимает подпись.|manual,solutions.verifiedBy,solutions.verifiedAt|R27,P13–19|
|reason-check|task|После автопроверки открыть эталон и чеклист «Совпало ли рассуждение? Где разошлись шаги?», не менять балл.|solutions,explanation,@reflection|* авто|
|attempt-first|platform|До первой попытки не выдавать ответ и объяснение; после открыть разбор и отметить помощь на повторе.|answer,explanation,@attempt,@assistance|* тренировка|

## P. Межпредметные связи

|ID|Уровень|Действие и результат|Необходимые поля|Номера|
|---|---|---|---|---|
|skill-bridge|task|Карточка «Навык пригодится в другом предмете» только при существующей цели и общей метке.|crossSubject,skillTags|* с подтверждённой связью|
|skill-index|subject|Фильтр по словарю и сводка освоения навыка независимо от формулировки.|skillTags,@mastery|*|
|common-tools|platform|Таймер, блокнот с миллиметровкой и калькулятор отдельно от предметной панели. Калькулятор только по политике.|universalToolIds,@examSession.policy|*|

## Словарь skillTags v1

Закрытый набор данной версии матрицы; 2–4 разных тега, lowercase, без синонимов и номеров. Проверять по списку при импорте. Расширение через версию словаря и рецензию методиста, не свободный ввод. Первая метка — ведущий навык. Межпредметный переход требует общей метки и подтверждения редактора, а не совпадения номера.

`algebra`, `algorithms`, `analysis`, `argument`, `arithmetic`, `axis`, `bases`, `binary`, `choice`, `clusters`, `cohesion`, `counting`, `database`, `derivative`, `digits`, `discourse`, `double-n`, `dp`, `editing`, `encoding`, `equations`, `essay`, `extrema`, `files`, `finance`, `fractions`, `functions`, `games`, `geometry`, `graph`, `graphics`, `inequalities`, `intro`, `ip`, `isolation`, `lexicon`, `logic`, `loops`, `machine`, `model`, `morphology`, `negation`, `networks`, `norm`, `numbers`, `parameters`, `percent`, `plane`, `prefix`, `probability`, `processes`, `proof`, `punctuation`, `reading`, `recursion`, `rhetoric`, `roots`, `search`, `sorting`, `space`, `spacing`, `spelling`, `stress`, `strings`, `style`, `subordination`, `suffix`, `syntax`, `tables`, `transform`, `tree`, `truth`, `units`, `vectors`, `verb`.

Различать graph (чтение графика функции) и networks (графы сетей), numbers (свойства чисел) и digits (цифровая запись), model (математизация) и algorithms (алгоритм), stress (ударение) и norm (норма), dp (динамическое программирование) и games (игры). Пример кандидата для проверки: I17 → P4 по counting; без подтверждения crossSubject остаётся [].

## Редакторские заготовки J

Ниже один слот на подтверждённый случай. По умолчанию массивы пусты. В mistakePatterns не включать сырые тексты сочинений, идентификаторы детей или единственную случайную опечатку. Сопоставлять input тем же нормализатором, что и ответ. Не публиковать паттерн, совпадающий с допустимым ключом.

```json
{"faq":[{"question":"TODO(слабая-модель): перенести вопрос из утверждённой FAQ-карточки номера","answer":"TODO(слабая-модель): перенести ответ той же карточки"}],"mistakePatterns":[{"input":"TODO(слабая-модель): перенести обезличенный ошибочный ответ из проверенного кластера попыток","feedback":"TODO(слабая-модель): взять объяснение из заключения методиста","sampleCount":null}]}
```

`solutions[i].explanations[]` — два или три утверждённых уровня одного метода, а не новые способы:

|level|body|
|---|---|
|simple|TODO(слабая-модель): взять из короткой версии автора фразу «Что известно → что ищем» и первый переход.|
|standard|TODO(слабая-модель): взять из основного разбора пояснения «Шаг → почему он допустим».|
|advanced|TODO(слабая-модель): взять из расширенного разбора ограничения метода и проверку результата; если версии нет, пропустить.|

## Сквозные правила

**Приоритет режимов.** Строгий экзамен выше фокуса, тренировки, A/B и персонализации. Сервер выдаёт только условие и разрешённые ресурсы, без answer, answerVariants, solutions, подсказок, приватных тестов, обратной связи, видео и тьюторских карточек. В тренировке до первой реальной отправки также не отдавать ключи, explanations, эталонный код и разбор. Запуск редактора не равен отправке. Если после попытки разрешён разбор, повтор помечается assisted. Пустая отправка не открывает решение. Помощь и разрешённая доступность — разные события.

**Экзаменационные данные.** @examSession фиксирует studentId, variantId, subject, year, revision, startedAt, deadlineAt, submittedAt, policy; @attempt привязан к sessionId+seedKey и версии, содержит draft, answer, uncertain, revision, score/status. Время UTC, сервер выбирает последнюю подтверждённую ревизию до дедлайна. Повторная сдача возвращает прежний результат. Не интерполировать отсутствующую шкалу; пороги сравнивать только в подтверждённых единицах данного года. Для B не предполагать стобалльную шкалу.

**Аналитика.** @event = {eventId,attemptId,seedKey,revision,subject,n,mode,at,kind,blockId?,experimentId?,arm?}. Дедупликация eventId. Не передавать текст, код, ответы, голос или координаты касаний. При малой группе скрывать агрегаты. Один ученик в одной ветке эксперимента; считать отдельно первые попытки и повторы. Метрики ниже — проектные определения, не статистика текущих учеников.

## ЧТО УЖЕ ЕСТЬ vs ЧТО ДОБАВИТЬ

Статус относится к указанной части, не ко всему сценарию. «Есть в схеме» = исходная shared/schema/task-schema.json, не новый TaskFull. Для новых функций «надо реализовать» означает целевой сценарий целиком, даже если встречаются отдельные заготовки.

|Фича|Статус|Нужные поля / уже есть|Добавить или проверить|
|---|---|---|---|
|A реестр|есть в коде|shared/engine/multi-subject-tools.js, tools, render|Компоненты по факту; регистрацию B, восемь модулей, universalToolIds|
|A редактор|есть в коде|client/src/components/engine/CodeEditorWidget.tsx, runtime, assets.code, client/src/lib/runtime-api.ts, server/sandbox/runner.js|Проверить развёртывание, лимиты, серверные закрытые тесты, языки и файловый ввод|
|B видеокарточка|есть в коде|client/src/components/engine/VideoHint.tsx, provider/url/poster/t/title|solutionIndex, checkpoints, flags, subtitles, вертикаль, версии, @videoProgress|
|C/M траектория|надо реализовать|difficulty, type|engagement, studyPlanHints, @weakSpots, @studyPlan|
|D/K мотивация|надо реализовать|seedKey, assets.media.video.poster|@streak, @xpLedger, @challenge, @duel, @assistance|
|E ответы|есть в схеме|answerVariants, grading, solutions|mistakePatterns, variantTemplate, textBlock.audioUrl (уже есть)|
|F проверка|есть в схеме|manual, rubric, grading|@reviewQueue, @comments, @class, @assignment|
|G/N доступность и мобильный режим|надо реализовать|render.layout, poster|assets.voice, @preferences, @offlinePack, @pushConsent|
|H аналитика|надо реализовать|runtime-api.ts: logStudyEvent|@event, атрибуция, когортные метрики и A/B|
|I КИМ|есть в коде|shared/subjects/*.js: duration, scale, thresholds, examPolicy|exams[], @examSession, фиксация версий, очередь и протокол|
|J тьютор|надо реализовать|solutions, hints|faq, mistakePatterns, explanations, серверная политика|
|L редактор|есть в схеме|editorProfile.livePreview, validations, widgets|diffBase, reviewRequested, instructionDrafts, @mediaCatalog, импорт|
|O качество|надо реализовать|meta, visibility, tools/verify-content.mjs|confidence, pipelineStatus, meta.gaps, verifiedBy/At, отдельная проверка staging|
|P связи|надо реализовать|subject, n, type, tools|skillTags, crossSubject, universalToolIds, словарь|
