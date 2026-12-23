// Four fair dice from the browser's secure random source.
export function rollDice() {
  const out = [], byte = new Uint8Array(1);
  while (out.length < 4) {
    crypto.getRandomValues(byte);
    if (byte[0] < 252) out.push(byte[0] % 6 + 1);   // drop 252-255 so every face is equally likely
  }
  return out;
}

// The three ways to split four dice in half, smaller sum first, repeats removed.
// order holds dice indexes: [left, left, right, right].
export function pairings(d) {
  const seen = new Set(), out = [];
  for (let order of [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]]) {
    let sums = [d[order[0]] + d[order[1]], d[order[2]] + d[order[3]]];
    if (sums[0] > sums[1]) { sums = [sums[1], sums[0]]; order = [order[2], order[3], order[0], order[1]]; }
    if (seen.has(sums[0])) continue;
    seen.add(sums[0]);
    out.push({ sums, order });
  }
  return out.sort((a, b) => a.sums[0] - b.sums[0]);
}
