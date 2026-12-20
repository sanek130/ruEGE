// shared/subjects/index-patch.js
// ПАТЧ для shared/subjects/index.js — добавить регистрацию math-profil и informatics
// 
// TODO для слабой модели:
//   Открой существующий shared/subjects/index.js и добавь в него:
//   1. Импорт mathProfil из './math-profil.js'
//   2. Импорт informaticsTasks из './informatics-tasks.js'
//   3. Добавить в объект subjectRegistry или subjects массив
//
// Пример — найди в index.js что-то вроде:
//   export const subjects = [russian, informatics];
// И добавь:
//   import { mathProfil } from './math-profil.js';
//   export const subjects = [russian, mathProfil, informatics];
//
// Или если там объект:
//   export const subjectMap = { russian, 'math-profil': mathProfil, informatics };

// ── ДОБАВИТЬ В НАЧАЛО shared/subjects/index.js ──────────────────────────────
/*
import { mathProfil } from './math-profil.js';
import { informaticsTasks } from './informatics-tasks.js';
*/

// ── ДОБАВИТЬ В informatics.js (дополнить tasks: []) ─────────────────────────
// Вместо tasks: [] — сделать tasks: informaticsTasks (импорт)
// import { informaticsTasks } from './informatics-tasks.js';
// export const informatics = {
//   ...существующие поля...
//   tasks: informaticsTasks,   // ← вот это добавить
// };

// ── Вспомогательная функция getSubject (добавить в index.js если нет) ────────
export function getSubject(slug) {
  // TODO: вернуть объект предмета по slug
  // Слабая модель: заменить на реальный map из существующего index.js
  const map = {
    'russian': null,       // уже есть — импортировать
    'math-profil': null,   // TODO: импортировать из './math-profil.js'
    'informatics': null,   // уже есть — импортировать
    'math-basic': null,    // из plannedCore
  };
  return map[slug] || null;
}

// ── Список всех активных предметов ───────────────────────────────────────────
// TODO: заменить null на реальные импорты
export const ALL_SUBJECTS = [
  // russian,     // уже есть
  // mathProfil,  // TODO: добавить
  // informatics, // уже есть (статус planned → active после заполнения tasks[])
];
