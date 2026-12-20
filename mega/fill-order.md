# Порядок заполнения • инструкция исполнителю

Работай только с копией в staging. Не решай задание, не придумывай ключ, исходный текст, вариант, метод, диапазон, таймкод или подпись. Нет данных — null для скаляра, [] для неизвестного списка, запись в meta.gaps по [контракту](parser-contract.md). Значение null не заменять строкой «null». Метка в строке всегда `TODO(слабая-модель): что взять и откуда`. Маркеры из examples — адреса работы, не учебный контент.

## 1. Сначала subject

Сформируй отдельный объект на каждый предмет. В корне репозитория выполнить (не меняет исходники):
```sh
mkdir -p staging/subjects
node --input-type=module <<'JS'
import r from './shared/subjects/russian.js';
import m from './shared/subjects/math-profil.js';
import i from './shared/subjects/informatics.js';
import {plannedCore} from './shared/subjects/planned-core.js';
import {writeFileSync} from 'node:fs';
for(const source of [r,m,plannedCore.mathBasic,i]) {
 const s=structuredClone(source);
 s.exams ??= [{year:s.year,exam:s.exam,duration:s.duration,scale:s.scale,thresholds:s.thresholds}];
 writeFileSync(`staging/subjects/${s.slug}.json`,JSON.stringify(s,null,2)+'\n');
}
JS
```
Не менять subjects/index.js. `exams[]` — новый адаптер, старые duration (минуты), scale и thresholds остаются. TODO(слабая-модель): сопоставить год и шкалы с утверждённым паспортом данного экзамена; отсутствие или несовпадение — manifest.importErrors, не копировать пороги соседнего предмета. Для plannedCore.mathBasic tasks пуст: создать 21 проектную запись `{n,slug,answer,tools}` из колонок матрицы (slug = хвост type, answer = answerType); оставить planned до проверки редактором. Не заполнять баллы по аналогии.

## 2. Затем один полный проход по матрице

- Найди папку по [алиасам](parser-contract.md), X = NN. Создай копию образца своего предмета для каждой строки [матрицы](subject-matrix.template.md). Перезапиши n, type, seedKey, answerType, grading.mode, tools и render.enabledTools, blocks, subjectPack, skillTags, engagement. Не переноси gaps, правила и условные поля от чужого номера. Сбрось confidence=null, visibility=private, pipelineStatus=draft. multiPart из tasks[n по значению].multiPart или явных пунктов, иначе false. rules из записи номера либо []. manual только для mode=manual. Для manual взять rubric по номеру и году, иначе удалить rubric. layout = code-wide при codeEditor, иначе graph-wide при graph, иначе default.
- Применяй только перечисленные assets по легенде; при дополнительных исходных материалах следуй таблице parser-contract. Удали runtime без codeEditor, simulation без S. Для P4/5 тип probability, P11 function-plot, P18 slider (P=math-profil); параметры только из паспорта. Без утверждённого диапазона не включать интерактив. Не копируй параметр a в другой номер. Перед заполнением удалить тесты-заглушки, если нет пакета тестов, и зарегистрировать пробел. Для И17 сохранить формат ответа, не заменять его кодом.
- Выполни **четыре TODO в каждой строке**. Условие переносить дословно. TODO(слабая-модель): взять difficulty из редакторской карточки; hints/explanation, названия и метод каждого решения из разбора, не из предположения о номере. Если решений нет — один пустой слот с method=null, отдельный gap. TODO(слабая-модель): faq, mistakePatterns и explanations переносить только из утверждённых записей [реестра](feature-registry.md); при отсутствии оставить пустые массивы. Включать voice только при наличии сценария. Для всех обязательных недостающих данных создать собственные gaps с текущим taskN.

### Автосборка пустых карточек без ручного копирования

Вместо ручного клонирования сохрани следующий блок вне банка как `make-drafts.py`. После шага 1 запусти `python make-drafts.py informatics 01`, заменив аргументы на нужные subject и NN. Работает только с пустым каталогом назначения. Это заготовки **до** переноса сырья: примеры показывают вложенную структуру, а здесь слоты отсутствующих ресурсов намеренно пусты. Не перезаписывает готовый файл. После запуска выполнить содержательную часть шага 2 и проверить все gaps. Применять только к неизменённым таблицам матрицы.

```python
from pathlib import Path
import json, re, sys
root=Path('mega'); sub,nn=sys.argv[1:]; assert sub in ('russian','math-profil','math-basic','informatics') and re.fullmatch(r'(?!00)[0-9]{2}',nn)
subject=json.loads(Path(f'staging/subjects/{sub}.json').read_text()); assert subject['slug']==sub
out=Path('staging')/(sub+'-'+nn)/'tasks'; out.mkdir(parents=True,exist_ok=True)
lines=(root/'subject-matrix.template.md').read_text().splitlines()
for line in lines:
 if not re.match(r'^\| [0-9]+ \| '+re.escape(sub)+r'\.',line): continue
 n,typ,ans,mode,tools,blocks,pack,assets,chap,eng,tags,ins,body,key,sol=[c.strip() for c in line.strip('|').split('|')]; n=int(n)
 split=lambda z:[] if z=='—' else z.split(',')
 tools,blocks,assets=map(split,(tools,blocks,assets)); manual=mode=='manual'; code='codeEditor' in blocks
 source=next((a for a in subject['tasks'] if a['n']==n),{}); mins,load,*_=eng.split('/')
 seed=f'{sub}-{nn}-n{n}'; f=out/(seed+'.json'); assert not f.exists(),f
 t=json.loads((root/'examples'/f'{sub}.json').read_text()); a=t['assets']; v=a['media']['video']; v.update(checkpoints=[],interactiveFlags=dict(codeRunAt=[],graphAt=[],formulaAt=[]),mediaId=seed)
 a.clear();a['media']={'video':v}; gaps=[];todo='TODO(слабая-модель): '
 def gap(ptr,action,priority='major'):
  gaps.append(dict(taskN=n,field=ptr,what='Требуется сверка: '+ptr,howToFix=action.replace('X №',nn+' №') if action.startswith(todo) else todo+action,priority=priority))
 for ptr,msg in [('/instruction',ins),('/body',body),('/rubric' if manual else '/answer',key),('/solutions',sol),('/difficulty','перенести уровень из карточки методиста')]:gap(ptr,msg,'critical' if ptr in ['/body','/instruction'] else 'major')
 gap('/assets/media/video/poster','взять постер из медиакаталога');gap('/assets/media/video/url','перенести запись и монтажный лист из медиакаталога','minor')
 for k in assets:
  if k in ('V','W'):continue
  if k=='S':
   a['simulation']={'type':{4:'probability',5:'probability',11:'function-plot',18:'slider'}[n],'params':[],'stateSchema':None};gap('/assets/simulation','взять params и stateSchema из паспорта симуляции','minor');continue
  a[k]=[] if k in ('tables','graph','files','code') else {};gap('/assets/'+k,'сверить с variant.json и data/ по таблице преобразований','major' if k=='code' else 'critical')
 if not code:t.pop('runtime',None)
 else:
  t['runtime']['tests']=[];gap('/runtime/tests','перенести входы и эталоны пакета тестов')
 if sub=='math-basic':gap('/type','подтвердить проектный профиль по спецификации года')
 meta={'gaps':gaps}
 if source.get('slug') and source['slug']!=typ.split('.')[-1]:meta['legacyType']=source['slug']
 flags={k.lstrip('!'):not k.startswith('!') for k in split(pack)}
 if flags.get('hasMatching'):t['matching']={};gap('/matching','перенести обе колонки из raw_text','critical')
 if not manual:t.pop('rubric',None)
 if manual: t['rubric']=None
 norm={'commaToPoint':True} if mode=='numeric' else {'stripSpaces':False} if sub=='informatics' and ans=='word' else {}
 t.update(n=n,type=typ,seedKey=seed,answerType=ans,manual=manual,multiPart=bool(source.get('multiPart')),rules=source.get('rules',[]),tools=tools,subjectPack=flags,skillTags=split(tags),meta=meta,instruction=ins,body=body,answer='' if manual else key,solutions=[dict(method=None,title='Решение 1',body=sol,verifiedBy=None,verifiedAt=None,explanations=[])],grading=dict(mode=mode,normalize=norm,partialScore=manual,sandboxTestIds=[]),render=dict(blocks=blocks,enabledTools=tools,layout='code-wide' if code else 'graph-wide' if 'graph' in blocks else 'default'),engagement=dict(estimatedMinutes=int(mins),cognitiveLoad=int(load),prerequisiteSlugs=[],followUpSlugs=[]))
 f.write_text(json.dumps(t,ensure_ascii=False,indent=2).replace('X №',nn+' №')+'\n',encoding='utf-8')
```

## 3. Собери главы после solutions

Построй «Условие» → по главе на каждое решение → «Типичные ошибки» по [video-spec](video-spec.md). Не копируй индекс 0 на все главы. Без записи url=null, времена 0, checkpoints и массивы событий очистить, poster взять из медиакаталога, если нет — gap. Не придумывать видеоссылки. Проверь manifest.

## 4. Verify, gaps и передача

Из корня проекта при распаковке в `mega/` (Python с jsonschema):
```sh
python - <<'PY'
from jsonschema import Draft7Validator as V, FormatChecker
from pathlib import Path
import json
load=lambda p:json.loads(Path(p).read_text(encoding='utf-8'))
s=load('mega/task-full.schema.json'); V.check_schema(s); v=V(s,format_checker=FormatChecker())
files=sorted(Path('staging').glob('*/tasks/*.json')); assert files, 'Нет данных для проверки'
seen=set()
for f in files:
 t=load(f); v.validate(t); k=t['seedKey']; assert k not in seen and k==f.stem, f; seen.add(k)
 assert t['type'].startswith(f"{t['subject']}.{t['n']}."), f
 gaps=t['meta']['gaps']; assert all(g['taskN']==t['n'] and all(g[x] for x in ('field','priority','what','howToFix')) for g in gaps), f
 ch=t['assets']['media']['video']['chapters']; assert ch and {x['solutionIndex'] for x in ch if x.get('solutionIndex') is not None}==set(range(len(t['solutions']))),f
 print(k,len(gaps),'gaps',*[g['field'] for g in gaps if g['priority']=='critical'])
PY
npm run verify
```
Это два разных теста: npm проверяет старый seed, **не staging**. Исправить расхождения, повторить оба. Дополнительно по [контракту](parser-contract.md):

- [ ] Покрытие варианта 27/19/21/27 соответственно, нет дублей и неподтверждённых подмен.
- [ ] Проверены файлы и хеши, индексы решений, ответы, ограничения режима и доступность блоков.
- [ ] Каждый нерешённый TODO обязательного поля отражён в gaps; обновлён docs/gaps.md.
- [ ] Нет critical и есть главы → передать на ревью. Иначе оставить draft и назвать блокеры.
- [ ] Не выставлять reviewed/published самостоятельно. Проверка профиля черновика не заменяет редакторский чеклист публикации.
