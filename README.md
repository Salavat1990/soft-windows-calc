# Калькулятор мягких окон — прототип (PWA)

Статическая версия прототипа для GitHub Pages. Ничего собирать не нужно: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.json` и иконки лежат в корне.

## Публикация на GitHub Pages

1. Создайте на GitHub пустой публичный репозиторий, например `soft-windows-calc` (без README и лицензии).
2. В терминале в этой папке выполните:

```bash
git remote add origin https://github.com/ВАШ_ЛОГИН/soft-windows-calc.git
git push -u origin main
```

3. В репозитории: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
4. Через 1–2 минуты приложение откроется по адресу:

`https://ВАШ_ЛОГИН.github.io/soft-windows-calc/`

5. На Android в Chrome откройте ссылку → меню ⋮ → **«Установить приложение»** (или стрелка загрузки в шапке → «Установить приложение»). Иконка появится на рабочем столе, после первой загрузки приложение работает без сети.

## Обновление версии

Скопируйте изменённые файлы из `../Прототип/`, поднимите версию ассетов (`?v=27` в `index.html` и `sw.js`, `CACHE = 'soft-windows-v27'`), затем:

```bash
git add -A && git commit -m "update prototype" && git push
```
