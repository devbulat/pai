// Money is calculated in integer cents, weights in hundredths of a percent.
// Decimal numbers in localStorage remain compatible with existing portfolios.
export const MAX_AMOUNT = 1e12;

export function toMinor(value: number | string, max = MAX_AMOUNT) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  const bounded = Math.max(0, Math.min(max, number));
  const text = String(bounded);
  const [whole, fraction = ''] = (text.includes('e') ? bounded.toFixed(20) : text).split('.');
  // Round decimal digits, without multiplying a binary fraction by 100.
  return Number(whole) * 100 + Number((fraction + '00').slice(0, 2)) +
    (Number(fraction[2] || 0) >= 5 ? 1 : 0);
}

export const sumMinor = (values: number[]) => values.reduce((total, value) => total + toMinor(value), 0);
export const decimal = (value: number | string) => toMinor(value) / 100;

type Balance = { target: number; value: number };

export function allocateCents(assets: Balance[], deposit: number) {
  const budget = BigInt(toMinor(deposit));
  if (!assets.length || budget === 0n) return assets.map(() => 0);
  const values = assets.map(asset => BigInt(toMinor(asset.value)));
  const final = values.reduce((total, value) => total + value, budget);
  const scale = 10000n;
  const deficits = assets.map((asset, index) =>
    BigInt(toMinor(asset.target, 100)) * final - values[index] * scale);

  // Project onto the nonnegative fixed-budget simplex. Keep the Lagrange
  // multiplier as a rational number until allocating whole cents.
  let active = deficits.map((_, index) => index);
  let multiplier: bigint;
  while (true) {
    const count = BigInt(active.length);
    multiplier = active.reduce((total, index) => total + deficits[index], 0n) - budget * scale;
    const next = active.filter(index => deficits[index] * count > multiplier);
    if (next.length === active.length) break;
    active = next;
  }

  const count = BigInt(active.length);
  const denominator = scale * count;
  const numerators = deficits.map(deficit => {
    const value = deficit * count - multiplier;
    return value > 0n ? value : 0n;
  });
  const cents = numerators.map(value => value / denominator);
  const remainder = budget - cents.reduce((total, value) => total + value, 0n);
  const order = numerators.map((value, index) => ({ index, fraction: value % denominator }))
    .sort((a, b) => a.fraction === b.fraction ? a.index - b.index : a.fraction > b.fraction ? -1 : 1);
  for (let index = 0; index < Number(remainder); index++) cents[order[index].index]++;
  return cents.map(Number);
}
