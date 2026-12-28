/** A row of numbers that only grow, such as how long a line is up to each of its points. */
type Row = Float64Array;

/** Where in the row a value lies: the number of the point before it, and how far on from there it is. */
export function find(row: Row, count: number, value: number): number {
  let [low, high] = [0, count - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((row[middle] as number) <= value) low = middle;
    else high = middle;
  }
  const [a, b] = [row[low] as number, row[high] as number];
  return low + Math.max(0, Math.min(1, (value - a) / (b - a || 1)));
}

/** What lies there in a row that holds `wide` numbers for every point. */
export function read(row: Row, wide: number, axis: number, at: number): number {
  const i = Math.max(0, Math.min(row.length / wide - 2, Math.floor(at)));
  const from = row[i * wide + axis] as number;
  return from + ((row[i * wide + wide + axis] as number) - from) * (at - i);
}
