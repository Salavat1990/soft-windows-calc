# Калькулятор мягких окон — прототип (PWA)

**Сайт опубликован:** https://salavat1990.github.io/soft-windows-calc/

Статическая версия прототипа для GitHub Pages. Ничего собирать не нужно: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.json` и иконки лежат в корне.

## Публикация на GitHub Pages

Репозиторий уже создан (`Salavat1990/soft-windows-calc`), ветка `main` запушена, GitHub Pages включён (Source: Deploy from a branch → `main` / `(root)`).

1. На Android в Chrome откройте https://salavat1990.github.io/soft-windows-calc/ → меню ⋮ → **«Установить приложение»** (или стрелка загрузки в шапке → «Установить приложение»). Иконка появится на рабочем столе, после первой загрузки приложение работает без сети.

## Обновление версии

Скопируйте изменённые файлы из `../Прототип/`, поднимите версию ассетов (`?v=27` в `index.html` и `sw.js`, `CACHE = 'soft-windows-v27'`), затем:

```bash
git add -A && git commit -m "update prototype" && git push
```
