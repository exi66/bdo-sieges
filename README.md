# bdo-sieges

<div align="center" width="100%">
  <img src="./docs/preview.png" alt="demo" style="border-radius: 8px" />
</div>

Интерактивная карта для планирования осад в Black Desert Online. Позволяет разместить на игровой карте объекты (форты, флаги, маркеры) и визуализировать ход осады. Сайт: https://exi66.github.io/bdo-sieges/

## Возможности

- узлы и территории с подсветкой регионов;
- пользовательские маркеры: ставятся инструментом на панели; цвет, иконка и подпись меняются по правому клику на маркере;
- панель рисования внизу карты: карандаш, выделитель, линии, стрелки, фигуры, подписи, ластик, отмена и повтор;
- панорамы 360°;
- обмен картой (маркеры и рисунки) через код импорта/экспорта;
- горячие клавиши инструментов (список — по `?`);
- русский и английский языки, светлая и тёмная тема (клавиша `D`).

## Разработка

Сделан на [exi66/starter](https://github.com/exi66/starter): Vite, React, TypeScript, Tailwind, shadcn. Нужны Node.js 22+ и pnpm.

```sh
pnpm install
pnpm dev          # дев-сервер
pnpm test         # тесты
pnpm lint         # oxlint
pnpm format       # prettier
pnpm typecheck    # tsc
pnpm build        # сборка в dist/
```

CI запускается на пуши и PR в `main`. Публикация на GitHub Pages — по тегу: `git tag vX.Y.Z && git push --tags`.

Тайлы карты предоставлены [nodewar.gg](https://nodewar.gg/).
