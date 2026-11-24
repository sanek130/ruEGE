import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileText,
  Highlighter,
  House,
  Lightbulb,
  Menu,
  Moon,
  Redo2,
  RotateCcw,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import './App.css';

type PromptPart = string | { slot: number };
type Exercise = {
  number: number;
  topic: string;
  prompt: string;
  parts: PromptPart[];
  answer: string;
  ruleTitle: string;
  ruleText: string;
  explanation: string;
};

const exercises: Exercise[] = [
  {
    number: 21,
    topic: 'Сложное предложение',
    prompt: 'Расставьте знаки препинания. Укажите цифры, на месте которых должна стоять запятая.',
    parts: [
      'Вечером ',
      { slot: 1 },
      ' когда стих ветер ',
      { slot: 2 },
      ' мы вышли к реке ',
      { slot: 3 },
      ' и долго смотрели на воду.',
    ],
    answer: '12',
    ruleTitle: 'Придаточная часть внутри главной',
    ruleText: 'Придаточную часть выделяем запятыми с двух сторон. Если перед ней уже стоит запятая, вторую ставим в конце придаточной части.',
    explanation: '«Когда стих ветер» — придаточная часть времени. Она стоит внутри главной, поэтому закрывается запятой. Перед одиночным «и» между однородными сказуемыми запятая не нужна.',
  },
  {
    number: 22,
    topic: 'Причастный оборот',
    prompt: 'Расставьте знаки препинания. Укажите цифры, на месте которых должны стоять запятые.',
    parts: [
      'Тропа ',
      { slot: 1 },
      ' ведущая к озеру ',
      { slot: 2 },
      ' была узкой ',
      { slot: 3 },
      ' но хорошо утоптанной.',
    ],
    answer: '123',
    ruleTitle: 'Причастный оборот после слова',
    ruleText: 'Если причастный оборот стоит после определяемого слова, отделите его запятыми. Однородные определения могут разделяться запятой перед «но».',
    explanation: '«Ведущая к озеру» стоит после слова «тропа» и выделяется с двух сторон. Союз «но» соединяет однородные определения «узкой» и «утоптанной».',
  },
  {
    number: 23,
    topic: 'Сложноподчинённое предложение',
    prompt: 'Расставьте знаки препинания. Укажите цифры, на месте которых должна стоять запятая.',
    parts: [
      'Море уже потемнело ',
      { slot: 1 },
      ' но на горизонте ',
      { slot: 2 },
      ' где только что зашло солнце ',
      { slot: 3 },
      ' ещё оставалась полоска света.',
    ],
    answer: '123',
    ruleTitle: 'Союз «но» и придаточная часть',
    ruleText: 'Перед противительным союзом «но» ставится запятая. Придаточная часть, включённая в середину главной, выделяется с двух сторон.',
    explanation: 'Запятая 1 разделяет части сложного предложения перед союзом «но». Придаточное «где только что зашло солнце» выделяется запятыми 2 и 3.',
  },
];

type Theme = 'dark' | 'light';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('ruege-study-theme-v2') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [past, setPast] = useState<number[][]>([]);
  const [future, setFuture] = useState<number[][]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [hintOpen, setHintOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const exercise = exercises[exerciseIndex];

  useEffect(() => {
    try {
      localStorage.setItem('ruege-study-theme-v2', theme);
    } catch {
      // Сохранение темы необязательно для предпросмотра.
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;

      if (event.key === 'Enter') {
        event.preventDefault();
        setChecked([...selected].sort((a, b) => a - b).join('') === exercise.answer);
      }
      if (event.key === 'Escape') resetAnswer();
      if (/^[1-3]$/.test(event.key)) toggleSlot(Number(event.key));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exercise.answer, selected]);

  function setQuestion(index: number) {
    setExerciseIndex((index + exercises.length) % exercises.length);
    setSelected([]);
    setPast([]);
    setFuture([]);
    setChecked(null);
  }

  function toggleSlot(number: number) {
    setPast((items) => [...items, selected]);
    setFuture([]);
    setSelected((items) => (
      items.includes(number)
        ? items.filter((item) => item !== number)
        : [...items, number].sort((a, b) => a - b)
    ));
    setChecked(null);
  }

  function undo() {
    if (!past.length) return;
    setFuture((items) => [...items, selected]);
    setSelected(past[past.length - 1]);
    setPast((items) => items.slice(0, -1));
    setChecked(null);
  }

  function redo() {
    if (!future.length) return;
    setPast((items) => [...items, selected]);
    setSelected(future[future.length - 1]);
    setFuture((items) => items.slice(0, -1));
    setChecked(null);
  }

  function resetAnswer() {
    if (selected.length) {
      setPast((items) => [...items, selected]);
      setFuture([]);
    }
    setSelected([]);
    setChecked(null);
  }

  const answer = [...selected].sort((a, b) => a - b).join('');
  const questionNumber = exercise.number;
  const themeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';

  return (
    <div className={`ege-root ege-${theme}`} id="start">
      <header className="ege-topbar">
        <button
          type="button"
          className="ege-mobile-menu"
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          data-testid="button-mobile-menu"
        >
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        <a href="#start" className="ege-brand" aria-label="ruЕГЭ — начало">
          <span className="ege-brand-mark"><BookOpen size={19} strokeWidth={2.1} /></span>
          <span className="ege-brand-word">ru<span>ЕГЭ</span></span>
        </a>
        <nav className="ege-top-links" aria-label="Основные разделы">
          <a className="is-current" href="#exercise">Тренировка</a>
          <a href="#variant-info">Варианты</a>
          <a href="#theory">Теория</a>
        </nav>
        <div className="ege-top-spacer" />
        <span className="ege-course-label"><i /> Русский язык <b>·</b> ЕГЭ 2026</span>
        <button
          type="button"
          className="ege-theme-toggle"
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          aria-label={themeLabel}
          title={themeLabel}
          data-testid="button-theme-toggle"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          <span>{theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</span>
        </button>
      </header>

      <div className="ege-body">
        <aside className={`ege-sidebar ${menuOpen ? 'is-open' : ''}`}>
          <div className="ege-side-caption">РАЗДЕЛЫ</div>
          <nav className="ege-side-nav" aria-label="Навигация по подготовке">
            <a href="#start" onClick={() => setMenuOpen(false)} data-testid="link-overview"><House size={17} />Главная</a>
            <a className="is-current" href="#exercise" onClick={() => setMenuOpen(false)} aria-current="page" data-testid="link-training"><FileText size={17} />Задания <span className="ege-nav-count">21</span></a>
            <a href="#variant-info" onClick={() => setMenuOpen(false)} data-testid="link-variants"><BookOpen size={17} />Варианты</a>
            <a href="#theory" onClick={() => setMenuOpen(false)} data-testid="link-theory"><Lightbulb size={17} />Теория</a>
            <a href="#mistakes" onClick={() => setMenuOpen(false)} data-testid="link-mistakes"><RotateCcw size={17} />Работа над ошибками</a>
          </nav>

          <div className="ege-side-rule" />
          <div className="ege-side-caption">ПРОГРЕСС</div>
          <div className="ege-daily-note" id="progress">
            <span className="ege-note-kicker">СЕГОДНЯ</span>
            <strong>Задания на день</strong>
            <span className="ege-daily-progress"><i style={{ width: '62%' }} /></span>
            <span className="ege-daily-foot"><b>3 из 5</b><span>выполнено</span></span>
          </div>
          <div className="ege-side-bottom">
            <div className="ege-avatar"><BookOpen size={15} /></div>
            <div><strong>Демо-режим</strong><span>Ответы не сохраняются</span></div>
          </div>
        </aside>

        <main className="ege-main">
          <div className="ege-content">
            <div className="ege-breadcrumb" aria-label="Путь страницы">
              <a href="#start">Подготовка</a><ChevronRight size={13} />
              <a href="#variant-info">Вариант № 1</a><ChevronRight size={13} />
              <span>Задание {questionNumber}</span>
            </div>

            <section className="ege-heading">
              <div>
                <div className="ege-eyebrow"><span>РУССКИЙ ЯЗЫК</span><i /> ЕГЭ 2026</div>
                <h1>Пунктуация</h1>
                <p>{exercise.topic} · задание {questionNumber}</p>
              </div>
            </section>

            <div className="ege-columns">
              <section className="ege-exercise-panel" id="exercise" aria-labelledby="exercise-title">
                <div className="ege-exercise-top">
                  <div className="ege-task-id">
                    <span className="ege-task-number">{String(questionNumber).padStart(2, '0')}</span>
                    <span><b id="exercise-title">Задание {questionNumber}</b><small>{exercise.topic}</small></span>
                  </div>
                  <div className="ege-task-meta">
                    <button
                      className="ege-help-button"
                      type="button"
                      aria-label="Открыть правило"
                      title="Нажмите на цифру в тексте, чтобы поставить запятую"
                      onClick={() => {
                        setHintOpen(true);
                        document.getElementById('theory')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      data-testid="button-help"
                    >
                      <CircleHelp size={16} />
                    </button>
                  </div>
                </div>

                <div className="ege-question-strip">
                    <span>ЗАДАНИЕ</span>
                  <div className="ege-question-steps" aria-label="Выбор задания">
                    {exercises.map((item, index) => (
                      <button
                        key={item.number}
                        type="button"
                        className={index === exerciseIndex ? 'is-current' : ''}
                        aria-pressed={index === exerciseIndex}
                        onClick={() => setQuestion(index)}
                        data-testid={`button-question-${item.number}`}
                      >
                        {item.number}
                      </button>
                    ))}
                  </div>
                  <span className="ege-step-of">из 27</span>
                </div>

                <div className="ege-prompt">
                  <span className="ege-prompt-marker">01 / ПРОЧИТАЙТЕ</span>
                  <p>{exercise.prompt}</p>
                </div>

                <div className="ege-text-area" lang="ru">
                  <div className="ege-text-margin">
                    <span>ФРАГМЕНТ</span>
                    <i />
                  </div>
                  <div className="ege-sentence">
                    {exercise.parts.map((part, index) => (
                      typeof part === 'string'
                        ? <span key={`text-${index}`}>{part}</span>
                        : (
                          <button
                            key={`slot-${part.slot}`}
                            type="button"
                            className={`ege-punct-slot ${selected.includes(part.slot) ? 'is-selected' : ''} ${checked !== null ? (exercise.answer.includes(String(part.slot)) ? 'is-expected' : '') : ''}`}
                            onClick={() => toggleSlot(part.slot)}
                            aria-label={`Место ${part.slot}${selected.includes(part.slot) ? ', запятая выбрана' : ', запятая не выбрана'}`}
                            aria-pressed={selected.includes(part.slot)}
                            data-testid={`button-slot-${part.slot}`}
                          >
                            <span>{part.slot}</span>
                            {selected.includes(part.slot) && <b>,</b>}
                          </button>
                        )
                    ))}
                  </div>
                  <div className="ege-text-foot">
                    <span>Нажмите на цифру, чтобы поставить запятую</span>
                    <span>можно выбрать несколько</span>
                  </div>
                </div>

                <div className="ege-answer-row">
                  <div className="ege-answer-copy">
                    <span className="ege-prompt-marker">02 / ВАШ ОТВЕТ</span>
                    <span>Запишите цифры без пробелов</span>
                  </div>
                  <div className={`ege-answer-field ${checked === true ? 'is-right' : checked === false ? 'is-wrong' : ''}`} data-testid="text-answer">
                    {answer || <span>например, 12</span>}
                  </div>
                  <button
                    type="button"
                    className="ege-check-button"
                    onClick={() => setChecked(answer === exercise.answer)}
                    data-testid="button-check-answer"
                  >
                    <Check size={16} /> Проверить
                  </button>
                </div>

                <div className="ege-work-tools">
                  <div className="ege-tool-actions">
                    <button type="button" onClick={undo} disabled={!past.length} data-testid="button-undo"><Undo2 size={15} /> Отменить</button>
                    <button type="button" onClick={redo} disabled={!future.length} data-testid="button-redo"><Redo2 size={15} /> Повторить</button>
                    <span />
                    <button type="button" onClick={resetAnswer} data-testid="button-clear-answer"><RotateCcw size={14} /> Очистить</button>
                  </div>
                  <span className="ege-key-hint"><kbd>1</kbd>—<kbd>3</kbd> выбрать <i /> <kbd>Enter</kbd> проверить</span>
                </div>

                {checked !== null && (
                  <div className={`ege-result ${checked ? 'is-right' : 'is-wrong'}`} role="status" aria-live="polite" data-testid="status-answer">
                    <span className="ege-result-icon">{checked ? <Check size={17} /> : <RotateCcw size={17} />}</span>
                    <span>
                      <strong>{checked ? 'Ответ верный' : 'Ответ не совпал'}</strong>
                      <small>{checked ? exercise.explanation : `Правильный ответ: ${exercise.answer}.`}</small>
                    </span>
                    <button type="button" onClick={() => setQuestion(exerciseIndex + 1)} data-testid="button-next-question">
                      Дальше <ChevronRight size={15} />
                    </button>
                  </div>
                )}
              </section>

              <aside className="ege-aside">
                <section className={`ege-rule-card ${hintOpen ? 'is-open' : ''}`} id="theory">
                  <button
                    type="button"
                    className="ege-rule-heading"
                    onClick={() => setHintOpen((open) => !open)}
                    aria-expanded={hintOpen}
                    data-testid="button-toggle-rule"
                  >
                    <span className="ege-rule-icon"><Highlighter size={16} /></span>
                    <span><small>ТЕОРИЯ</small><b>Правило к заданию</b></span>
                    <ChevronRight className="ege-rule-chevron" size={16} />
                  </button>
                  {hintOpen && (
                    <div className="ege-rule-body">
                      <span className="ege-rule-topic">{exercise.topic.toUpperCase()}</span>
                      <h2>{exercise.ruleTitle}</h2>
                      <p>{exercise.ruleText}</p>
                      <div className="ege-rule-example">
                      <span>ПРИМЕЧАНИЕ</span>
                        <p>Сначала найдите грамматическую основу. Запятая становится понятной, когда ясна связь частей.</p>
                      </div>
                      <a href="#mistakes" className="ege-rule-link">Разобрать ответ <ChevronRight size={14} /></a>
                    </div>
                  )}
                </section>

                <section className="ege-progress-card" id="variant-info">
                  <div className="ege-aside-overline"><span>ВАРИАНТ 01</span><span>2026</span></div>
                  <div className="ege-progress-title"><strong>21</strong><span>из 27 заданий</span></div>
                  <div className="ege-progress-track"><i style={{ width: `${(questionNumber / 27) * 100}%` }} /></div>
                  <div className="ege-progress-bottom"><span>Текущая тема</span><b>Пунктуация</b></div>
                  <div className="ege-progress-bottom"><span>Время</span><b>без ограничений</b></div>
                </section>

                <section className="ege-coach-note" id="mistakes">
                  <div className="ege-coach-title"><Lightbulb size={15} /><span>Пояснение</span></div>
                  <p>{checked === true ? exercise.explanation : 'Не ставьте запятую «на слух». Найдите границы частей и проверьте, не однородные ли это члены.'}</p>
                  <button type="button" onClick={() => setHintOpen(true)} data-testid="button-open-theory">Открыть правило <ChevronRight size={14} /></button>
                </section>

              </aside>
            </div>

            <footer className="ege-footer">
              <span>ruЕГЭ <i /> ЕГЭ 2026</span>
              <a href="#start">К началу <ChevronRight size={13} /></a>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
