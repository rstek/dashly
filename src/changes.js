// Configuration arrays are ordered. Show their positions explicitly, including moves.
export function changes(previous, next, path = '') {
  if (Object.is(previous, next)) return [];
  if (
    previous &&
    next &&
    typeof previous === 'object' &&
    typeof next === 'object' &&
    Array.isArray(previous) === Array.isArray(next)
  ) {
    const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
    return [...keys].flatMap((key) =>
      changes(
        Object.hasOwn(previous, key) ? previous[key] : undefined,
        Object.hasOwn(next, key) ? next[key] : undefined,
        Array.isArray(previous) ? path + '[' + key + ']' : path ? path + '.' + key : key
      )
    );
  }
  return [{ path, previous, next }];
}
