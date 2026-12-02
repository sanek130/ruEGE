// Разбор заданий 4: слова из таблиц теории (выверенный минимум) -> ответ.
import fs from 'node:fs';
import { tasks4 } from './n4-words.mjs';

// Выверенный орфоэпический минимум ЕГЭ (проверено по правилам и словарю).
const DICT = `
аэропОрты бАнты бОроду бухгАлтеров вероисповЕдание вОдопровод газопровОд граждАнство
дефИс диспансЕр докумЕнт досУг жалюзИ каталОг квартАл киломЕтр кОнусы корЫсть крАны
кремЕнь лЕкторы лОктя лыжнЯ мЕстностей намЕрение нОвости ногтЯ обеспЕчение обОдрен
Отрочество партЕр портфЕль пОручни придАное призЫв свЕкла сирОты срЕдства стАтуя
столЯр тамОжня тОрты тУфля цепОчка цемЕнт цЕнтнер шАрфы шофЁр щавЕль Эксперт

вернА знАчимый красИвее красИвей мозаИчный прожОрлива прозОрлива слИвовый
кУхонный ловкА

балОванный включЁнный довезЁнный засЕленный закупОренный избалОванный нажИвший
налИвший нарОщенный низведЁнный ободрЁнный ободрИть озлОбить оклЕить откУпорить
отОзванный отозвАвший отчАявшийся прИнятый прИнят приручЁнный сОгнутый сОзданный
создАв зАгнутый

бАловать бралА бралАсь взЯлась взЯлся включИть включИт вручИт влИться влИлся вОвремя
воспринЯть воссоздАв вЫзвать дозвонИтся дозИровать закУпорить занЯть занЯл занЯла
заперЕться защемИт защемИть звонИм звонИт звонИшь знАчимый исчЕрпать каталОг
клАла клЕить кралАсь крАлась лгАла лгалА лилА лилАсь насорИт начАв начАвший начАть
началА обзвонИт облЕгчить облегчИть обогнАть обогналА ободрИть ободрИться одолжИть
озлОбить оклЕить опломбировАть опОшлить освЕдомиться отбылА отдав отозвалА отозвалАсь
перелИть перелилА повторИть повторИт пОнял понялА позвАть позвонИт позвонИшь полИть
полилА положИть положИл понЯть понЯв послАть послАла прИбыл прибылА прИбыло прибЫть
прИняли принЯть сорИть сорИт сОздал создалА срЕдства стАвить убралА убыстрИть углубИть
укрепИт цемЕнт чЕрпать шАрфы

дОверху дОнизу дОсуха донЕльзя добелА затемнО засветлО надОлго нАверх навЕрх нАискось
нОвостей нОгтей нОжниц нОжницы нОготь Отрочество свЕрлит сверлИть сверлИшь тОртов
тОрты дОсуг дОнельзя дОбЕла дОчиста зАгодя зАтемно исстАри наОтмашь наИскось
`;

const KEY = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');
const idxOf = (w) => { let vi = -1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };

const map = new Map();
for (const w of DICT.split(/\s+/).filter(Boolean)) {
  const k = KEY(w);
  const i = idxOf(w);
  if (!k || i < 0) { console.log('!! плохая запись', w); continue; }
  if (map.has(k) && map.get(k).idx !== i) console.log('!! дубль с разным ударением', k, map.get(k).form, w);
  map.set(k, { form: w, idx: i });
}
console.log('словарь:', map.size);

const clean = (text) => String(text).replace(/\([^)]*\)/g, ' ').trim().replace(/[.,;]+$/, '');

const results = [];
for (const t of tasks4) {
  const rs = t.body.split('\n').map((l) => l.match(/^\s*(\d)\)\s*(.+)$/)).filter(Boolean).map((m) => ({ n: m[1], text: m[2].trim() }));
  const verdicts = rs.map((r) => {
    const w = clean(r.text);
    const e = map.get(KEY(w));
    if (!e) return '?';
    return idxOf(w) === e.idx ? 'ok' : 'bad';
  });
  const isWrong = /НЕВЕРНО/i.test(t.instruction);
  results.push({ t, rs, verdicts, isWrong });
}

let solved = 0, unknown = 0, ambiguous = 0;
const unknownWords = new Map();
for (const r of results) {
  const bad = r.verdicts.filter((v) => v === 'bad').length;
  const unk = r.verdicts.filter((v) => v === '?').length;
  r.verdicts.forEach((v, i) => { if (v === '?') { const w = clean(r.rs[i].text); unknownWords.set(w, (unknownWords.get(w) || 0) + 1); } });
  if (r.isWrong) {
    if (bad === 1 && unk === 0) { r.answer = r.rs[r.verdicts.indexOf('bad')].n; solved++; }
    else if (bad > 1) { r.problem = `два и более неверных варианта (${bad})`; ambiguous++; }
    else { r.problem = `не хватает словаря (${unk})`; unknown++; }
  } else {
    if (unk === 0 && bad > 0 && bad < 5) { r.answer = r.rs.filter((_, i) => r.verdicts[i] === 'ok').map((x) => x.n).join(''); solved++; }
    else if (unk === 0 && bad === 0) { r.problem = 'все варианты верные — нет ответа'; ambiguous++; }
    else { r.problem = `не хватает словаря (${unk})`; unknown++; }
  }
}
console.log(`решено: ${solved}, неоднозначно: ${ambiguous}, нет слова: ${unknown}, всего ${results.length}`);
console.log('\n--- НЕОДНОЗНАЧНЫЕ ---');
for (const r of results.filter((x) => x.problem && !x.problem.startsWith('не хватает'))) console.log(r.t.seedKey, r.problem, '|', r.rs.map((x) => x.text).join(' / '));
console.log('\n--- СЛОВА, КОТОРЫХ НЕТ В СЛОВАРЕ ---');
console.log([...unknownWords.entries()].sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w}(${c})`).join(', '));
fs.writeFileSync('work/n4-results.json', JSON.stringify(results.map((r) => ({ seedKey: r.t.seedKey, answer: r.answer || null, problem: r.problem || null, verdicts: r.verdicts })), null, 1));
