/**
 * Renames an object's camelCase keys to snake_case (one level deep).
 * Data saved in localStorage before the switch to snake_case still uses camelCase keys.
 */
export function snakeKeys<T>(value: unknown): T {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value as T;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), item]),
  ) as T;
}

/** Applies snakeKeys to every row of a saved list; anything that isn't a list becomes empty. */
export function snakeRows<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.map((row) => snakeKeys<T>(row)) : [];
}
