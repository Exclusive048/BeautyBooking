# МастерРядом

Маркетплейс онлайн-записи к бьюти-мастерам. Next.js 16, Prisma 6, PostgreSQL, Redis, TypeScript strict.

## Контекст проекта

[MASTERRYADOM_AI_CONTEXT.md](MASTERRYADOM_AI_CONTEXT.md) — справочник проекта. Ищи заголовки через `rg -n '^#{1,3} ' MASTERRYADOM_AI_CONTEXT.md` и читай разделы по задаче. Архитектура и данные — §3–4, бронирования, расписание и другие сценарии — §5, API и окружение — §6–7, инварианты и входные точки — §12–14. Порядок проверок и триггеры обновления описаны в [docs/QUALITY-GATES.md](docs/QUALITY-GATES.md).

До изменения кода прочитай подходящие разделы `docs/QUALITY-GATES.md` и `docs/SPRINT-PATTERNS.md`. При расхождении справочника с реализацией проверь актуальные код, тесты и схему. Если меняется правило или контракт, зафиксируй решение в исходном документе.

## Команды

Все скрипты — в `package.json`. Неочевидное: `npm run worker` — отдельный процесс (воркер очереди), `npm run check` — батарея проверок, состав которой задан в `package.json`. Команды для Windows PowerShell 5.1 запускай отдельно.

## Навыки

Навыки проекта находятся в `.agents/skills/`. При совпадении с задачей прочитай `SKILL.md` нужного навыка перед работой. Его можно выбрать через `$` в Codex CLI или IDE и через меню навыков, если оно доступно в клиенте. Если клиент не показывает навык, открой файл напрямую.

- `ui-ux-pro-max` — обязателен для любой работы с UI, страницами, компонентами, текстами и стилями.
- `timezone-correctness` — для времени на экране, расписания и бронирований.
- `playwright-qa` — для браузерной проверки, E2E и диагностики UI.
- `quality-gates` — перед коммитом и для итогового отчёта о правке кода.
- `graphify` — запросы к графу и работа с его артефактами.
- `banner-design` и `slides` — для баннеров и HTML-презентаций по запросу.

## Архитектура

Раскладка каталогов выводится из `ls src/`. Здесь — только то, что из структуры не видно:

- `src/components/layout/app-shell-content.tsx` — global wrapper, выбирает full-width vs constrained по pathname
- `src/lib/ui/text.ts` — **ЕДИНСТВЕННЫЙ** источник всех UI-текстов (`UI_TEXT`): барель над доменами `src/lib/ui/text/<домен>.ts` (строк в самом `text.ts` нет; новый ключ — в файл своего домена). Импорт — только `import * as UI_TEXT from "@/lib/ui/text"`: webpack везёт в браузер лишь домены, к которым модуль обращается `UI_TEXT.<домен>.…` (29.09 доработки · 18, PERF-02). `UI_TEXT` целиком (значением, аргументом, `UI_TEXT[…]`) в клиентском коде запрещено — отдаёт модулю все домены; сторожа — `src/lib/ui/text-client-graph.test.ts` и `scripts/check-client-text-bundle.mjs` (CI, по сборке)
- `src/lib/schedule/editor.ts` (server-only) и `src/lib/schedule/editor-shared.ts` (client-safe) — граница для типов/нормализаторов расписания
- `.claude/references/` — локальные дизайн-референсы страниц, если они доступны в рабочей копии

## ВАЖНЫЕ ПРАВИЛА

1. **UI-тексты** — ВСЕ строки только через `UI_TEXT` из `src/lib/ui/text.ts` (`import * as UI_TEXT`; ключи живут в `src/lib/ui/text/<домен>.ts`). Хардкод запрещён. Ключ для компонента шелла (layout, топбар, нижняя навигация, футер, границы ошибок) — только из маленьких доменов шелла (`nav`, `common`, `notifications`, `footer`…): иначе домен поедет на каждую страницу.
2. **Логирование** — `logInfo()` / `logError()` из `src/lib/logging/logger.ts`. НЕ console.log.
3. **API ответы** — `ok()` / `fail()` из `src/lib/api/response.ts`. Валидация через Zod.
4. **Auth** — `requireAuth()` / `getSessionUser(req)` из `src/lib/auth/guards.ts`.
5. **Расписание** — только через `ScheduleEngine` / `editor.ts`, не напрямую через Prisma. Инвалидация кэша обязательна.
6. **Prisma v6** — не обновлять до v7 без согласования.
7. **Next.js 16** — params в API route это Promise: `const { id } = await ctx.params`.
8. **Время** — всё в UTC (`startAtUtc`, `endAtUtc`). Локальное только для отображения.
9. **OTP в логах** — оставить как есть (нужно для тестирования на текущей стадии).
10. **Rate limiting** — на все мутирующие/чувствительные эндпоинты. Sensitive routes = fail-closed при Redis outage.
11. **Переменные окружения** — ТОЛЬКО через `env` из `src/lib/env.ts` (сервер) либо `clientEnv` из `src/lib/env.client.ts` (клиент; ENV-SPLIT-01 — `env.ts` несёт `server-only` и в клиентском бандле недоступен, `"use client"`-код и instrumentation-client импортируют ТОЛЬКО `env.client.ts`). `process.env.*` напрямую запрещён везде кроме: самого `env.ts`, `env.client.ts` (NEXT_PUBLIC_* обязаны быть литералами для webpack-инлайна), файлов Prisma (`prisma.ts`, `prisma-direct.ts`), тестовых файлов (`*.test.ts`) и тестового хелпера `src/lib/testing/process-env.ts` (сброс окружения в тестах `env.ts` без стирания переменных ОС; импортировать его можно только из тестов — это тоже проверяет гейт), `src/lib/startup.ts`, `src/proxy.ts` (middleware-class файл; в Next 16 переименован из `src/middleware.ts` — legit usage сохранён) и `src/instrumentation.ts` (**только `process.env.NEXT_RUNTIME`** — build-time литерал, который Next инлайнит per-runtime; именно на нём держится dead-code-elimination edge-ветки, без него `@sentry/node` затягивается в edge-бандл и билд падает. Все остальные env в instrumentation — через `env.ts`). Computed flags (`isPushEnabled`, `isPaymentsEnabled` и пр.) — из того же модуля. **Правило проверяется гейтом `check:env-discipline`** (SEC-14): он ловит и точечную, и **скобочную** нотацию (`process.env[VAR]` невидима для грепа — именно так четыре нарушения прожили в `telegram/config.ts`). Список исключений в `scripts/check-env-discipline.mjs` обязан совпадать с этим абзацем.
12. **Нет внутренних ID в публичных API** — CUID/внутренние `id` нельзя возвращать в ответах публичных эндпоинтов (`/api/public/*`, `/api/catalog/*`, `/models/*` и т.п.). Использовать только `publicUsername`, `publicCode` или аналогичные непредсказуемые публичные идентификаторы. Курсоры пагинации кодировать через `encodeCursor` (base64url). Исключения (где `id` допустим): внутренние кабинеты (`/cabinet/*`), admin-панель, booking-флоу где `id` нужен клиенту для последующих запросов.
13. **Server/Client import boundary** — client components (`"use client"`) никогда транзитивно не импортируют server-only модули (Prisma, Redis, fs, Node API). Webpack тянет полный module graph в browser bundle и роняет build с ошибкой типа `Module not found: 'net'`. Для типов — `import type`. Runtime helpers нужные клиенту — выносить в `*-shared.ts` без server-only зависимостей (см. `src/lib/schedule/editor-shared.ts` как образец). Подробности и watch-chains — в `docs/QUALITY-GATES.md`.
    **Тихая форма нарушения (PERF-11):** `@prisma/client` server-only НЕ помечен, поэтому его **value**-импорт (`import { BookingStatus } from "@prisma/client"`) build не роняет — просто добавляет в браузерный бандл рантайм Prisma (66 kB parsed / 21 kB gzip). Значения enum'ов в клиентском коде брать из `@/lib/prisma-enums`, типы — `import type` из `@prisma/client`. Сторож — `src/lib/prisma-enums.test.ts`.
14. **Reference-driven редизайн** — если локальный референс есть в `.claude/references/`, открой изображение и прочитай сопутствующий код. Сравни с текущей реализацией, оцени сложность и зафиксируй объём работы до реализации.
15. **Контекст-дисциплина (уточнено CONTEXT-REFRESH-V3, 2026-08-03)** — `MASTERRYADOM_AI_CONTEXT.md` редактируется ТОЛЬКО при структурных триггерах (schema/routes/env/core-flows — таблица в `docs/QUALITY-GATES.md`, раздел «📚 Обновление контекста»), рутинные коммиты файл не трогают. **🚨 Но если триггер сработал — правка делается В ТОМ ЖЕ изменении, тем же агентом, а не откладывается.** Секция `### Context updates` в отчёте — это **перечень уже применённых фактов**, а не список намерений на будущее. Причина конкретная: волна из 9 коммитов (AUTH-GATE-01 … RKN-FIX-12) отчитывалась «context updates» в каждом отчёте, а в файл не попало почти ничего — снапшот остался в состоянии «до RKN» (30 протухших маркеров «pending commit», инварианты кончались на 34, `PHONE_AUTH_ENABLED` отсутствовал). Отчёт фиксировал намерение, диск — ничего. **Проверка при рефреше — грепом по маркерам в файле, никогда по отчётам и никогда по commit-message'ам** (сообщение коммита `3d302bf` анонсировало инвариант #36 и правку этого самого правила — в диффе не было ни того, ни другого). Выполненный пункт бэклога: удалить из `BACKLOG.md` + дописать одну строку в `BACKLOG-DONE.md` (append-only), тоже в том же изменении. **Deploy/ops-пункты в `BACKLOG.md` не заводятся** — они идут в `DEPLOY-BACKLOG.md` (BACKLOG-TRIAGE-01): это отдельный handoff-документ для DevOps, и продуктовый бэклог не должен быть местом, где операционные шаги теряются среди код-задач. Раз в 4-6 коммитов (или ~2 недели) — полный CONTEXT-REFRESH отдельным коммитом.
16. **Schema discipline (MIGRATION-RECONCILIATION 2026-05-30, уточнено MIGRATE-DEV-CREATE-ONLY 2026-08-10)** — изменения `prisma/schema/*.prisma` идут ТОЛЬКО через миграции, и канон создания — **`npm run migrate:new -- --name <descriptive>`** (= `prisma migrate dev --create-only`): миграция появляется на диске **без применения**, сгенерированный SQL читается ЦЕЛИКОМ, и только затем отдельным осознанным шагом `npx prisma migrate dev` применяет прочитанное (в AUDIT-CAMPAIGN-01 HNSW-дроп предлагался шесть раз и дважды применялся к dev-БД до ревью). Production deploy использует `npx prisma migrate deploy`. **🚨 `prisma db push` ЗАПРЕЩЁН** — обходит migration history → silent schema drift → production runtime crashes (проект попал в 24-операционный drift в мае 2026, blocked launch до reconciliation). `prisma migrate reset` — dev-only (запрещён в production paths). Migration files (`prisma/schema/migrations/*`) versioned, audited, immutable once committed. **🔴 Единственное ратифицированное исключение из «immutable once committed» — MIGRATION-SQUASH-01 (2026-08-24):** 36 миграций сведены в один baseline `20260324190000_init_squashed` **дословной конкатенацией** (тот же порядок тех же 507 statement'ов; нормализованный SQL сверен байт в байт против `git show 16428ceb:…`; оригиналы остаются в git). Допустимо это было ровно потому, что **прод-БД ещё не существовала** — то есть переписывалась история, которую ещё никто не применял. **После первого боевого `migrate deploy` окно закрыто: файлы снова immutable, сквошить нельзя.** Перегенерация чистого `init` через `prisma migrate diff` — НЕ вариант и тогда: движок diff игнорирует CHECK-констрейнты, то есть четыре из восьми объектов реестра `scripts/raw-sql-objects.mjs` он теряет молча. Существующие dev-базы после сквоша обязаны быть пересозданы (`npm run seed:test:reset` → `migrate deploy` → `npm run seed:test`). **Drift detection через `npm run check:schema-drift`** (CI-enforced gate, добавлен 2026-05-30). **Если случайно `db push` произошёл:** stop → `npx prisma migrate diff --from-migrations prisma/schema/migrations --to-schema-datamodel prisma/schema --shadow-database-url ... --script` чтобы увидеть drift → один reconciliation migration через `migrate dev` → manual review SQL → apply.
17. **Timezone-источник (SKILL-TZ-01 2026-07-06)** — любая новая поверхность отображения времени обязана указать tz-источник (**salon-tz** / **viewer-tz** / **UTC-tech**) в коде и в отчёте. Время записи/слота/расписания → salon-tz с меткой (`formatLocalHm` / `UI_FMT.*({timeZone})` + `formatZoneLabel`), никогда сырой `toLocale*`/`getHours()`. Ориентир — skill `.agents/skills/timezone-correctness/SKILL.md` (каноническая таблица) + `npm run check:tz` (review-aid).

## Стиль кода

- Файлы: kebab-case. Компоненты: PascalCase.
- Импорты: `@/` = `src/`
- Ошибки: `AppError` из `src/lib/api/errors.ts`
- CTA-кнопки: глагол в инфинитиве («Сохранить», «Записаться»). **Правило про CTA, то есть про кнопку/ссылку, которая совершает действие над продуктом.** Заголовки, подписи полей, шапки колонок, вкладки, бейджи состояния и опции переключателя — не CTA, к ним оно не применяется (проверка UI-18: из 57 «нарушений» таковыми оказались 11 — остальное были именно подписи). Ратифицированные исключения:
  - **подтверждение информационного уведомления** («Понятно» в cookie-баннере): это не действие над продуктом, а «прочитал». Инфинитив здесь либо врёт про действие («Закрыть»), либо возвращает фиктивное согласие («Принять») — см. RKN-FIX-06;
  - **навигационные направления** — «Назад» / «Далее» / «Вперёд» / «Следующее фото» / «Ещё» (оверфлоу нижней навигации). Это положение в последовательности, а не действие; инфинитив («Перейти далее») длиннее и хуже узнаётся (UI-18);
  - **ссылки, названные по месту назначения** — «На главную», «В каталог», «Подробнее». Пользователь выбирает КУДА, а не ЧТО сделать (UI-18);
  - **«Да» / «Нет»** как значения переключателя — это варианты ответа, не кнопки.
- Тексты ошибок: «Не удалось {действие}. Попробуйте ещё раз.» Хвост дописывается, только если у строки нет СВОЕЙ, более конкретной подсказки («Проверьте дату и время.», «Попробуйте другое фото.») — она полезнее канона и заменять её нельзя (UI-17). Такая строка в `src/lib/ui/text/*.ts` помечается `// error-hint-ok: <почему без хвоста>` над ключом — сторож `src/lib/ui/error-text-template.test.ts` (CHECK-ERROR-TEMPLATE).
- Тон — «вы» на всех поверхностях: «Выберите», «Напишите», «Покажите». «Ты»-императив в продукте не встречается (UI-18).
- Только shared UI-компоненты (Button, Card, Input, Select, Textarea, Tabs, Switch, Badge)
- Только Tailwind-токены, никаких inline-цветов

## Проверки после каждого изменения

```bash
npm run typecheck
npm run lint
npm run check:encoding
npm run check:mojibake
```

При изменении Prisma-схемы отдельно запусти `npm run prisma:validate`, `npm run prisma:generate` и `npm run check:schema-drift`.

## Качество и Graphify

Перед коммитом применяй навык `quality-gates` и [чеклист проекта](docs/QUALITY-GATES.md). В отчёте укажи изменения, фактически запущенные проверки, обновления контекста и обнаруженные проблемы.

Для вопросов о кодовой базе сначала запусти `graphify query "<вопрос>"`, если есть `graphify-out/graph.json` и CLI Graphify доступен. Для связей используй `graphify path "<A>" "<B>"`, для отдельной сущности — `graphify explain "<понятие>"`. Для общего обзора используй `graphify-out/wiki/index.md`, если он есть, и обращайся к `graphify-out/GRAPH_REPORT.md`, когда нужен широкомасштабный обзор. При недоступности графа или CLI опирайся на поиск по репозиторию. После изменения кода запускай `graphify update .` при доступном CLI.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
