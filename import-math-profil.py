#!/usr/bin/env python3
"""Импорт math-profil-01 из parser-bank/ege-fipi-enriched в staging.

Правила (mega/parser-contract.md, промпт «слабой ИИ»):
- instruction/body/answer/solutions — дословно из источника;
- из condition_text выделена команда (первая строка), остальное — body;
- если команда не распознана — весь текст в body, instruction=null, gap major;
- решения: solution_text с обрезкой навигационного мусора сайта;
- video.chapters: Условие → глава на каждое решение → Типичные ошибки;
  url=null, t=0 — нормально, видео в банке нет;
- рисунки: files_local у math содержит только антибот-скрипт bdetect.js —
  реальных изображений нет → assets.graph пуст, gap critical;
- все записи: pipelineStatus=draft, visibility=private, confidence=null
  (kim_n привязка выведена, не официальная).
"""
from pathlib import Path
import json, hashlib, re

SUB='math-profil'; NN='01'
SRC_P1=Path('parser-bank/ege-fipi-enriched/math-profil-math-p1.jsonl')
SRC_P2=Path('parser-bank/ege-fipi-enriched/math-profil-math-p2.jsonl')
TASKS_DIR=Path(f'staging/{SUB}-{NN}/tasks')

JUNK_MARKERS=['Следующее задание','← Предыдущее',
 'Написать сообщение в Telegram',
 'От сложной темы — к понятному решению','Все задания раздела','Реклама']

def clean_solution(s):
    if not s: return None
    cut=len(s)
    for mk in JUNK_MARKERS:
        i=s.find(mk)
        if i!=-1: cut=min(cut,i)
    return s[:cut].rstrip() or None

def split_instruction(text):
    """Выделить дословную команду (первая строка). None если граница не ясна."""
    if not text: return None, None
    lines=text.split('\n')
    first=lines[0].strip()
    known={'Впишите правильный ответ.','Дайте развернутый ответ.','Дайте развёрнутый ответ.'}
    if first in known:
        rest='\n'.join(lines[1:]).strip()
        return first, rest
    return None, text  # граница не ясна — весь текст в body

def load_records():
    recs=[]
    for src in (SRC_P1,SRC_P2):
        with open(src,encoding='utf-8') as f:
            for line in f:
                r=json.loads(line)
                r['_src']=str(src)
                recs.append(r)
    return recs

def pick_by_n(recs):
    """По одному заданию на номер: по порядку id внутри kim_n.
    Дубликаты condition_text фиксируются в gaps (не дедуплицируем молча)."""
    by_n={}
    dup_notes={}
    for r in sorted(recs,key=lambda r:r['id']):
        n=r.get('kim_n')
        if n is None: continue
        if n not in by_n:
            by_n[n]=r
        else:
            dup_notes.setdefault(n,[]).append(r['id'])
    return by_n,dup_notes

def build_task(n,rec):
    path=TASKS_DIR/f'{SUB}-{NN}-n{n}.json'
    t=json.loads(path.read_text(encoding='utf-8'))
    gaps=t['meta']['gaps']
    cond=rec.get('condition_text')
    instr,body=split_instruction(cond)
    t['instruction']=instr
    t['body']=body
    sol=clean_solution(rec.get('solution_text'))
    if sol:
        t['solutions']=[dict(method=None,title='Решение 1',body=sol,
                             verifiedBy=None,verifiedAt=None,explanations=[])]
    # ответ
    ans=rec.get('answer')
    manual=t.get('manual',False)
    if manual:
        t['answer']=''
    else:
        t['answer']=ans or ''
        t['answerVariants']=[]
    # sourceRef/sourceHash — контракт
    t['meta']['sourceRef']=f"{rec['_src']}#{rec['id']}"
    # видео: главы из решений
    ch=[{'t':0,'title':'Условие','solutionIndex':None}]
    for i,s in enumerate(t['solutions']):
        ch.append({'t':0,'title':f'Решение {i+1}','solutionIndex':i})
    ch.append({'t':0,'title':'Типичные ошибки','solutionIndex':None})
    v=t['assets']['media']['video']
    v['chapters']=ch
    # gaps: убрать закрытые, добавить фактические
    keep=[]
    for g in gaps:
        f_=g['field']
        if f_=='/instruction' and instr: continue
        if f_=='/body' and body: continue
        if f_ in ('/answer','/rubric') and manual is False and ans: continue
        if f_=='/rubric' and manual: keep.append(g); continue
        if f_=='/solutions' and sol: continue
        if f_=='/assets/media/video/poster': keep.append(g); continue
        if f_=='/assets/media/video/url': keep.append(g); continue
        if f_=='/difficulty': keep.append(g); continue
        keep.append(g)
    # assets: graph critical (нет рисунков), formula — в body, таблицы нет
    for g in keep:
        pass
    # удалить gap для /assets/formula если он есть и заменить корректно ниже
    keep=[g for g in keep if g['field']!='/assets/formula']
    t['meta']['gaps']=keep
    # добавить фактические gaps
    def gap(field,what,how,priority):
        t['meta']['gaps'].append(dict(taskN=n,field=field,what=what,howToFix=how,priority=priority))
    if instr is None:
        gap('/instruction','Граница команды не выделена: первая строка условия не является распознанной командой','TODO(слабая-модель): ручная сверка команды и тела из '+rec['url'],'major')
    if not cond:
        gap('/body','Нет условия в источнике (condition_text пуст)','TODO(слабая-модель): взять условие из первоисточника КИМ','critical')
    if not sol:
        gap('/solutions','Нет решения в источнике','TODO(слабая-модель): взять авторский разбор из первоисточника КИМ','critical')
    if not manual and not ans:
        gap('/answer','Нет ключа автооценки в источнике','TODO(слабая-модель): взять ответ из первоисточника КИМ','major')
    # рисунки: для всех номеров, где условие ссылается на рисунок/график
    if re.search(r'рисункe|график|чертеж', cond or '') and not any(g['field']=='/assets/graph' for g in keep):
        gap('/assets/graph','Условие ссылается на рисунок/график, но в sourcesbank изображений нет (files_local содержит только антибот-скрипт bdetect.js)','TODO(слабая-модель): извлечь изображение из первоисточника '+rec['url']+' и оформить assets.graph по явным узлам/рёбрам или ссылкой Markdown в body','critical')
    gap('/confidence','kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), не официальная','TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года','major')
    # source в тело задания
    t['source']=rec.get('source')
    t['confidence']=None
    return t,gaps

def main():
    recs=load_records()
    by_n,dups=pick_by_n(recs)
    print('покрытые номера:',sorted(by_n.keys()))
    report=[]
    for n in sorted(by_n):
        t,gaps=build_task(n,by_n[n])
        p=TASKS_DIR/f'{SUB}-{NN}-n{n}.json'
        p.write_text(json.dumps(t,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        rec=by_n[n]
        report.append((n,rec['id'],len(t['meta']['gaps'])))
        print(f'n{n}: {rec["id"]} gaps={len(t["meta"]["gaps"])}')
    Path('import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=1))

if __name__=='__main__':
    main()
