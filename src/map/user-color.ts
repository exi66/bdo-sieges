/** Различимые на карте цвета, на которых читается белый текст. */
const USER_COLORS = [
  '#d93025',
  '#c2185b',
  '#8e24aa',
  '#5e35b1',
  '#1a73e8',
  '#007b83',
  '#188038',
  '#b06000',
  '#e8590c',
  '#3949ab',
] as const;

/** Свой цвет у каждого пользователя, один и тот же везде и всегда: по его id. */
export function userColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return USER_COLORS[hash % USER_COLORS.length];
}
