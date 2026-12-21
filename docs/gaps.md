# gaps.md — Список пропущенных данных (TODO для заполнения)

Файл автоматически обновляется при конвертации вариантов.
Формат: `[ПРЕДМЕТ][ВАРИАНТ][ЗАДАНИЕ] — описание пропуска — приоритет`

---

## 🔴 КРИТИЧЕСКИЕ — без этих данных задание невозможно отрендерить

| Предмет | Вариант | Задание | Пропуск | Как устранить |
|---------|---------|---------|---------|---------------|
| math-profil | matpro-01 | №2 | Координаты/данные векторов a и b (нет картинки) | Добавить `assets.formula.latex` с конкретными векторами |
| math-profil | matpro-01 | №8 | График производной f'(x) — нет данных о нулях | Добавить `assets.graph` с точками или `assets.media.image` |
| math-profil | matpro-01 | №11 | График f(x)=aˣ+b — нет a и b из графика | Добавить `assets.formula.latex` с конкретными a,b |
| math-profil | matpro-02 | №1 | Угол между векторами — нет рисунка с числами | Добавить `assets.formula.latex` |
| math-profil | matpro-02 | №2 | Квадрат длины вектора a+b — нет компонент | Добавить данные векторов |
| math-profil | matpro-02 | №5 | Лабиринт — нет рисунка | Добавить `assets.graph` с вероятностями |
| math-profil | matpro-02 | №8 | График f(x) — нет данных о точках | Добавить `assets.graph` |
| math-profil | matpro-02 | №11 | График f(x)=k√x — нет k | Добавить данные |
| informatics | inf-01 | №1 | Рисунок графа дорог — нет буквенных обозначений | Добавить `assets.graph.nodes` с буквами |
| informatics | inf-01 | №3 | Файл БД (xlsx) | `assets.files[{name: "task3-inf01.xlsx"}]` |
| informatics | inf-01 | №9 | Файл xlsx с числами | `assets.files[{name: "task9-inf01.xlsx"}]` |
| informatics | inf-01 | №10 | Текст глав XIII-XV "Отцы и дети" | `assets.files[{name: "task10-inf01.txt"}]` |
| informatics | inf-01 | №17 | Файл с 10000 числами | `assets.files[{name: "task17-inf01.txt"}]` |
| informatics | inf-01 | №18 | Файл xlsx с полем робота | `assets.files[{name: "task18-inf01.xlsx"}]` |
| informatics | inf-01 | №22 | Таблица процессов (ID, длит, зависимости) | `assets.tables[{...}]` |
| informatics | inf-01 | №24 | Текстовый файл (~10^7 букв) | `assets.files[{name: "task24-inf01.txt"}]` |
| informatics | inf-01 | №25 | Нет файлов (задание без файла, только диапазон) | ✅ Данные есть, нужно только решение |
| informatics | inf-01 | №26 | Файл с занятыми местами | `assets.files[{name: "task26-inf01.txt"}]` |
| informatics | inf-01 | №27 | Файлы А и Б | `assets.files[...]` |
| russian | rus-01 | №1,23-26 | Текст пассажа В.Распутина "Байкал" | Добавить `assets.textBlock.text` |
| russian | rus-02 | №1,23-26 | Текст пассажа о счастье/языке | Добавить `assets.textBlock.text` |
| informatics | inf-02 | ВСЕ | Второй вариант информатики не предоставлен полностью | Смотри inf-02 данные |

---

## 🟡 НЕКРИТИЧЕСКИЕ — ответы требуют проверки/уточнения

| Предмет | Вариант | Задание | Проблема |
|---------|---------|---------|---------|
| math-profil | matpro-01 | №1 | Ответ BH = ? — нужна проверка: tgA=5, BH=AB·cos²A |
| math-profil | matpro-01 | №4 | Вероятность 12/25 — проверить комбинаторную формулу |
| math-profil | matpro-01 | №5 | Формула P(n) — уточнить: «при первом выстреле 0.4, последующих 0.6» |
| math-profil | matpro-01 | №7 | g(2-x)/g(2+x) = ? Проверить знак |
| math-profil | matpro-01 | №9 | ω ≤ 120 — проверить вычисление |
| informatics | inf-01 | №4 | Дерево Фано: построить и подсчитать ГРАММ |
| informatics | inf-01 | №5 | Автомат: ответ 57 — нужна программа перебора |
| informatics | inf-01 | №6 | Площадь объединения — уточнить смещение прямоугольника |
| informatics | inf-01 | №8 | Слово на 210-м месте — проверить перевод 209 в трёхзначную |
| informatics | inf-01 | №11 | Байты на пользователя: 17 или 16? Пересчитать |
| informatics | inf-01 | №12 | МТ: ответ 371 — нужна трассировка |
| informatics | inf-01 | №13 | IP-маска: количество вариантов маски |
| informatics | inf-01 | №14 | Цифры 6 в сс7 — вычислить вычитание |
| informatics | inf-01 | №15 | Количество A: 23 или 12? Пересчитать |
| informatics | inf-01 | №19 | Игра с двумя кучами: ответ 24 — проверить |
| russian | rus-01 | №7 | ПРОРОНЯЯ → ПРОРОНИВ или ОБОИХ → ОБОИМИ? |
| russian | rus-01 | №22 | Порядок соответствий — проверить по тексту Евтушенко |
| math-profil | matpro-90 | №1 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №1 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №1 | /confidence — нет верификации |
| math-profil | matpro-90 | №1 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №1 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №2 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №2 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №2 | /confidence — нет верификации |
| math-profil | matpro-90 | №2 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №2 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №3 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №3 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №3 | /confidence — нет верификации |
| math-profil | matpro-90 | №3 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №3 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №4 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №4 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №4 | /confidence — нет верификации |
| math-profil | matpro-90 | №4 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №4 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №5 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №5 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №5 | /confidence — нет верификации |
| math-profil | matpro-90 | №5 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №5 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №6 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №6 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №6 | /confidence — нет верификации |
| math-profil | matpro-90 | №6 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №6 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №7 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №7 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №7 | /confidence — нет верификации |
| math-profil | matpro-90 | №7 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №7 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №8 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №8 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №8 | /confidence — нет верификации |
| math-profil | matpro-90 | №8 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №8 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №9 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №9 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №9 | /confidence — нет верификации |
| math-profil | matpro-90 | №9 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №9 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №10 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №10 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №10 | /confidence — нет верификации |
| math-profil | matpro-90 | №10 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №10 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №11 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №11 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №11 | /confidence — нет верификации |
| math-profil | matpro-90 | №11 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №11 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №12 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №12 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №12 | /confidence — нет верификации |
| math-profil | matpro-90 | №12 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №12 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №13 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №13 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №13 | /confidence — нет верификации |
| math-profil | matpro-90 | №13 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №13 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №14 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №14 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №14 | /confidence — нет верификации |
| math-profil | matpro-90 | №14 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №14 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №15 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №15 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №15 | /confidence — нет верификации |
| math-profil | matpro-90 | №15 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №15 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №16 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №16 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №16 | /confidence — нет верификации |
| math-profil | matpro-90 | №16 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №16 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №17 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №17 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №17 | /confidence — нет верификации |
| math-profil | matpro-90 | №17 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №17 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №18 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №18 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №18 | /confidence — нет верификации |
| math-profil | matpro-90 | №18 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №18 | /instruction — граница instruction/body не разрешена |
| math-profil | matpro-90 | №19 | /assets/media/video/poster — нет постера видео |
| math-profil | matpro-90 | №19 | /assets/media/video/url — нет video URL |
| math-profil | matpro-90 | №19 | /confidence — нет верификации |
| math-profil | matpro-90 | №19 | /difficulty — нет уровня сложности |
| math-profil | matpro-90 | №19 | /instruction — граница instruction/body не разрешена |

---

## 🟢 ДАННЫЕ ЕСТЬ — не требуют внимания

| Предмет | Задания |
|---------|---------|
| math-profil (autochek) | №3, 6, 7 (кроме проверки ответа), 10, 12 |
| informatics | №7, 16, 23 |
| russian | №4, 5, 6, 10, 15, 16, 17, 25, 26 |

---

## Инструкция по устранению пропусков

1. **Файлы данных** → положить в `variants/inf-01/data/task{N}.xlsx` или `.txt`
   Затем добавить в `assets.files`: `{ "name": "task9.xlsx", "type": "xlsx", "url": "https://raw.githubusercontent.com/sanek130/ruege-media/main/data/inf-01/task9.xlsx" }`

2. **Картинки** → описать граф списком рёбер (`assets.graph`) или LaTeX-формулой (`assets.formula.latex`)
   Никогда не присылать бинарный файл — только структурированное описание.

3. **Тексты пассажей** → вставить в `assets.textBlock.text` как Markdown.

4. **Ответы под вопросом** → после проверки обновить поле `answer` и убрать запись из этого файла.

---


---

## Импорт из parser-bank • math-profil-01

Импорт: 19 заданий (n1–n19) из `parser-bank/ege-fipi-enriched` (источник ege-fipi.ru, задания ФИПИ).
Статус каждого задания: `pipelineStatus=draft`, `visibility=private`. Публикация не выполнялась.

Итого пропусков: critical=0, major=67, minor=27 (всего 94).

| Предмет | Вариант | Задание | Пропуск | Как устранить |
|---|---|---|---|---|
| math-profil | 01 | n1 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n1 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n1 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n1 | major /assets/files/0/url — Рисунок условия найден на странице источника и приложен локально; треб | TODO(слабая-модель): сверить приложенный рисунок с оригиналом на https://ege-fipi.ru и под |
| math-profil | 01 | n1 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n2 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n2 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n2 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n2 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n3 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n3 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n3 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n3 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n3 | minor /assets/graph — Задача чисто текстовая: в условии источника (ege-fipi.ru/tasks) нет ни | TODO(слабая-модель): при ручной сверке подтвердить, что условие не требует чертежа; если р |
| math-profil | 01 | n4 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n4 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n4 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n4 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n4 | minor /assets/simulation — Требуется сверка: /assets/simulation | TODO(слабая-модель): взять params и stateSchema из паспорта симуляции |
| math-profil | 01 | n5 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n5 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n5 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n5 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n5 | minor /assets/simulation — Требуется сверка: /assets/simulation | TODO(слабая-модель): взять params и stateSchema из паспорта симуляции |
| math-profil | 01 | n6 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n6 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n6 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n6 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n7 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n7 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n7 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n7 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n8 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n8 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n8 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n8 | major /assets/files/0/url — Рисунок условия найден на странице источника и приложен локально; треб | TODO(слабая-модель): сверить приложенный рисунок с оригиналом на https://ege-fipi.ru и под |
| math-profil | 01 | n8 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n9 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n9 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n9 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n9 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n10 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n10 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n10 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n10 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n11 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n11 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n11 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n11 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n11 | minor /assets/simulation — Требуется сверка: /assets/simulation | TODO(слабая-модель): взять params и stateSchema из паспорта симуляции |
| math-profil | 01 | n11 | minor /assets/graph — Задача чисто текстовая: в условии источника (ege-fipi.ru/tasks) нет ни | TODO(слабая-модель): при ручной сверке подтвердить, что условие не требует чертежа; если р |
| math-profil | 01 | n12 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n12 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n12 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n12 | major /assets/files/0/url — Рисунок условия найден на странице источника и приложен локально; треб | TODO(слабая-модель): сверить приложенный рисунок с оригиналом на https://ege-fipi.ru и под |
| math-profil | 01 | n12 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n13 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №13: пустая строка; критерии из рубрики |
| math-profil | 01 | n13 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n13 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n13 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n13 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n14 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №14: пустая строка; критерии из рубрики |
| math-profil | 01 | n14 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n14 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n14 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n14 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n15 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №15: пустая строка; критерии из рубрики |
| math-profil | 01 | n15 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n15 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n15 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n15 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n16 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №16: пустая строка; критерии из рубрики |
| math-profil | 01 | n16 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n16 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n16 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n16 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n17 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №17: пустая строка; критерии из рубрики |
| math-profil | 01 | n17 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n17 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n17 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n17 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n17 | minor /assets/graph — Задача чисто текстовая: в условии источника (ege-fipi.ru/tasks) нет ни | TODO(слабая-модель): при ручной сверке подтвердить, что условие не требует чертежа; если р |
| math-profil | 01 | n18 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №18: пустая строка; критерии из рубрики |
| math-profil | 01 | n18 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n18 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n18 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n18 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |
| math-profil | 01 | n18 | minor /assets/simulation — Требуется сверка: /assets/simulation | TODO(слабая-модель): взять params и stateSchema из паспорта симуляции |
| math-profil | 01 | n18 | minor /assets/graph — Задача чисто текстовая: в условии источника (ege-fipi.ru/tasks) нет ни | TODO(слабая-модель): при ручной сверке подтвердить, что условие не требует чертежа; если р |
| math-profil | 01 | n19 | major /rubric — Требуется сверка: /rubric | TODO(слабая-модель): 01 №19: пустая строка; критерии из рубрики |
| math-profil | 01 | n19 | major /difficulty — Требуется сверка: /difficulty | TODO(слабая-модель): перенести уровень из карточки методиста |
| math-profil | 01 | n19 | major /assets/media/video/poster — Требуется сверка: /assets/media/video/poster | TODO(слабая-модель): взять постер из медиакаталога |
| math-profil | 01 | n19 | major /confidence — kim_n привязка тема→номер выведена (kim_n_confidence="inferred-2026"), | TODO(слабая-модель): сверить номер задания с официальной спецификацией КИМ года |
| math-profil | 01 | n19 | minor /assets/media/video/url — Требуется сверка: /assets/media/video/url | TODO(слабая-модель): перенести запись и монтажный лист из медиакаталога |

### Готовность к ревью (math-profil-01)

Критерий «готово к ревью» (mega/parser-contract.md): закрыты все critical-TODO, условие рендерится, главы видео непусты и есть глава на каждое решение.

- ✅ **Готовы к ревью: все 19 заданий (n1–n19).** Critical-гэпов нет (5 → 0 за две сессии):
  - №1, 8, 12 — рисунки найдены на страницах источника и приложены локально (media/, sha256 в manifest);
  - №14 — «потерянные» формулы conditions восстановлены дословно: 12 фрагментов innerimg0–11 скачаны из первоисточника и вставлены в точных позициях текста условия;
  - №3, 11, 17, 18 — проверен первоисточник: задачи чисто текстовые, рисунка в условии нет и он не требуется; ложный critical `/assets/graph` снят.
- Осталось ручное: сверка ответов/решений с первоисточником и перевод в `reviewed` — только вручную. Major-гэпы (`/confidence`, `/rubric`, `/difficulty` и др.) — это пометки «требуется сверка», они не блокируют ревью, но должны быть закрыты при нём.
