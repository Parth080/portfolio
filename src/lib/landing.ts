/**
 * The order of a list after `moved` was let go with its middle at `y`, measured from the top of the list. It changes
 * places with a neighbour once its edge has passed the middle of that one, just as it does while it is dragged.
 */
export function landing<T>(
  order: readonly T[],
  height: (row: T) => number,
  moved: T,
  y: number,
) {
  const half = height(moved) / 2;
  const rest = order.filter((row) => row !== moved);
  let at = order.indexOf(moved);
  if (at < 0) return [...order];
  let top = rest.slice(0, at).reduce((sum, row) => sum + height(row), 0);
  while (at > 0 && y - half < top - height(rest[at - 1]) / 2)
    top -= height(rest[--at]);
  while (at < rest.length && y + half > top + half * 2 + height(rest[at]) / 2)
    top += height(rest[at++]);
  return rest.toSpliced(at, 0, moved);
}
