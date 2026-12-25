/** Сколько запросов на запись идёт разом. */
const LIMIT = 4;

/** Выполняет `task` для всех, по несколько сразу; дожидается каждого и бросает первую ошибку. */
export async function inParallel<T>(items: T[], task: (item: T) => Promise<unknown>, limit = LIMIT) {
  const queue = [...items];
  const errors: unknown[] = [];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined && !errors.length; item = queue.shift()) {
      await task(item).catch((error: unknown) => errors.push(error));
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  if (errors.length) throw errors[0];
}
