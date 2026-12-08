# HTTP API

Данные передаются в JSON. Пути ниже начинаются с /api, кроме /healthz, /sitemap.xml и /robots.txt. Ошибки имеют вид объекта с полем error. Для изменяющих запросов браузера сервер проверяет Origin и Fetch Metadata.

| Область | Основные маршруты |
|---|---|
| Метаданные | GET /meta. Публичные справочники, правила и настройки сайта |
| Аккаунт | POST /auth/register, /auth/login, /auth/logout. GET и PATCH /auth/me |
| Банк | GET /tasks, /tasks/counts, /tasks/study, /tasks/:id. POST /tasks и PUT /tasks/:id для учителя или администратора |
| Закладки заданий | GET и DELETE /tasks/saved. PUT /tasks/:id/saved с полем saved |
| Варианты | GET /variants, /variants/:key, /variants/mine. POST /variants/generate |
| Попытки | POST /attempts, GET /attempts/mine, GET /attempts/:id. В теле создания может быть training, variant, assignment, task, diagnostic, shortExam, mistakes или replay |
| Сохранение и оценка | PUT /attempts/:id/items/:i, POST /attempts/:id/items/:i/check. Индекс задания начинается с нуля. POST /attempts/:id/finish завершает попытку |
| Сочинение, подсказки | PUT /attempts/:id/items/:i/essay. POST /attempts/:id/items/:i/hint и /rule |
| Гость и диагностика | GET и POST /attempts/guest-progress после входа. GET /attempts/diagnostic/latest |
| Классы | GET и POST /classes; POST /classes/join. POST /classes/:id/assignments назначает работу в классе |
| Теория и тесты | GET /theory, /theory/:slug, /theory/quick/lessons, /drill/categories, /practice/meta. Следующий вопрос и ответ обслуживают /drill/:item/next, /drill/:item/answer и соответствующие /practice/:item |
| Прогресс | GET /stats/me, /stats/mistakes. PATCH /stats/mistakes/:id сохраняет причину или закрывает ошибку |
| Жалобы | POST /reports, GET /reports/mine. Для модерации GET /reports и PATCH /reports/:id |
| Данные аккаунта | GET /account-tools/export, GET /account-tools/invites, DELETE /account-tools/me. Удаление ученического аккаунта требует пароль |
| Администрирование | GET /admin-tools/tasks, /admin-tools/analytics, /admin-tools/log. POST /admin-tools/import/tasks, PATCH /admin-tools/tasks/:id/visibility |
| Продуктовая аналитика | GET /analytics/config, POST /analytics/events. GET /analytics/dashboard и PUT /analytics/experiment для администратора |

## Пример запуска тренировки

Тело POST /api/attempts:

```json
{"training":{"bank":true,"gradedOnly":true,"n":15,"difficulty":2,"count":10,"timeLimit":15}}
```

Ответ содержит attempt с ID, состоянием и карточками. В поле task у активного экзамена ключ отсутствует. При PUT элемента передавайте answer, state и при наличии secondsSpent. Ключи и объяснения могут зависеть от статуса и прав просмотра.

Для импорта POST /api/admin-tools/import/tasks принимает tasks. Без commit выполняется предпросмотр. С commit=true сервер ещё раз проверяет данные и добавляет только новые скрытые записи. Поля каждой записи приведены в [CONTRIBUTING.md](CONTRIBUTING.md).
