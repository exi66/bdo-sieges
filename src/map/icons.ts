import L from 'leaflet';
import type { MarkerType, UserMarker } from '@/types/map';
import { DEFAULT_ICON, escapeHtml, isMarkerIcon } from '@/map/markers';
import castleMarker from '@/assets/icons/castle-marker.svg';
import nodeMarker from '@/assets/icons/node-marker.svg';

// Классы пишутся целиком, чтобы Tailwind нашёл их при сканировании исходников.
/** Подпись под значком: шрифт и подложка как у панели инструментов (FRAME_SURFACE в frame.tsx). */
const PLATE_CLASS =
  'absolute -bottom-2.5 transform -translate-x-1/2 translate-y-1/2 border px-1.5 py-0.5 font-mono text-xs leading-none text-popover-foreground backdrop-blur whitespace-nowrap';
const MARKER_LABEL_CLASS = `${PLATE_CLASS} bg-popover/90 shadow-lg`;
/** У нодов и замков прозрачнее: их много, и они не должны спорить с тем, что поставил игрок. */
const NODE_LABEL_CLASS = `${PLATE_CLASS} left-1/2 bg-popover/60`;

/* ---------- Иконки узлов ---------- */

const NODE_ICON_WIDTH = 28;
const NODE_ICON_HEIGHT = 32;

function createImageIcon(src: string, label: string) {
  const text = escapeHtml(label);

  return L.divIcon({
    className: 'custom-marker',
    html: `<div class="relative w-full h-full">
      <img src="${src}" alt="${text}" class="w-full h-full" />
      <div class="${NODE_LABEL_CLASS}">${text}</div>
    </div>`,
    iconSize: [NODE_ICON_WIDTH, NODE_ICON_HEIGHT],
    iconAnchor: [NODE_ICON_WIDTH / 2, NODE_ICON_HEIGHT],
  });
}

export const createNodeIcon = (label: string) => createImageIcon(nodeMarker, label);

export const createCastleIcon = (label: string) => createImageIcon(castleMarker, label);

/* ---------- Другие люди на карте ---------- */

/** Тот, кто сейчас на карте: цвет берётся из `userColor`. */
export interface Peer {
  name: string;
  color: string;
}

/** Плашка с именем, как у ячейки в Google Таблицах. Цвет — из своего списка, имя чужое и экранируется. */
const nameTag = ({ name, color }: Peer, className: string) =>
  `<span class="absolute ${className} rounded-sm px-1.5 py-0.5 font-mono text-xs leading-none font-semibold whitespace-nowrap text-white shadow-md" style="background:${color}">${escapeHtml(name)}</span>`;

/** Курсор другого человека: стрелка его цвета и имя под ней. */
export function createCursorIcon(peer: Peer) {
  return L.divIcon({
    className: 'author-cursor',
    html: `<svg viewBox="0 0 24 24" class="size-5" fill="${peer.color}" stroke="white" stroke-width="1.5" stroke-linejoin="round"><path d="M4 3l7 18 2.5-7.5L21 11z"/></svg>${nameTag(peer, 'top-4 left-4')}`,
    iconSize: [20, 20],
    iconAnchor: [3, 3],
  });
}

/* ---------- Пользовательские маркеры ---------- */

interface MarkerShape {
  width: number;
  height: number;
  scale: number;
  /** Содержимое <svg>; заливка берётся из CSS-переменной --color. */
  shape: string;
  iconClass: string;
  labelClass: string;
  /** Точка привязки в исходных (немасштабированных) пикселях. */
  anchor: [number, number];
}

const SHAPE_ATTRS = `fill="var(--color, #FF0000)" stroke-linecap="round" stroke-linejoin="round"`;

const MARKER_SHAPES: Record<MarkerType, MarkerShape> = {
  // Форт
  0: {
    width: 36,
    height: 60,
    scale: 0.8,
    shape: `<polygon ${SHAPE_ATTRS} points="35.2 19.9 35.2 24 33.3 25.9 33.3 49.5 26.9 55.9 24.2 53.1 18 59.3 11.8 53.1 9.1 55.9 2.7 49.5 2.7 25.9 0.8 24 0.8 19.9 2.7 18 9.8 18 9.8 8.3 8.6 7.1 8.6 2.7 10.4 1 12.6 1 15.2 3.5 18 0.7 20.8 3.5 23.4 1 25.7 1 27.4 2.7 27.4 7.1 26.2 8.3 26.2 18 33.3 18"/>`,
    iconClass: 'top-5 left-1/2 -translate-x-1/2',
    labelClass: 'left-1/2',
    anchor: [18, 60],
  },
  // Флаг
  1: {
    width: 32,
    height: 32,
    scale: 1,
    shape: `<path ${SHAPE_ATTRS} d="M6,30H4V2H28l-5.8,9L28,20H6Z"/>`,
    iconClass: 'top-1 left-1.75',
    labelClass: 'left-1',
    anchor: [4, 32],
  },
  // Маркер
  2: {
    width: 34,
    height: 44,
    scale: 0.8,
    shape: `<path ${SHAPE_ATTRS} d="m1 16.749c0-8.6973 7.1642-15.749 16-15.749 8.8358 0 16 7.0518 16 15.749 0 6.3497-2.2475 8.1231-14.358 25.404-0.79425 1.1295-2.4925 1.1295-3.2867 0-12.107-17.283-14.355-19.055-14.355-25.404z"/>`,
    iconClass: 'top-2 left-1/2 -translate-x-1/2',
    labelClass: 'left-1/2',
    anchor: [17, 44],
  },
};

/** Просвет между значком и обводкой выделения и толщина самой обводки, в единицах viewBox. */
const OUTLINE_GAP = 3;
const OUTLINE_WIDTH = 2.5;

/**
 * Обводка выделенного маркера с отступом: толстый контур той же фигуры, из которого маской вырезано всё
 * ближе OUTLINE_GAP, поэтому в просвете видна карта. Leaflet поднимает позиционированные svg (z-index 200), так
 * что значок маркера позиционировать нельзя: он закроет картинку в центре. У обводки центр пустой.
 */
function selectionOutline(type: number, { width, height, shape }: MarkerShape) {
  const id = `marker-gap-${type}`;
  const outline = (attrs: string) => shape.replace(SHAPE_ATTRS, `stroke-linejoin="round" ${attrs}`);
  const area = `x="-20" y="-20" width="${width + 40}" height="${height + 40}"`;
  return `<svg viewBox="0 0 ${width} ${height}" class="absolute inset-0 overflow-visible">
    <mask id="${id}" maskUnits="userSpaceOnUse" ${area}>
      <rect ${area} fill="white"/>
      ${outline(`fill="black" stroke="black" stroke-width="${OUTLINE_GAP * 2}"`)}
    </mask>
    <g mask="url(#${id})" class="fill-none stroke-(--peer,white)">
      ${outline(`stroke-width="${(OUTLINE_GAP + OUTLINE_WIDTH) * 2}"`)}
    </g>
  </svg>`;
}

/** Куда ставить окно над маркером: по центру значка, чуть выше его верха. */
export function markerPopupOffset(type: MarkerType): [number, number] {
  const { width, scale, anchor } = MARKER_SHAPES[type];
  return [(width / 2 - anchor[0]) * scale, 2 - anchor[1] * scale];
}

function buildMarkerIcon(marker: UserMarker, isActive: boolean, editor?: Peer) {
  const markerShape = MARKER_SHAPES[marker.type] ?? MARKER_SHAPES[2];
  const { width, height, scale, shape, iconClass, labelClass, anchor } = markerShape;

  // Данные проверяются при загрузке, но HTML собирается строкой,
  // поэтому здесь повторно не доверяем ничему, что пришло извне.
  const colorClass = Number.isInteger(marker.color) ? `color-${marker.color}` : '';
  const icon = isMarkerIcon(marker.icon) ? marker.icon : DEFAULT_ICON;

  return L.divIcon({
    className: 'custom-marker',
    html: `<div class="relative w-full h-full"${editor ? ` style="--peer:${editor.color}"` : ''}>
      <div class="relative w-full h-full ${colorClass}">
        ${isActive || editor ? selectionOutline(marker.type, markerShape) : ''}
        <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" class="marker-shape stroke-1">${shape}</svg>
        <i class="marker-glyph absolute h-3.5 aspect-square ${iconClass} ${icon}"></i>
      </div>
      ${marker.tooltip ? `<div class="${MARKER_LABEL_CLASS} ${labelClass}">${escapeHtml(marker.tooltip)}</div>` : ''}
      ${editor ? nameTag(editor, 'bottom-full left-full -mb-1 -ml-1') : ''}
    </div>`,
    iconSize: [width * scale, height * scale],
    iconAnchor: [anchor[0] * scale, anchor[1] * scale],
  });
}

/** Кэш иконок: одинаковая ссылка не заставляет Leaflet пересоздавать DOM маркера. */
const markerIconCache = new Map<string, L.DivIcon>();
const MARKER_ICON_CACHE_LIMIT = 500;

/** `editor` — кто-то другой открыл этот маркер: обводка и имя его цвета. */
export function getMarkerIcon(marker: UserMarker, isActive: boolean, editor?: Peer) {
  const key = JSON.stringify([marker.type, marker.color, marker.icon, marker.tooltip, isActive, editor]);

  let icon = markerIconCache.get(key);
  if (!icon) {
    if (markerIconCache.size >= MARKER_ICON_CACHE_LIMIT) markerIconCache.clear();
    icon = buildMarkerIcon(marker, isActive, editor);
    markerIconCache.set(key, icon);
  }
  return icon;
}
