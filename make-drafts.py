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
