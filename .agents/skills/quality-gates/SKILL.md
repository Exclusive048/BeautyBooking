---
name: quality-gates
description: "Чеклист МастерРядом для подготовки коммита и отчёта о кодовой правке: проверки, миграции, обновление контекста и бэклога."
---

# Quality Gates

Перед кодовой правкой прочитай применимые разделы `docs/QUALITY-GATES.md` и `docs/SPRINT-PATTERNS.md`. Перед коммитом проверь дифф по чеклисту. Для изменения UI, времени и браузерных сценариев используй профильные навыки.

После изменения кода запускай команды отдельно, чтобы видеть результат каждого гейта.

```text
npm run typecheck
npm run lint
npm run check:encoding
npm run check:mojibake
```

Если затронуты модули с тестами, запусти `npm run test`. Полный состав `npm run check` задан в `package.json`.

При изменении схемы создай миграцию через `npm run migrate:new -- --name <descriptive_name>` и прочитай весь SQL до применения. Локальное применение через `npx prisma migrate dev` выполняется отдельным шагом на dev-БД после ревью. Запусти `npm run prisma:validate`, `npm run prisma:generate`, `npm run check:schema-drift` и `npm run check:migration-drops`. Ограничения истории миграций и восстановление описаны в правиле 16 `AGENTS.md`.

Если сработал структурный триггер, обнови `MASTERRYADOM_AI_CONTEXT.md` в том же изменении. Для завершённой задачи перенеси запись из `BACKLOG.md` в `BACKLOG-DONE.md`. Deploy/ops ведутся в `DEPLOY-BACKLOG.md`.

Итоговый отчёт включает **Изменения**, **Проверки**, **Context updates** и **Найденные проблемы**. Указывай фактически выполненные проверки и причины пропуска. В `Context updates` перечисляй факты, уже внесённые в файлы.
